/**
 * Seeds for the living forms (sim/shaders/motion.ts moves them) and the small textures they read:
 * the poses of the throw, the published forecasts and the recorded order book.
 */
import { RECORD_ROWS, type ApexRecord } from './form-data';
import type { VarRecord } from './forms';

const TAU = Math.PI * 2, R = Math.random;
type Put = (x: number, y: number, z: number, w: number) => void;
/** Fills exactly n seeds; `draw(put, left)` may stop early and the rest repeat what it placed. */
function seeds(n: number, draw: (put: Put, n: number, room: () => number) => void) {
  const a = new Float32Array(n * 4); let k = 0;
  draw((x, y, z, w) => { if (k < n) { const o = k++ * 4; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = w; } }, n, () => n - k);
  for (let i = k; i < n && k > 0; i++) a.copyWithin(i * 4, (i % k) * 4, (i % k) * 4 + 4);
  return a;
}
const ball = (r: number): [number, number, number] => { const y = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - y * y), d = r * Math.cbrt(R()); return [d * s * Math.cos(a), d * y, d * s * Math.sin(a)]; };

// ── Risk ──
/** Basis points to x, for the sand and for the pointer's limit. */
export const SAND_X = 0.0046;
export function sandSeeds(V: VarRecord) {
  const T = V.r.length, g = 0.046, lanes = 9, pile = new Map<string, number>();
  const slot = V.r.map((bp) => {
    const c = Math.round((bp * SAND_X) / g); let best = 0, low = 1e9;
    for (let l = 0; l < lanes; l++) { const h = (pile.get(`${c},${l}`) ?? 0) + Math.abs(l - 4) * 1.1; if (h < low - 1e-6 || (h < low + 0.5 && R() < 0.4)) { low = h; best = l; } }
    const h = pile.get(`${c},${best}`) ?? 0; pile.set(`${c},${best}`, h + 1);
    return [Math.max(-2.9, c * g) + (R() - 0.5) * 0.02, -0.93 + h * g * 0.86, (best - 4) * g * 1.7 + (R() - 0.5) * 0.02];
  });
  return (n: number) => seeds(n, (put, _n, room) => {
    const per = Math.floor((n * 0.88) / T);
    slot.forEach(([x, y, z], i) => { for (let j = 0; j < per; j++) { const b = ball(0.022); put(x + b[0], y + b[1], z + b[2], (i / T) * 0.9); } });
    const m = room(); for (let i = 0; i < m; i++) { const rim = i % 3; put(R(), -0.975 - (rim === 0 ? R() * 0.05 : 0), rim === 0 ? 0.46 : (R() - 0.5) * 0.92, rim === 0 ? 1.95 : 1.62); }
  });
}
/** Days worse than x, for the caption under the pointer. */
export const daysPast = (V: VarRecord, bp: number) => V.r.reduce((a, r) => a + (r < bp ? 1 : 0), 0);

// ── Markets ──
export const flockSeeds = (A: ApexRecord) => (n: number) => seeds(n, (put, _n, room) => {
  const m = Math.floor(n * 0.94); for (let i = 0; i < m; i++) { const b = ball(1); put(b[0], b[1], b[2], i % 2 ? 1 : 0.02); }
  const k = room(), f = A.f; for (let i = 0; i < k; i++) { const u = i / k, q = u * (f.length - 1), a = Math.floor(q), p = f[a][0] + (f[Math.min(f.length - 1, a + 1)][0] - f[a][0]) * (q - a); put((u - 0.5) * 5.2, (p - 2160) * 0.0035 + (R() - 0.5) * 0.012, (R() - 0.5) * 0.012, 3); }
});

// ── Sea ──
export const waveSeeds = (n: number) => seeds(n, (put, _n, room) => {
  // most dots sit on lines that run along the wave, the way a woodcut would cut them
  const lines = 118, m = Math.floor(n * 0.86);
  for (let i = 0; i < m; i++) { const l = i % lines, u = (l + 0.5) / lines, v = u < 0.36 ? u * 0.42 / 0.36 : u < 0.56 ? 0.42 + (u - 0.36) * 0.9 : u < 0.84 ? 0.6 + (u - 0.56) * 0.857 : 0.84 + (u - 0.84); put(v + (R() - 0.5) * 0.0012, R(), ((Math.floor(i / lines) + R()) / Math.ceil(m / lines) - 0.5) * 5.4, 0); }
  const s = Math.floor(n * 0.11); for (let i = 0; i < s; i++) put(R(), R(), (R() - 0.5) * 5.2, 2);
  // the boat: a hull, a mast, one sail
  const b = room(); for (let i = 0; i < b; i++) {
    const c = i % 10;
    if (c < 5) { const u = R() * 2 - 1, k = R(), w = 0.055 * (1 - u * u); put(u * (0.17 + 0.05 * k), 0.075 * k + 0.05 * u * u, (R() < 0.5 ? -1 : 1) * w * (0.5 + 0.5 * k), 4); }
    else if (c < 9) { const u = R(), k = R() * (1 - u); put(0.015 + k * 0.17, 0.09 + u * 0.36, 0.02 * Math.sin(k * 5), 4); }
    else put(0, 0.05 + R() * 0.43, 0, 4);
  }
});

// ── Mat: two bodies, a shoulder throw. Side view; x is the way it goes, z only separates left from right ──
const JOINTS = 15; // head, neck, pelvis, then left and right: shoulder, elbow, hand, hip, knee, foot
const L = { torso: 0.31, neck: 0.125, arm: 0.17, fore: 0.17, thigh: 0.245, shin: 0.25 };
type V2 = [number, number];
interface Pose { p: V2; a: number; face: number; feet: [V2, V2]; hands: [V2, V2]; nod?: number }
/** Attacker, thrown. Angles in degrees clockwise from upright. Hands and feet are where they are; the joints between are solved. */
const KEYS: [Pose, Pose][] = [
  [{ p: [0.02, 0.485], a: -9, face: -1, feet: [[-0.1, 0], [0.16, 0]], hands: [[-0.25, 0.74], [-0.27, 0.66]] }, { p: [-0.5, 0.485], a: 9, face: 1, feet: [[-0.63, 0], [-0.37, 0]], hands: [[-0.23, 0.76], [-0.21, 0.67]] }],
  [{ p: [0, 0.475], a: -13, face: -1, feet: [[-0.15, 0], [0.16, 0]], hands: [[-0.28, 0.72], [-0.3, 0.64]] }, { p: [-0.45, 0.485], a: 13, face: 1, feet: [[-0.6, 0], [-0.3, 0]], hands: [[-0.2, 0.74], [-0.19, 0.65]] }],
  [{ p: [-0.03, 0.42], a: 4, face: 0.2, feet: [[-0.16, 0], [0.12, 0]], hands: [[-0.18, 0.72], [-0.2, 0.6]] }, { p: [-0.33, 0.49], a: 20, face: 1, feet: [[-0.55, 0], [-0.22, 0]], hands: [[-0.02, 0.7], [0.02, 0.66]] }],
  [{ p: [0, 0.35], a: 30, face: 1, feet: [[-0.13, 0], [0.13, 0]], hands: [[0.2, 0.62], [0.24, 0.55]] }, { p: [-0.17, 0.5], a: 38, face: 1, feet: [[-0.5, 0.02], [-0.3, 0]], hands: [[0.26, 0.6], [0.2, 0.52]] }],
  [{ p: [0, 0.42], a: 62, face: 1, feet: [[-0.13, 0], [0.13, 0]], hands: [[0.36, 0.42], [0.42, 0.36]] }, { p: [-0.13, 0.67], a: 82, face: 1, feet: [[-0.6, 0.6], [-0.56, 0.42]], hands: [[0.42, 0.42], [0.36, 0.34]] }],
  [{ p: [-0.01, 0.46], a: 92, face: 1, feet: [[-0.13, 0], [0.13, 0]], hands: [[0.4, 0.24], [0.44, 0.2]] }, { p: [0.03, 0.83], a: 132, face: 1, feet: [[-0.36, 1.12], [-0.26, 1.2]], hands: [[0.46, 0.24], [0.6, 0.42]] }],
  [{ p: [-0.02, 0.475], a: 106, face: 1, feet: [[-0.13, 0], [0.13, 0]], hands: [[0.36, 0.16], [0.42, 0.14]] }, { p: [0.33, 0.76], a: 186, face: 1, feet: [[0.26, 1.24], [0.42, 1.2]], hands: [[0.4, 0.15], [0.62, 0.4]] }],
  [{ p: [-0.02, 0.475], a: 104, face: 1, feet: [[-0.13, 0], [0.13, 0]], hands: [[0.34, 0.15], [0.4, 0.14]] }, { p: [0.6, 0.4], a: 238, face: 1, feet: [[0.98, 0.66], [1.0, 0.5]], hands: [[0.36, 0.15], [0.62, 0.05]] }],
  [{ p: [0, 0.44], a: 82, face: 1, feet: [[-0.13, 0], [0.15, 0]], hands: [[0.35, 0.17], [0.42, 0.16]] }, { p: [0.72, 0.085], a: 268, face: 1, feet: [[1.12, 0.2], [1.16, 0.03]], hands: [[0.38, 0.18], [0.62, 0.03]] }],
  [{ p: [0.03, 0.42], a: 58, face: 1, feet: [[-0.15, 0], [0.2, 0]], hands: [[0.36, 0.22], [0.46, 0.18]] }, { p: [0.73, 0.075], a: 270, face: 1, feet: [[1.1, 0.03], [1.18, 0.03]], hands: [[0.4, 0.2], [0.6, 0.03]] }],
];
/** Two-bone reach from a towards t; `bend` picks the side the middle joint goes to. */
function reach(a: V2, t: V2, l1: number, l2: number, bend: number): [V2, V2] {
  const dx = t[0] - a[0], dy = t[1] - a[1], d = Math.max(0.02, Math.min(l1 + l2 - 0.004, Math.hypot(dx, dy))), k = Math.atan2(dy, dx), c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))) * bend;
  return [[a[0] + Math.cos(k + c) * l1, a[1] + Math.sin(k + c) * l1], [a[0] + Math.cos(k) * d, a[1] + Math.sin(k) * d]];
}
function body(P: Pose, off: number, out: Float32Array, row: number) {
  const a = (P.a * Math.PI) / 180, up: V2 = [Math.sin(a), Math.cos(a)], neck: V2 = [P.p[0] + up[0] * L.torso, P.p[1] + up[1] * L.torso], n = a + P.face * 0.22, turn = Math.cos((P.face * Math.PI) / 2), put = (j: number, p: V2, z: number) => { const o = (row * 32 + off + j) * 4; out[o] = p[0] * 1.42; out[o + 1] = p[1] * 1.42; out[o + 2] = z * 1.42; out[o + 3] = 1; };
  put(0, [neck[0] + Math.sin(n) * L.neck, neck[1] + Math.cos(n) * L.neck], 0); put(1, neck, 0); put(2, P.p, 0);
  for (const s of [0, 1]) {
    // a body seen side-on hides its width in depth; turning brings the shoulders across the picture
    const side = s ? 1 : -1, sh: V2 = [neck[0] - up[0] * 0.035 + side * 0.07 * turn, neck[1] - up[1] * 0.035], hip: V2 = [P.p[0] + side * 0.035 * turn, P.p[1]], f = P.face < 0 ? -1 : 1;
    const [el, ha] = reach(sh, P.hands[s], L.arm, L.fore, -f), [kn, fo] = reach(hip, [P.feet[s][0], P.feet[s][1] + 0.02], L.thigh, L.shin, f), o = 3 + s * 6;
    put(o, sh, side * 0.095); put(o + 1, el, side * 0.12); put(o + 2, ha, side * 0.075); put(o + 3, hip, side * 0.055); put(o + 4, kn, side * 0.075); put(o + 5, fo, side * 0.07);
  }
}
const SEGS: [number, number, number, number][] = [[0, 0, 0.098, 0.098], [2, 1, 0.118, 0.142], [1, 0, 0.05, 0.045], [3, 9, 0.075, 0.075], ...[3, 9].flatMap((o): [number, number, number, number][] => [[o, o + 1, 0.062, 0.046], [o + 1, o + 2, 0.045, 0.032], [o + 3, o + 4, 0.092, 0.06], [o + 4, o + 5, 0.06, 0.038]])];
/** 48 poses of 15 + 15 joints, and on the last row which joints each limb runs between and how thick it is. */
export function throwPoses() {
  const W = 32, H = 49, d = new Float32Array(W * H * 4), N = KEYS.length - 1;
  const mix = (k: (p: Pose) => number[], who: 0 | 1, t: number) => { // Catmull-Rom through the keys
    const i = Math.min(N - 1, Math.floor(t)), u = t - i, g = (j: number) => k(KEYS[Math.max(0, Math.min(N, j))][who]), a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2);
    return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * u * u * u));
  };
  for (let r = 0; r < 48; r++) for (const who of [0, 1] as const) {
    const t = (r / 47) * N, v = mix((p) => [...p.p, p.a, p.face, ...p.feet.flat(), ...p.hands.flat()], who, t);
    body({ p: [v[0], v[1]], a: v[2], face: v[3], feet: [[v[4], Math.max(0, v[5])], [v[6], Math.max(0, v[7])]], hands: [[v[8], v[9]], [v[10], v[11]]] }, who * JOINTS, d, r);
  }
  for (const who of [0, 1]) SEGS.forEach(([a, b, ra, rb], i) => d.set([a + who * JOINTS, b + who * JOINTS, ra, rb], (48 * W + who * SEGS.length + i) * 4));
  return { w: W, h: H, d };
}
export const throwSeeds = (n: number) => seeds(n, (put, _n, room) => {
  const len = SEGS.map(([a, b, ra, rb]) => (a === b ? 0.11 : (a === 2 ? 0.42 : a === 1 ? 0.05 : a === 3 && b === 9 ? 0.05 : 0.33) * (ra + rb) * 1.9)), S = len.reduce((a, b) => a + b, 0);
  for (const who of [0, 1]) len.forEach((l, i) => { const m = Math.floor((l / S) * n * 0.475); for (let j = 0; j < m; j++) put(who * SEGS.length + i + R() * 0.98, R(), (j + R()) / m, who); });
  // the path of the thrown one's feet and head, the way Marey drew his
  const m = room(), J = [JOINTS + 8, JOINTS + 14, JOINTS]; for (let i = 0; i < m; i++) put(J[i % 3], 0, (i + R()) / m, 2);
});

// ── Light: the skyline from the river side, from the same OpenStreetMap footprints as the city model ──
export const obscuraSeeds = (J: { r: number; b: number[][] }) => {
  const s = 1.3 / 520, B = J.b.map(([h, m, ...f]) => { let a = 1e9, b = -1e9; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); b = Math.max(b, f[i]); } return { a, b, h, m }; }).filter((k) => k.b > -520 && k.a < 520 && k.h > 14);
  const area = B.map((k) => (Math.min(520, k.b) - Math.max(-520, k.a)) * (k.h - k.m) * (k.h > 90 ? 1.5 : k.h > 40 ? 0.8 : 0.3)), cum: number[] = []; let S = 0; area.forEach((v) => { S += v; cum.push(S); });
  const roof = (): [number, number] => {
    let lo = 0, hi = cum.length - 1; const t = R() * S; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; }
    const k = B[lo], e = R(), a = Math.max(-520, k.a), b = Math.min(520, k.b), x = e < 0.16 ? a : e < 0.32 ? b : a + R() * (b - a), y = e > 0.9 ? k.h : k.m + R() * (k.h - k.m);
    return [x * s, (e > 0.32 && e < 0.9 ? Math.round(y / 9) * 9 : y) * s - 0.42];
  };
  return (n: number) => seeds(n, (put, _n, room) => {
    const m = Math.floor(n * 0.93); for (let i = 0; i < m; i++) { const [x, y] = roof(), c = i % 20; put(x, y, R(), c < 10 ? 0 : c < 14 ? 1 : 2); }
    const k = room(), A = 0, F = 1.75, h = 0.85, w = 1.35; for (let i = 0; i < k; i++) {
      const c = i % 8, u = R() * 2 - 1;
      if (c < 3) { const a = R() * TAU, d = 0.02 + 0.5 * Math.pow(R(), 2.2); put(0, Math.sin(a) * d, Math.cos(a) * d, 3.75); }
      else if (c < 5) put(R() < 0.5 ? A : F, u * h, R() < 0.5 ? -w : w, 3.7); else if (c < 7) put(R() < 0.5 ? A : F, R() < 0.5 ? -h : h, u * w, 3.7); else put(A + R() * (F - A), R() < 0.5 ? -h : h, R() < 0.5 ? -w : w, 3.7);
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
export const threadSeeds = (n: number) => seeds(n, (put) => { for (let i = 0; i < n; i++) put((Math.floor(i / 7) + R()) / Math.ceil(n / 7), i % 7, R(), 0); });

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
