/**
 * Seeds for the living forms (sim/shaders/motion.ts moves them) and the small textures they read:
 * the published forecasts and the recorded order book.
 */
import { RECORD_ROWS, type ApexRecord } from './form-data';
import type { VarRecord } from './forms';
import { AGENTS, loss, PATHS } from './living-sim';

const R = Math.random;
type Put = (x: number, y: number, z: number, w: number) => void;
/** Fills exactly n seeds; `draw(put, left)` may stop early and the rest repeat what it placed. */
function seeds(n: number, draw: (put: Put, n: number, room: () => number) => void) {
  const a = new Float32Array(n * 4); let k = 0;
  draw((x, y, z, w) => { if (k < n) { const o = k++ * 4; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = w; } }, n, () => n - k);
  for (let i = k; i < n && k > 0; i++) a.copyWithin(i * 4, (i % k) * 4, (i % k) * 4 + 4);
  return a;
}

// ── Risk: a sun of real trading days ──
/**
 * Scale: a day's plume starts at radius FLARE_R0 and grows FLARE_K units per basis point lost, so the worst day in
 * public/data/aegis-var.json (6 March 2020, −7.86%) reaches 0.36 + 786 × 0.002 = 1.93. Gains draw no plume.
 */
export const FLARE_R0 = 0.36, FLARE_K = 0.002;
export const flareSeeds = (V: VarRecord) => {
  const T = V.r.length, loss = V.r.map((r) => Math.max(0, -r));
  // dots in proportion to the area of each plume: a longer one is also a wider one
  const cum = new Float64Array(T); let S = 0; loss.forEach((l, i) => { S += 8 + l * 0.6 + l * l * 0.02; cum[i] = S; });
  return (n: number) => seeds(n, (put, _n, room) => {
    const m = Math.floor(n * 0.82); let day = 0;
    for (let i = 0; i < m; i++) { const at = ((i + 0.5) / m) * S; while (day < T - 1 && cum[day] < at) day++; put((day + 0.5) / T, R(), R() * 2 - 1, loss[day]); }
    const ring = Math.floor(n * 0.08); for (let i = 0; i < ring; i++) put(R(), R(), R() * 2 - 1, -1); // the limit
    const k = room(); for (let i = 0; i < k; i++) put(R(), R(), R() * 2 - 1, -2); // the surface the days stand on
  });
};
/** Days worse than x (basis points), for the caption under the pointer. */
export const daysPast = (V: VarRecord, bp: number) => V.r.reduce((a, r) => a + (r < bp ? 1 : 0), 0);

// ── AI, AI safety, Markets: seeds say what a dot is; the state they follow is in living-sim.ts ──
export const aiSeeds = (n: number) => seeds(n, (put, _n, room) => {
  // contour lines, walked onto their level here so the shader only has to follow the pointer's dent
  const flat = { x: 0, z: 0, depth: 0 }, m = Math.floor(n * 0.52);
  for (let i = 0; i < m; i++) {
    let x = (R() - 0.5) * 4.5, z = (R() - 0.5) * 3.3;
    const level = Math.round(loss(x, z, flat)[0] / 0.13) * 0.13;
    for (let j = 0; j < 4; j++) {
      const [h, gx, gz] = loss(x, z, flat), k = (h - level) / Math.max(gx * gx + gz * gz, 0.12), cut = Math.min(1, 0.16 / Math.max(Math.hypot(gx, gz) * Math.abs(k), 1e-4));
      x -= gx * k * cut; z -= gz * k * cut;
    }
    put(x, R(), z, 0);
  }
  const k = room(); for (let i = 0; i < k; i++) put(i % PATHS, Math.floor(R() * 3), Math.pow(R(), 1.8), 1); // descending grains
});
export const safetySeeds = (n: number) => seeds(n, (put, _n, room) => {
  const m = Math.floor(n * 0.8); for (let i = 0; i < m; i++) put(i % AGENTS, Math.sqrt(R()), R() * 2 - 1, 0); // agents
  const ring = Math.floor(n * 0.12); for (let i = 0; i < ring; i++) put(R(), R() * 2 - 1, i % 4, 1); // the ring
  const k = room(); for (let i = 0; i < k; i++) put(R(), R(), i % 5, 2); // the light
});
export const tideSeeds = (n: number) => seeds(n, (put, _n, room) => {
  const m = Math.floor(n * 0.86); for (let i = 0; i < m; i++) put(R(), R(), R(), i % 2); // buyers and sellers
  const tape = Math.floor(n * 0.07); for (let i = 0; i < tape; i++) put(R(), R() * 2 - 1, R(), 2);
  const k = room(); for (let i = 0; i < k; i++) put(R(), R(), R(), 3); // the large order
});

// ── Photography: the skyline from the river side, from the same OpenStreetMap footprints as the city model ──
/** x, y: a point on a building's face; z: how far back that building stands, 0 near to 1 far; w: 1 if its lights are warm. */
export const focusSeeds = (J: { r: number; b: number[][] }) => {
  const s = 1.85 / 520, B = J.b.map(([h, m, ...f]) => { let a = 1e9, b = -1e9, y = 0; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); b = Math.max(b, f[i]); y += f[i + 1]; } return { a, b, h, m, depth: Math.max(0, Math.min(1, (y / (f.length / 2) + 420) / 840)) }; }).filter((k) => k.b > -520 && k.a < 520 && k.h > 14);
  const area = B.map((k) => (Math.min(520, k.b) - Math.max(-520, k.a)) * (k.h - k.m) * (k.h > 90 ? 1.6 : k.h > 40 ? 0.7 : 0.25)), cum: number[] = []; let S = 0; area.forEach((v) => { S += v; cum.push(S); });
  return (n: number) => seeds(n, (put) => {
    for (let i = 0; i < n; i++) {
      let lo = 0, hi = cum.length - 1; const t = R() * S; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; }
      const k = B[lo], e = R(), a = Math.max(-520, k.a), b = Math.min(520, k.b), x = e < 0.14 ? a : e < 0.28 ? b : a + R() * (b - a), y = e > 0.9 ? k.h : k.m + R() * (k.h - k.m);
      // edges and roof, then rows of lit windows
      put(x * s, (e > 0.28 && e < 0.9 ? Math.round(y / 11) * 11 : y) * s * 1.5 - 0.8, k.depth, lo % 3 === 0 ? 1 : 0);
    }
  });
};

// ── Sound, Interfaces ──
export const plateSeeds = (n: number) => { const k = Math.ceil(Math.sqrt(n)); return seeds(n, (put) => { for (let i = 0; i < n; i++) if (i % 26 === 0) { const e = (R() - 0.5) * 3.16, s = R() < 0.5 ? -1.58 : 1.58, y = (R() - 0.5) * 0.05; if (R() < 0.5) put(e, y, s, 1); else put(s, y, e, 1); } else put(((i % k + R()) / k - 0.5) * 3, 0, ((Math.floor(i / k) + R()) / k - 0.5) * 3, 0); }); };
export const layoutSeeds = (n: number) => seeds(n, (put, _n, room) => {
  const m = Math.floor(n * 0.95 / 6);
  for (let p = 0; p < 6; p++) for (let i = 0; i < m; i++) {
    const c = i % 10, u = R(), v = R(), j = (R() - 0.5) * 0.006;
    if (c < 4) put(p + (c < 2 ? u : R() < 0.5 ? 0 : 0.98) * (c < 2 ? 0.98 : 1), c < 2 ? (R() < 0.5 ? 0 : 1) : v, j, 0.02);
    else if (p === 1 && c < 9) { const k = Math.floor(u * 9) / 9; put(p + (0.08 + k * 0.92 + R() * 0.055) * 0.98 * 0.95, 1 - 0.08 - v * (0.2 + 0.6 * Math.abs(Math.sin(k * 7 + 1))), j, k > 0.6 && k < 0.7 ? 0.95 : 0.02); }
    else { const l = Math.floor(v * 4), w = 0.45 + 0.4 * Math.abs(Math.sin(p * 3 + l * 2)); put(p + (0.08 + u * w) * 0.98, 0.2 + l * 0.2, j, l === 0 && p === 3 ? 0.9 : -0.35); }
  }
  const P: [number, number][] = [[0, 0], [0, -0.42], [0.1, -0.32], [0.17, -0.48], [0.235, -0.45], [0.165, -0.29], [0.3, -0.29]], k = room();
  for (let i = 0; i < k; i++) { const e = i % 7, a = P[e], b = P[(e + 1) % 7], u = R(); if (i % 3) put(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0, 3); else { const v = R(), y = -0.4 * u; put(-y * 0.7 * v, y, 0, 3); } }
});

// ── Work ──
export const signalSeeds = (n: number) => { const rows = 56, per = Math.ceil(n / rows); return seeds(n, (put) => { for (let i = 0; i < n; i++) put(((Math.floor(i / rows) + R()) / per - 0.5) * 5.2, (i % rows + 0.5) / rows, i % 5 < 2 ? Math.max(0.02, Math.sqrt(R())) : 0, 0); }); };
export const vesselSeeds = (V: VarRecord) => (n: number) => {
  const T = V.r.length, bad = V.r.flatMap((r, i) => (r < -60 ? Array<number>(Math.ceil((r / 90) ** 2)).fill(i) : []));
  return seeds(n, (put, _n, room) => {
    const m = Math.floor(n * 0.68); for (let i = 0; i < m; i++) { const ring = i % 5 < 3; put(ring ? (Math.round(R() * 217) * 8) / (T - 1) : R(), ring ? R() : Math.floor(R() * 30) / 30, 0, 0); }
    const k = room(); for (let i = 0; i < k; i++) put(bad[i % bad.length] / (T - 1), R(), R(), 1);
  });
};
export const arenaSeeds = (n: number) => seeds(n, (put, _n, room) => {
  const m = Math.floor(n * 0.965); for (let i = 0; i < m; i++) put(Math.sqrt(R() * 0.96 + 0.04), R(), i % 10 < 7 ? 1 : R(), i % 2);
  const k = room(); for (let i = 0; i < k; i++) put(0.022 + 0.008 * R(), R(), Math.pow(R(), 0.7), 2);
});
export const threadSeeds = (n: number) => seeds(n, (put) => { for (let i = 0; i < n; i++) put((Math.floor(i / 8) + R()) / Math.ceil(n / 8), i % 8, R(), 0); });

/** Veritas: lines of text into a prism, five columns out. w: 0 the story coming in, 1 the prism, 2 the fan, 3 + k column k. */
export const veritasSeeds = (n: number) => seeds(n, (put, _n, room) => {
  const story = Math.floor(n * 0.27); for (let i = 0; i < story; i++) put(R(), Math.floor(R() * 9), R(), 0);
  const prism = Math.floor(n * 0.09); for (let i = 0; i < prism; i++) put(R(), i % 3, R(), 1);
  const fan = Math.floor(n * 0.06); for (let i = 0; i < fan; i++) put(R(), i % 5, R(), 2);
  const k = room(); for (let i = 0; i < k; i++) put(R(), Math.floor(R() * 13), R(), 3 + (i % 5));
});

/** What the project's own demo shows: three real test receipts from it, and what the 1.72M model answered. The last answer is wrong. */
const RECEIPTS = [['WMT * NBR3341 AR', 'Walmart'], ['AUTO DBT NFLX * 8Q7N', 'Netflix'], ['SWVC EXP 991 TX', 'Southwest Airlines']];
/** 494 million parameters against 1.72 million: the cube root of their ratio is the ratio of the cubes' sides. */
const SMALL = 0.24, BIG = SMALL * Math.cbrt(494.03 / 1.72);
export function readerSeeds(n: number) {
  const W = 900, H = 110, cv = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : new OffscreenCanvas(W, H), x = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null;
  if (!x) throw new Error('no 2d canvas');
  const ink = (s: string, font: string) => { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.font = font; x.textBaseline = 'middle'; x.fillText(s, 4, H / 2); const p = x.getImageData(0, 0, W, H).data, a: [number, number][] = []; for (let i = 0; i < W * H; i++) if (p[i * 4] < 120) a.push([i % W, Math.floor(i / W)]); return a; };
  const k = 0.0036, out = new Float32Array(n * 4), T = RECEIPTS.map(([a, b]) => { const A = ink(a, '600 56px ui-monospace, Menlo, monospace'), B = ink(b, '600 68px Georgia, serif'); return { A, B, wa: Math.max(...A.map((q) => q[0])), y: 0 }; });
  const m = Math.floor(n * 0.86); let c = 0;
  const seed = seeds(n, (put, _n, room) => {
    for (let i = 0; i < m; i++) {
      const g = i % 3, t = T[g], a = t.A[Math.floor(R() * t.A.length)], b = t.B[Math.floor(R() * t.B.length)], y = (1 - g) * 0.62;
      put((a[0] + R() - t.wa) * k - 0.42, y - (a[1] + R() - H / 2) * k, (R() - 0.5) * 0.04, g);
      out.set([0.42 + (b[0] + R()) * k * 0.92, y - (b[1] + R() - H / 2) * k * 0.92, (R() - 0.5) * 0.04, 0], c++ * 4);
    }
    const edge = (s: number, w: number, lattice: boolean) => { const v = [0, 1, 2].map(() => (lattice ? (Math.round(R() * 6) / 6 - 0.5) * s : (R() < 0.5 ? -0.5 : 0.5) * s)), ax = Math.floor(R() * 3); v[ax] = (R() - 0.5) * s; put(v[0], v[1], v[2], w); };
    const q = Math.floor(n * 0.05); for (let i = 0; i < q; i++) edge(SMALL, 3, i % 3 === 0);
    const left = room(); for (let i = 0; i < left; i++) edge(BIG, 4, i % 4 === 0);
  });
  return { seed, out };
}

/** 19 rows of 1,741: nine methods at 95%, nine at 99%, then what the market did. */
export function seriesTexture(V: VarRecord) {
  const w = V.r.length, d = new Float32Array(w * 19);
  (['95', '99'] as const).forEach((l, i) => RECORD_ROWS.forEach((m, k) => d.set(V.levels[l].var[m], (i * 9 + k) * w))); d.set(V.r, 18 * w);
  return { w, h: 19, d };
}
/** Row 0 the mid price; rows 1 to 8 the bids and 9 to 16 the asks, best price first, as the size resting at that price or better. */
export function bookTexture(A: ApexRecord) {
  const w = A.f.length, d = new Float32Array(w * 17 * 4);
  A.f.forEach(([mid, b, a], i) => { d[i * 4] = mid; [b, a].forEach((L2, s) => { let c = 0; for (let k = 0; k < 8; k++) { c += L2[k * 2 + 1] ?? 0; d[((1 + s * 8 + k) * w + i) * 4] = c; } }); });
  return { w, h: 17, d };
}
