/**
 * Camera path maths. Pure functions, no imports (the check script loads this file directly).
 *
 * - Centripetal Catmull-Rom through knots at arbitrary parameter values `ps` (the scroll positions).
 * - Per-segment arc-length table, so a unit of scroll inside one segment moves the camera an equal
 *   distance. Segment ends stay pinned to their knot, so sections still land on their shots.
 * - Piecewise-linear tracks for everything that must not bend (rig pose, lens).
 * - A critically damped spring that is exact for any step size.
 */

export type V3 = [number, number, number];
export interface Vec { x: number; y: number; z: number }

/** Samples per segment in the arc-length table (64 was too coarse on the tight look-at loop). */
export const ARC_SAMPLES = 256;

/** Piecewise-linear evaluation of an N-wide track at p. Knots sorted ascending. */
export function trackAt(ps: ArrayLike<number>, vals: ArrayLike<number>[], p: number, out: number[]): number[] {
  const n = ps.length;
  const pc = Math.min(Math.max(p, ps[0]), ps[n - 1]);
  const s = segmentOf(ps, pc);
  const f = (pc - ps[s]) / (ps[s + 1] - ps[s]);
  const a = vals[s], b = vals[s + 1];
  for (let c = 0; c < out.length; c++) out[c] = a[c] + (b[c] - a[c]) * f;
  return out;
}

/** Index s such that ps[s] <= p <= ps[s+1] (clamped to a valid segment). */
export function segmentOf(ps: ArrayLike<number>, p: number): number {
  let lo = 0, hi = ps.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ps[mid] <= p) lo = mid; else hi = mid - 1;
  }
  return lo;
}

export interface Curve {
  /** Position at scroll value p (clamped to the knot range), with equal speed inside each segment. */
  at(p: number, out: V3): V3;
  /** Same position but parameterised by raw spline parameter (no arc-length remap); for tests. */
  rawAt(p: number, out: V3): V3;
  /** Arc length of each segment. */
  lengths: number[];
}

const EPS = 1e-4;

/**
 * Build a path through `pts` (knot k sits at scroll value ps[k]).
 * mode 'linear' makes straight segments (the legacy lerp); 'catmull' is centripetal Catmull-Rom.
 */
export function makeCurve(pts: V3[], ps: number[], mode: 'catmull' | 'linear', alpha = 0.5, tension = 0): Curve {
  const n = pts.length;
  const segs = n - 1;
  // ghost end points by reflection, so the end tangents point along the first/last segment
  const ext: V3[] = [reflect(pts[1], pts[0]), ...pts, reflect(pts[n - 2], pts[n - 1])];
  // per-segment Hermite coefficients per axis: x(u) = c0 + c1 u + c2 u^2 + c3 u^3
  const coef: number[][][] = [];
  for (let s = 0; s < segs; s++) {
    const p0 = ext[s], p1 = ext[s + 1], p2 = ext[s + 2], p3 = ext[s + 3];
    let dt0 = Math.pow(dist(p0, p1), alpha), dt1 = Math.pow(dist(p1, p2), alpha), dt2 = Math.pow(dist(p2, p3), alpha);
    if (dt1 < EPS) dt1 = 1;
    if (dt0 < EPS) dt0 = dt1;
    if (dt2 < EPS) dt2 = dt1;
    const per: number[][] = [];
    for (let c = 0; c < 3; c++) {
      let t1 = (p1[c] - p0[c]) / dt0 - (p2[c] - p0[c]) / (dt0 + dt1) + (p2[c] - p1[c]) / dt1;
      let t2 = (p2[c] - p1[c]) / dt1 - (p3[c] - p1[c]) / (dt1 + dt2) + (p3[c] - p2[c]) / dt2;
      t1 *= dt1 * (1 - tension); t2 *= dt1 * (1 - tension);
      per.push([p1[c], t1, -3 * p1[c] + 3 * p2[c] - 2 * t1 - t2, 2 * p1[c] - 2 * p2[c] + t1 + t2]);
    }
    coef.push(per);
  }
  const raw = (s: number, u: number, out: V3): V3 => {
    if (mode === 'linear') {
      const a = pts[s], b = pts[s + 1];
      out[0] = a[0] + (b[0] - a[0]) * u; out[1] = a[1] + (b[1] - a[1]) * u; out[2] = a[2] + (b[2] - a[2]) * u;
      return out;
    }
    const k = coef[s];
    for (let c = 0; c < 3; c++) out[c] = k[c][0] + u * (k[c][1] + u * (k[c][2] + u * k[c][3]));
    return out;
  };
  // cumulative arc length per segment
  const table: Float64Array[] = [];
  const lengths: number[] = [];
  const a: V3 = [0, 0, 0], b: V3 = [0, 0, 0];
  for (let s = 0; s < segs; s++) {
    const cum = new Float64Array(ARC_SAMPLES + 1);
    raw(s, 0, a);
    for (let j = 1; j <= ARC_SAMPLES; j++) {
      raw(s, j / ARC_SAMPLES, b);
      cum[j] = cum[j - 1] + dist(a, b);
      a[0] = b[0]; a[1] = b[1]; a[2] = b[2];
    }
    table.push(cum);
    lengths.push(cum[ARC_SAMPLES]);
  }
  /** Inverse: fraction of arc length -> spline parameter. */
  const arcToU = (s: number, frac: number): number => {
    const cum = table[s], L = cum[ARC_SAMPLES];
    if (!(L > 1e-9)) return frac;
    const target = frac * L;
    let lo = 0, hi = ARC_SAMPLES;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= target) lo = mid; else hi = mid; }
    const span = cum[hi] - cum[lo];
    const w = span > 1e-12 ? (target - cum[lo]) / span : 0;
    return (lo + w) / ARC_SAMPLES;
  };
  const locate = (p: number) => {
    const pc = Math.min(Math.max(p, ps[0]), ps[n - 1]);
    const s = segmentOf(ps, pc);
    return { s, f: (pc - ps[s]) / (ps[s + 1] - ps[s]) };
  };
  return {
    lengths,
    at(p, out) {
      const { s, f } = locate(p);
      return raw(s, mode === 'linear' ? f : arcToU(s, f), out);
    },
    rawAt(p, out) {
      const { s, f } = locate(p);
      return raw(s, f, out);
    },
  };
}

function reflect(a: V3, b: V3): V3 { return [2 * b[0] - a[0], 2 * b[1] - a[1], 2 * b[2] - a[2]]; }
function dist(a: V3, b: V3): number { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

/**
 * Critically damped spring, exact for any dt (no overshoot from rest, no blow-up on a long frame).
 * Mutates x and v in place; works on THREE.Vector3 or plain {x,y,z}.
 */
export function springV3(x: Vec, v: Vec, goal: Vec, omega: number, dt: number): void {
  const e = Math.exp(-omega * dt);
  const ax = step(x.x, v.x, goal.x, omega, dt, e); x.x = ax[0]; v.x = ax[1];
  const ay = step(x.y, v.y, goal.y, omega, dt, e); x.y = ay[0]; v.y = ay[1];
  const az = step(x.z, v.z, goal.z, omega, dt, e); x.z = az[0]; v.z = az[1];
}
const tmp: [number, number] = [0, 0];
function step(x: number, v: number, g: number, w: number, dt: number, e: number): [number, number] {
  const d = x - g, c = v + w * d;
  tmp[0] = g + (d + c * dt) * e;
  tmp[1] = (v - w * c * dt) * e;
  return tmp;
}
