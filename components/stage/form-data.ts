/** Geometry shared by the particle forms and the solid models in the Work rooms, so both draw the same thing. */
export type P3 = [number, number, number];

// ── Apex Arena: the recorded order book (seed 42, 300 ticks, crash at tick 150) ──
export interface ApexRecord { hash: string; crash: number; f: [mid: number, bids: number[], asks: number[]][] }
export interface BookBox { x: number; y: number; z: number; w: number; h: number; d: number; s: -1 | 1; t: number }
export const BOOK = { kx: 0.022, mid: 2150, kz: 0.0135, h: 0.018, y: -0.62 };
export const bookX = (p: number) => (p - BOOK.mid) * BOOK.kx;
export const bookZ = (t: number) => (150 - t) * BOOK.kz;
/** One box per price level per tick; height is the size resting at that price or better. */
export function bookBoxes(A: ApexRecord): BookBox[] {
  const out: BookBox[] = [];
  A.f.forEach(([, bids, asks], i) => {
    for (const [L, s] of [[bids, -1], [asks, 1]] as const) {
      let c = 0;
      for (let k = 0; k < L.length; k += 2) {
        c += L[k + 1];
        const x0 = bookX(L[k]), x1 = k + 2 < L.length ? bookX(L[k + 2]) : x0 + s * 0.084;
        out.push({ x: (x0 + x1) / 2, y: BOOK.y, z: bookZ(i + 1), w: Math.max(0.0036, Math.abs(x1 - x0)), h: c * BOOK.h, d: BOOK.kz * 0.74, s, t: i + 1 });
      }
    }
  });
  return out;
}

// ── Aegis: credit: every claim to its calculations, to its evidence, to its filings ──
export interface CreditGraph { claims: { id: string; kind: string; s: string; c: string[] }[]; calcs: Record<string, { i: string; m: string; p: string; v: string; u: string; e: number[] }>; sources: Record<string, number> }
export const ISSUERS = ['UPS', 'VOD', 'CMCSA'];
const GX = [-1.75, 0, 1.75], PW = 1.7, PH = 2.2, TOP = 3.3;
/** Fit the tree into the body's space. */
const fit = (p: P3): P3 => [p[0] * 0.62, (p[1] - 1.25) * 0.55, p[2] * 0.62];
export function creditTree(D: CreditGraph) {
  const calcs = Object.entries(D.calcs), claimAt: P3[] = D.claims.map((_, i) => [(i % 2 ? 1 : -1) * (PW / 2 - 0.02), TOP + PH / 2 - ((290 + i * 70) / 1980) * PH, 0.012]);
  const calcAt: Record<string, P3> = {}, evAt: P3[] = [], evIs: number[] = [];
  ISSUERS.forEach((s, g) => {
    const m = calcs.filter(([, v]) => v.i === s);
    m.forEach(([id], j) => { const a = (j / m.length) * 6.283 + g; calcAt[id] = [GX[g] + Math.cos(a) * 0.52, 1.12 + (j % 3) * 0.11, Math.sin(a) * 0.5]; });
    const e = [...new Set(m.flatMap(([, v]) => v.e))];
    e.forEach((x, j) => { const r = 0.16 + 0.66 * Math.sqrt((j + 0.5) / e.length), a = j * 2.39996; evIs[x] = g; evAt[x] = [GX[g] + Math.cos(a) * r, -0.35 + Math.sin(j * 1.7) * 0.1, Math.sin(a) * r]; });
  });
  const fileAt: P3[] = ISSUERS.map((_, g) => [GX[g], -1.72, 0]), threads: [P3, P3, number][] = [];
  const run = (a: P3, b: P3, ta: number, tb: number) => {
    const page = a[1] > 2, c1: P3 = [a[0] + Math.sign(a[0]) * (page ? 0.35 : 0), a[1] - (page ? 0.15 : (a[1] - b[1]) * 0.5), a[2] + (page ? 0.25 : 0)], c2: P3 = [b[0], b[1] + (a[1] - b[1]) * 0.5, b[2]];
    const at = (u: number): P3 => { const v = 1 - u, k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; return [0, 1, 2].map((q) => a[q] * k[0] + c1[q] * k[1] + c2[q] * k[2] + b[q] * k[3]) as P3; };
    for (let i = 0; i < 24; i++) threads.push([fit(at(i / 24)), fit(at((i + 1) / 24)), ta + ((tb - ta) * i) / 24]);
  };
  D.claims.forEach((k, i) => k.c.forEach((x) => { if (calcAt[x]) run(claimAt[i], calcAt[x], 0.95, 0.6); }));
  calcs.forEach(([id, v]) => v.e.forEach((e) => { if (evAt[e]) run(calcAt[id], evAt[e], 0.6, 0.2); }));
  evAt.forEach((p, e) => { if (p) run(p, fileAt[evIs[e]], 0.2, 0); });
  // the memo page (its lines are the claims) and the stacks of filings
  const type: [P3, P3][] = [], line = (a: P3, b: P3) => type.push([fit(a), fit(b)]), q = PW / 2, y0 = TOP - PH / 2, y1 = TOP + PH / 2;
  D.claims.forEach((k, i) => { const y = claimAt[i][1]; line([-q + 0.1, y, 0], [-q + 0.1 + Math.min(1.5, k.s.length * 0.0185), y, 0]); });
  ([[-q, y0, q, y0], [-q, y1, q, y1], [-q, y0, -q, y1], [q, y0, q, y1]] as const).forEach(([a, b, c, d]) => line([a, b, 0], [c, d, 0]));
  ISSUERS.forEach((s, k) => { for (let j = 0; j < (D.sources[s] ?? 0); j++) { const y = -1.725 - j * 0.085, c = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]): P3 => [GX[k] + a * 0.39, y, b * 0.5]); c.forEach((v, i) => line(v, c[(i + 1) % 4])); } });
  return { threads, type, claimAt: claimAt.map(fit), calcAt, evAt, fileAt: fileAt.map(fit), fit };
}

// ── Data-centre finance: thirteen illustrative capital stacks (the study's own figures are not public) ──
export function stacks(shockBp: number) {
  const rate = 0.05 + shockBp / 10000;
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, noi = 64 + (i % 5) * 4.5 + t * 18, debt = 980 - (i % 4) * 45 + (1 - t) * 140, dscr = noi / (debt * rate), h = 0.55 + 0.95 * ((i * 7) % 13) / 12;
    const eq = 0.22 + (i % 3) * 0.06, mez = 0.18 + ((i + 1) % 3) * 0.04, col = i % 5, row = Math.floor(i / 5);
    return { x: (col - (row === 2 ? 1 : 2)) * 0.82, z: (row - 1) * 0.86, noi, debt, dscr, broken: dscr < 1.2, h, parts: [h * (1 - eq - mez), h * mez, h * eq] };
  });
}

// ── Aegis: risk: where a day and a forecast sit in space (forecasts are in basis points) ──
export const RECORD = { w: 4.7, h: 0.000875, y: 0.62, d: 1.9 };

// ── Naval telemetry: a drawn hull, and 28 made-up readings (the client's data is not public) ──
export const shipBeam = (u: number) => 0.24 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, u), 2.4)), 0.8) * (u < -0.9 ? 0.8 : 1);
export const READINGS = Array.from({ length: 28 }, (_, i) => 0.16 + (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) * 0.78);
