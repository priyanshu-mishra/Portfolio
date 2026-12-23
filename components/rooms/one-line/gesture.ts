/** A drawn line, read as a musical gesture: height, the speed of the hand, and where it paused. */
import { clamp } from './theory';

export interface Pt { x: number; y: number; t: number }
export const N = 48;
/** N samples along the stroke. y is height 0..1, s the hand's speed (0.5 is its own average), rest marks a pause. */
export interface Line { y: number[]; s: number[]; rest: boolean[]; secs: number }

export function read(pts: Pt[]): Line | null {
  if (pts.length < 4) return null;
  const L = [0], held: [number, number][] = [];
  let still = 0, moving = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot((pts[i].x - pts[i - 1].x) * 1.6, pts[i].y - pts[i - 1].y), dt = Math.max(1, pts[i].t - pts[i - 1].t);
    L.push(L[i - 1] + d);
    if (d / dt < 0.00006) { still += dt; if (still > 200 && held.at(-1)?.[0] !== L[i - 1]) held.push([L[i - 1], still]); } else { still = 0; moving += dt; }
  }
  const total = L.at(-1)!;
  if (total < 0.18) return null;
  const y: number[] = [], v: number[] = [];
  for (let k = 0, i = 1; k < N; k++) {
    const at = (total * k) / (N - 1);
    while (i < pts.length - 1 && L[i] < at) i++;
    const f = clamp((at - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), 0, 1);
    y.push(pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f);
    const a = Math.max(0, i - 3), b = Math.min(pts.length - 1, i + 2);
    v.push((L[b] - L[a]) / Math.max(8, Math.min(400, pts[b].t - pts[a].t)));
  }
  const soft = y.map((_, i) => (y[Math.max(0, i - 1)] + 2 * y[i] + y[Math.min(N - 1, i + 1)]) / 4);
  const mean = v.reduce((a, b) => a + b, 0) / N, rest = new Array<boolean>(N).fill(false);
  for (const [at] of held) { const k = Math.round((at / total) * (N - 1)); if (k > 1 && k < N - 2) rest[k] = true; }
  return clean({ y: soft, s: v.map((x) => 0.5 + 0.25 * Math.log2(Math.max(1e-6, x) / Math.max(1e-6, mean))), rest, secs: moving / 1000 });
}
/** Round to what a link can hold, so a shared line is the same music. */
const clean = (l: Line): Line => ({ y: l.y.map((v) => Math.round(clamp(v, 0, 1) * 127) / 127), s: l.s.map((v) => Math.round(clamp(v, 0, 1) * 15) / 15), rest: l.rest, secs: clamp(Math.round(l.secs * 4), 1, 63) / 4 });

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function encode(l: Line) {
  let o = ABC[Math.round(l.secs * 4)];
  for (let i = 0; i < N; i++) { const b = (Math.round(l.y[i] * 127) << 5) | (Math.round(l.s[i] * 15) << 1) | +l.rest[i]; o += ABC[b >> 6] + ABC[b & 63]; }
  return o;
}
export function decode(s: string | null): Line | null {
  if (!s || s.length !== 1 + N * 2) return null;
  const c = [...s].map((x) => ABC.indexOf(x));
  if (c.includes(-1) || c[0] < 1) return null;
  const l: Line = { y: [], s: [], rest: [], secs: c[0] / 4 };
  for (let i = 0; i < N; i++) { const b = (c[1 + i * 2] << 6) | c[2 + i * 2]; l.y.push((b >> 5) / 127); l.s.push(((b >> 1) & 15) / 15); l.rest.push(!!(b & 1)); }
  return l;
}

export interface Traits { peak: number; lo: number; hi: number; range: number; drift: number; start: number; rough: number; pauses: number; turns: number }
export function traits(l: Line): Traits {
  const hi = Math.max(...l.y), lo = Math.min(...l.y);
  let rough = 0, turns = 0, dir = 0, from = l.y[0];
  for (let i = 1; i < N - 1; i++) rough += Math.abs(l.y[i - 1] - 2 * l.y[i] + l.y[i + 1]);
  for (const v of l.y) if (Math.abs(v - from) > 0.05) { const d = Math.sign(v - from); if (dir && d !== dir) turns++; dir = d; from = v; } else if (dir && (v - from) * dir > 0) from = v;
  const start = (l.y[0] + l.y[1] + l.y[2]) / 3, end = (l.y[N - 1] + l.y[N - 2] + l.y[N - 3]) / 3;
  return { peak: l.y.indexOf(hi) / (N - 1), lo, hi, range: hi - lo, drift: end - start, start, rough: clamp(rough / 1.4, 0, 1), pauses: l.rest.filter(Boolean).length, turns };
}

/** Height at any point along the line, 0..1. */
export function at(a: number[], u: number) { const f = clamp(u, 0, 1) * (N - 1), i = Math.min(N - 2, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); }

/** Pull one place up or down and let its neighbours follow. */
export function bend(l: Line, u: number, dy: number, reach = 0.075): Line {
  return clean({ ...l, y: l.y.map((v, i) => { const z = (i / (N - 1) - u) / reach; return v + dy * Math.exp(-z * z); }) });
}

const shape = (f: (u: number) => number, s: (u: number) => number, secs: number, rests: number[] = []): Line =>
  clean({ y: Array.from({ length: N }, (_, i) => f(i / (N - 1))), s: Array.from({ length: N }, (_, i) => s(i / (N - 1))), rest: Array.from({ length: N }, (_, i) => rests.includes(i)), secs });
const { sin, PI, exp } = Math;
/** Lines for anyone who would rather not go first. */
export const READY: readonly Line[] = [
  shape((u) => 0.36 + 0.24 * sin(u * PI * 1.9 - 0.5) + 0.3 * exp(-(((u - 0.68) / 0.11) ** 2)) - 0.12 * u, (u) => 0.5 + 0.22 * sin(u * 9), 2.2),
  shape((u) => 0.78 - 0.5 * u + 0.13 * sin(u * PI * 5), (u) => 0.45 + 0.3 * u, 3, [23]),
  shape((u) => 0.24 + 0.52 * u * u + 0.12 * sin(u * PI * 6.2) * (1 - u * 0.5), (u) => 0.62 - 0.3 * u, 1.6, [15, 31]),
  shape((u) => 0.5 + 0.34 * sin(u * PI * 3.1 + 0.6) * exp(-u * 0.8), (u) => 0.5 + 0.2 * sin(u * 14 + 1), 2.6, [35]),
];
