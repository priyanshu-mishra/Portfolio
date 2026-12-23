/** Pure logic: the record's geometry (day <-> place in the groove) and the four moments. No DOM, no imports. */

export interface Raw { dates: string[]; r: number[]; levels: { '99': { var: { aci: number[] }; breach: { aci: string } } } }
export const DAYS_PER_TURN = 21;
/** Groove band, in disc radii: the first day sits at R_OUT, the last at R_IN. */
export const R_OUT = 0.955, R_IN = 0.4;
export const INV = 2048;

export interface Rec {
  n: number; dates: string[]; ret: number[]; lim: number[]; breach: boolean[];
  rad: Float32Array; inv: Float32Array;
}

export function build(d: Raw): Rec {
  const ret = d.r, lim = d.levels['99'].var.aci, b = d.levels['99'].breach.aci, n = d.dates.length;
  if (!n || ret.length !== n || lim.length !== n || b.length !== n) throw new Error('record: lengths differ');
  // Spacing follows the loss limit: a wider limit takes more room on the disc.
  const cum = new Float64Array(n);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.min(Math.sqrt(Math.abs(lim[i]) / 100), 4);
  const rad = new Float32Array(n);
  for (let i = 0; i < n; i++) rad[i] = R_OUT - (R_OUT - R_IN) * (cum[i] / cum[n - 1]);
  const inv = new Float32Array(INV);
  for (let k = 0, i = n - 2; k < INV; k++) {
    const r = R_IN + (R_OUT - R_IN) * (k / (INV - 1));
    while (i > 0 && rad[i] < r) i--;
    inv[k] = i + Math.min(1, Math.max(0, (rad[i] - r) / (rad[i] - rad[i + 1])));
  }
  return { n, dates: d.dates, ret, lim, breach: Array.from(b, (c) => c === '1'), rad, inv };
}

export const clampDay = (rec: Rec, d: number) => Math.min(rec.n - 1, Math.max(0, d));
export function radiusOf(rec: Rec, day: number) {
  const d = clampDay(rec, day), i = Math.min(rec.n - 2, Math.floor(d));
  return rec.rad[i] + (rec.rad[i + 1] - rec.rad[i]) * (d - i);
}
/** The day whose groove lies at this radius (the tonearm dropped anywhere). */
export function dayOfRadius(rec: Rec, r: number) {
  const x = Math.min(1, Math.max(0, (r - R_IN) / (R_OUT - R_IN))) * (INV - 1), k = Math.min(INV - 2, Math.floor(x));
  return rec.inv[k] + (rec.inv[k + 1] - rec.inv[k]) * (x - k);
}
/** Where on the unturned disc a day is cut. Screen angle, clockwise, radians. */
export const angleOf = (day: number) => (-2 * Math.PI * day) / DAYS_PER_TURN;
/** The same sum the shader does: a point (radius, disc angle) back to a day. */
export function dayAt(rec: Rec, r: number, angle: number) {
  const t = -angle / (2 * Math.PI), a = t - Math.floor(t);
  return DAYS_PER_TURN * (Math.floor(dayOfRadius(rec, r) / DAYS_PER_TURN - a + 0.5) + a);
}

export interface Moment { key: 'worst' | 'quiet' | 'wild' | 'latest'; day: number; name: string; detail: string }

export const niceDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
export const pct = (bp: number) => `${bp > 0 ? '+' : bp < 0 ? '−' : ''}${(Math.abs(bp) / 100).toFixed(2)}%`;

export function moments(rec: Rec): Moment[] {
  let worst = 0;
  for (let i = 1; i < rec.n; i++) if (rec.ret[i] < rec.ret[worst]) worst = i;
  let q = 0, qLen = 0;
  for (let i = 0, start = 0; i <= rec.n; i++) {
    if (i < rec.n && !rec.breach[i]) continue;
    if (i - start > qLen) { q = start; qLen = i - start; }
    start = i + 1;
  }
  let w = 0, best = -1;
  for (let i = 0; i + 21 <= rec.n; i++) {
    const s = rec.ret.slice(i, i + 21), m = s.reduce((a, b) => a + b, 0) / 21, v = s.reduce((a, b) => a + (b - m) ** 2, 0) / 20;
    if (v > best) { best = v; w = i; }
  }
  const last = rec.n - 1;
  return [
    { key: 'worst', day: worst, name: 'The worst day', detail: `${pct(rec.ret[worst])} after ${niceDate(rec.dates[worst])}` },
    { key: 'quiet', day: q, name: `${qLen} days without a breach`, detail: `from ${niceDate(rec.dates[q])}` },
    { key: 'wild', day: w, name: 'The wildest 21 days', detail: `from ${niceDate(rec.dates[w])}` },
    { key: 'latest', day: last, name: 'The latest day', detail: niceDate(rec.dates[last]) },
  ];
}
