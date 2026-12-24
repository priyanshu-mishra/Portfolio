/** Geometry shared by the particle forms and the solid models in the Work rooms, so both draw the same thing. */
export type P3 = [number, number, number];

// ── Apex Arena: the recorded order book (seed 42, 300 ticks, crash at tick 150) ──
export interface ApexRecord { hash: string; crash: number; f: [mid: number, bids: number[], asks: number[]][] }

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

/** The nine methods, in the order their series are stored. */
export const RECORD_ROWS = ['gaussian', 'hist', 'garch', 'gjr', 'fhs', 'split', 'rolling', 'aci', 'dtaci'];

// ── Naval telemetry: 28 made-up readings (the client's data is not public) ──
export const READINGS = Array.from({ length: 28 }, (_, i) => 0.16 + (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) * 0.78);

// ── Risk: one marble for each trading day, in the column of what that day returned ──
/** Marble width, marbles from front to back, basis points per column, and the left end of the scale. */
export const MARBLE = { d: 0.07, rows: 9, bin: 25, from: -800, floor: -1.02, rise: 0.0574 } as const;
/** Where a return in basis points sits along the shelf. The middle of the scale is −125 bp. */
export const marbleX = (bp: number) => ((bp + 125) / MARBLE.bin) * MARBLE.d;
export const marbleBp = (x: number) => (x / MARBLE.d) * MARBLE.bin - 125;
export function marbles(r: number[]) {
  const n = r.length, mean = r.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / n), fill = new Map<number, number>();
  const at = r.map((v, i): P3 => {
    const col = Math.floor((v - MARBLE.from) / MARBLE.bin), k = fill.get(col) ?? 0, layer = Math.floor(k / MARBLE.rows), row = (k * 4) % MARBLE.rows; fill.set(col, k + 1);
    return [marbleX(MARBLE.from + (col + 0.5) * MARBLE.bin) + 0.006 * Math.sin(i * 7.1), MARBLE.floor + MARBLE.d / 2 + layer * MARBLE.rise, (row - (MARBLE.rows - 1) / 2 + (layer % 2 ? 0.25 : -0.25)) * MARBLE.d];
  });
  /** How high the pile would be at this return if the days followed a bell curve with the same average and spread. */
  const bell = (bp: number) => (((n * MARBLE.bin) / (sd * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((bp - mean) / sd) ** 2) / MARBLE.rows) * MARBLE.rise;
  /** Days worse than a loss of bp, counted and as the bell curve expects them. */
  const worse = (bp: number) => {
    const z = (-bp - mean) / sd, t = 1 / (1 + 0.2316419 * Math.abs(z)), tail = 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return { real: r.reduce((a, v) => a + (v < -bp ? 1 : 0), 0), expected: n * (z < 0 ? tail : 1 - tail) };
  };
  return { at, mean, sd, bell, worse };
}

// ── Sound: tubular chimes. A tube's pitch goes with one over the square of its length, so each is cut to its note ──
export const CHIMES = Array.from({ length: 21 }, (_, i) => {
  const hz = 146.83 * 2 ** (Math.floor(i / 5) + [0, 2, 4, 7, 9][i % 5] / 12), a = -1.28 + (2.56 * i) / 20;
  return { x: 1.72 * Math.sin(a), z: 0.55 - 1.15 * Math.cos(a), hz, len: 2.2 * Math.sqrt(146.83 / hz) };
});
export const CHIME_TOP = 1.32, POOL = -1.28;

// ── Photography: a lens taken apart. Along x: the city, the glass, the iris at 0, and the sensor ──
export const LENS = { city: -1.85, sensor: 1.75, small: 0.3, up: 1.25 } as const;
