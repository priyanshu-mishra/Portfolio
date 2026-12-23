/**
 * Forms: the shapes the particle body can take. Each builder returns n dots as xyzw (w = tone, 0 the
 * world's first colour, 1 its second). Data forms are drawn from the published files, never from formulas:
 * the forecast record (public/data/aegis-var.json), the recorded order book (public/forms/apex.json) and the
 * credit memo's evidence graph (public/forms/credit.json). Forms marked "drawn" are illustrations.
 *
 * Every form is ranked onto the same column-then-row order (`arrange`), so a dot on the left of one shape
 * goes to the left of the next and crowds flow instead of scattering.
 */
import { PLACES } from '@/content/path';
import { EDGES, NODES, NODE_R, WEB, edgePoint, netLayout } from '@/content/network';
import { isLand } from './land';
import { RECORD, bookBoxes, creditTree, shipBeam, stacks, type ApexRecord, type CreditGraph, type P3 } from './form-data';

export type FormId =
  | 'network' | 'portrait' | 'record' | 'book' | 'ship' | 'stacks' | 'rails' | 'roots' | 'earth'
  | 'waves' | 'belt' | 'iris' | 'table' | 'pages' | 'frame' | 'line';

export interface VarRecord { dates: string[]; r: number[]; levels: Record<'95' | '99', { var: Record<string, number[]>; breach: Record<string, string> }> }

const TAU = Math.PI * 2;
/** Low-discrepancy sequence: even cover without clumps. */
const halton = (i: number, b: number) => { let f = 1, r = 0; for (let k = i + 1; k > 0; k = Math.floor(k / b)) { f /= b; r += f * (k % b); } return r; };

// ── data, fetched once and only when a form needs it ──
const cache = new Map<string, Promise<unknown>>();
export function data<T>(url: string): Promise<T> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p as Promise<T>;
}
export const varRecord = () => data<VarRecord>('/data/aegis-var.json');
export const apexRecord = () => data<ApexRecord>('/forms/apex.json');
export const creditGraph = () => data<CreditGraph>('/forms/credit.json');

// ── samplers ──
class Dots {
  readonly a: Float32Array; k = 0;
  constructor(readonly n: number) { this.a = new Float32Array(n * 4); }
  put(x: number, y: number, z: number, w = 0) { if (this.k < this.n) { const o = this.k++ * 4; this.a[o] = x; this.a[o + 1] = y; this.a[o + 2] = z; this.a[o + 3] = w; } }
  /** Any dots a builder did not place repeat ones it did, so rounding never leaves strays at the origin. */
  fill() { const m = this.k; for (let i = m; i < this.n && m > 0; i++) this.a.copyWithin(i * 4, (i % m) * 4, (i % m) * 4 + 4); return this.a; }
}
type Seg = readonly [P3, P3, number, number?]; // from, to, tone, weight
/** n dots along a set of lines, in proportion to length times weight. */
function along(D: Dots, segs: Seg[], n: number, jitter = 0) {
  const cum = new Float32Array(segs.length); let s = 0;
  segs.forEach(([a, b, , w = 1], i) => { s += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * w; cum[i] = s; });
  for (let i = 0, k = 0; i < n; i++) {
    const d = ((i + 0.5) / n) * s;
    while (k < segs.length - 1 && cum[k] < d) k++;
    const [a, b, tone] = segs[k], prev = k ? cum[k - 1] : 0, u = (d - prev) / Math.max(1e-6, cum[k] - prev), j = () => (Math.random() - 0.5) * jitter;
    D.put(a[0] + (b[0] - a[0]) * u + j(), a[1] + (b[1] - a[1]) * u + j(), a[2] + (b[2] - a[2]) * u + j(), tone);
  }
}
/** n dots over the tops and sides of boxes [cx, y0, cz, w, h, d, tone], by area, with extra weight on the top rim. */
function boxes(D: Dots, list: readonly (readonly [number, number, number, number, number, number, number])[], n: number, side = 0.7) {
  const areas = list.map(([, , , w, h, d]) => w * d * 1.6 + 2 * (w + d) * h * side), total = areas.reduce((a, b) => a + b, 0);
  let acc = 0, k = 0, cum = areas[0];
  for (let i = 0; i < n; i++) {
    acc = ((i + 0.5) / n) * total;
    while (k < list.length - 1 && cum < acc) cum += areas[++k];
    const [cx, y0, cz, w, h, d, tone] = list[k], topA = w * d * 1.6, u = Math.random(), v = Math.random();
    if (Math.random() * areas[k] < topA) D.put(cx + (u - 0.5) * w, y0 + h, cz + (v - 0.5) * d, tone);
    else {
      const p = u * 2 * (w + d), y = y0 + h * Math.sqrt(v);
      if (p < w) D.put(cx - w / 2 + p, y, cz + d / 2, tone);
      else if (p < w + d) D.put(cx + w / 2, y, cz + d / 2 - (p - w), tone);
      else if (p < 2 * w + d) D.put(cx + w / 2 - (p - w - d), y, cz - d / 2, tone);
      else D.put(cx - w / 2, y, cz - d / 2 + (p - 2 * w - d), tone);
    }
  }
}

// ── the portrait: a tone and relief map, walked along a Hilbert curve so dots land evenly ──
async function portrait(n: number) {
  const img = await createImageBitmap(await (await fetch('/forms/portrait.webp')).blob());
  const W = img.width, H = img.height, c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : new OffscreenCanvas(W, H);
  const ctx = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null; if (!ctx) throw new Error('no 2d canvas');
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, W, H).data, S = 512, idx: number[] = [], cum: number[] = []; let s = 0;
  for (let d = 0; d < S * S; d++) {
    let x = 0, y = 0;
    for (let q = 1, t = d; q < S; q *= 2) { const rx = 1 & (t >> 1), ry = 1 & (t ^ rx); if (!ry) { if (rx) { x = q - 1 - x; y = q - 1 - y; } [x, y] = [y, x]; } x += q * rx; y += q * ry; t >>= 2; }
    if (x >= W || y >= H) continue;
    const k = (y * W + x) * 4, dark = 1 - px[k] / 255;
    if (dark < 0.03) continue;
    s += Math.pow(dark, 1.55); idx.push(y * W + x); cum.push(s);
  }
  const D = new Dots(n);
  for (let i = 0, k = 0; i < n; i++) {
    const d = ((i + Math.random()) / n) * s; while (k < cum.length - 1 && cum[k] < d) k++;
    const q = idx[k], x = (q % W) + Math.random(), y = Math.floor(q / W) + Math.random();
    D.put((x / W - 0.5) * 3.1, (0.5 - y / H) * 3.1 * (H / W) + 0.02, (px[q * 4 + 1] / 255 - 0.55) * 1.25, 0);
  }
  return D.fill();
}

// ── data forms ──
/** The site's own graph (content/network.ts): a ball of dots per node, dust along every link, the faint web around it, and the portrait far behind. */
async function network(n: number) {
  const D = new Dots(n), L = netLayout(), area = NODES.map((k) => NODE_R[k.kind] ** 2), total = area.reduce((a, b) => a + b, 0);
  NODES.forEach((k, i) => {
    const m = Math.floor((area[i] / total) * n * 0.15), r = NODE_R[k.kind] * 1.75, tone = k.kind === 'me' ? 1 : k.kind === 'thread' ? 0.85 : 0.04;
    for (let j = 0; j < m; j++) { const y = 1 - ((j + 0.5) / m) * 2, a = j * 2.39996, s = Math.sqrt(1 - y * y); D.put(L[i * 3] + r * s * Math.cos(a), L[i * 3 + 1] + r * y, L[i * 3 + 2] + r * s * Math.sin(a), tone); }
  });
  const per = Math.floor((n * 0.17) / EDGES.length), g = (w: number) => (Math.random() + Math.random() + Math.random() - 1.5) * w;
  for (let e = 0; e < EDGES.length; e++) for (let j = 0; j < per; j++) { const u = (j + Math.random()) / per, [x, y, z] = edgePoint(e, u, L), w = 0.012 + 0.05 * Math.sin(u * Math.PI) * (j % 4 ? 0.15 : 1); D.put(x + g(w), y + g(w), z + g(w), 0.02); }
  const web: Seg[] = WEB.links.map(([a, b]) => [WEB.pts[a], WEB.pts[b], -0.72]);
  along(D, web, Math.floor(n * 0.1), 0.01);
  // far behind, barely there: the person
  const P = await portrait(Math.floor(n * 0.46));
  for (let i = 0; i < P.length; i += 4) D.put(P[i] * 1.5 + 0.1, P[i + 1] * 1.5 - 0.1, P[i + 2] * 0.5 - 1.7, -0.5);
  while (D.k < n) { const c = WEB.pts[D.k % WEB.pts.length], y = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - y * y), r = 0.026 * Math.cbrt(Math.random()); D.put(c[0] + r * s * Math.cos(a), c[1] + r * y, c[2] + r * s * Math.sin(a), -0.35); }
  return D.a;
}
const METHODS = ['gaussian', 'hist', 'garch', 'gjr', 'fhs', 'split', 'rolling', 'aci', 'dtaci'];
/** All 31,338 forecasts as eighteen threads; the 1,058 that broke hang down to the loss that broke them. */
async function record(n: number) {
  const V = await varRecord(), T = V.dates.length, D = new Dots(n), X = (i: number) => (i / (T - 1) - 0.5) * RECORD.w, Y = (v: number) => v * RECORD.h + RECORD.y;
  const seg: Seg[] = [], red: Seg[] = [];
  for (const [li, L] of (['95', '99'] as const).entries()) METHODS.forEach((m, k) => {
    const v = V.levels[L].var[m], b = V.levels[L].breach[m], z = (k / 8 - 0.5) * RECORD.d + li * 0.05;
    for (let i = 1; i < T; i++) seg.push([[X(i - 1), Y(v[i - 1]), z], [X(i), Y(v[i]), z], 0.04 + 0.2 * Math.min(1, -v[i] / 600)]);
    for (let i = 0; i < T; i++) if (b[i] === '1') red.push([[X(i), Y(v[i]), z], [X(i), Y(Math.min(V.r[i], v[i] - 25)), z], 1]);
  });
  along(D, seg, Math.floor(n * 0.84), 0.006); along(D, red, n - D.k, 0.004);
  return D.fill();
}
/** Every forecast back on its own date, in one line. The broken ones stack above it, so a tall column is a bad day. */
async function line(n: number) {
  const V = await varRecord(), T = V.dates.length, D = new Dots(n), W = 5.6, per = Math.floor(n * 0.62 / T), pile = new Uint8Array(T);
  for (const L of ['95', '99'] as const) for (const m of METHODS) for (let i = 0; i < T; i++) if (V.levels[L].breach[m][i] === '1') pile[i]++;
  for (let i = 0; i < T; i++) for (let k = 0; k < per; k++) D.put(((i + Math.random()) / T - 0.5) * W, (Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.012, 0);
  const total = pile.reduce((a, b) => a + b, 0), q = Math.floor((n - D.k) / total);
  pile.forEach((c, i) => { for (let j = 0; j < c; j++) for (let k = 0; k < q; k++) { const a = Math.random() * TAU, r = 0.011 * Math.sqrt(Math.random()); D.put(((i + 0.5) / T - 0.5) * W + Math.cos(a) * r, 0.05 + j * 0.042 + Math.sin(a) * r, Math.sin(a * 3) * r, 1); } });
  return D.fill();
}
async function book(n: number) { const D = new Dots(n); boxes(D, bookBoxes(await apexRecord()).map((b) => [b.x, b.y, b.z, b.w, b.h, b.d, b.s < 0 ? 0.05 : 0.95] as const), n, 0.035); return D.fill(); }
async function roots(n: number) {
  const g = creditTree(await creditGraph()), D = new Dots(n);
  along(D, g.type.map(([a, b]) => [a, b, 0.1] as const), Math.floor(n * 0.24), 0.006);
  along(D, g.threads.map(([a, b, tone]) => [a, b, tone] as const), n - D.k, 0.008);
  return D.fill();
}

// ── drawn forms ──
const seaY = (x: number, z: number) => 0.05 * Math.sin(x * 2.1 + z * 0.8) + 0.04 * Math.sin(z * 3.4 - x * 1.1) + 0.018 * Math.sin(x * 6.2 + z * 4.7);
/** Drawn: a generic ship on a sea. No real vessel, no real sensor data. */
function ship(n: number) {
  const D = new Dots(n), Y = -0.62, L = 1.55;
  const m = Math.floor(n * 0.6);
  for (let i = 0; i < m; i++) {
    const x = (halton(i, 2) - 0.5) * 5.4, z = (halton(i, 3) - 0.5) * 3.6;
    if (Math.abs(z) < shipBeam(x / L) * 0.8 && Math.abs(x) < L) { D.put(x, Y + 0.02, (z < 0 ? -1 : 1) * shipBeam(x / L), 0.3); continue; }
    const wake = Math.exp(-Math.pow((Math.abs(z) - (0.22 + (L - x) * 0.24)) * 7, 2)) * (x < L ? 1 : 0) * Math.exp(-Math.max(0, -x - 1) * 0.4);
    D.put(x, Y + seaY(x, z) + 0.09 * wake, z, 0.05 + 0.3 * wake);
  }
  const h = Math.floor(n * 0.2);
  for (let i = 0; i < h; i++) { const u = halton(i, 2) * 2 - 1, v = halton(i, 3), s = i % 2 ? 1 : -1, flare = 0.72 + 0.28 * v; D.put(u * L * (0.94 + 0.06 * v), Y + v * (0.2 + 0.1 * Math.max(0, u)), s * shipBeam(u) * flare, 0.14); }
  const bx = (x: number, y: number, z: number, w: number, hh: number, d: number) => [x, Y + y, z, w, hh, d, 0.2] as const;
  boxes(D, [bx(0, 0.2, 0, 2.5, 0.01, 0.36), bx(0.18, 0.21, 0, 0.72, 0.18, 0.3), bx(0.3, 0.39, 0, 0.36, 0.15, 0.24), bx(-0.42, 0.21, 0, 0.36, 0.2, 0.24), bx(-0.9, 0.21, 0, 0.34, 0.1, 0.26), bx(0.86, 0.21, 0, 0.2, 0.08, 0.14)], Math.floor(n * 0.12));
  const S: Seg[] = [[[0.3, Y + 0.54, 0], [0.3, Y + 1.1, 0], 0.3, 2], [[0.1, Y + 0.8, 0], [0.5, Y + 0.8, 0], 0.3], [[0.94, Y + 0.27, 0], [1.2, Y + 0.31, 0], 0.3]];
  // three rings out from the mast: a sweep of readings, the furthest one flagged
  for (let k = 1; k <= 3; k++) for (let i = 0; i < 96; i++) { const a = (i / 96) * TAU, b = ((i + 1) / 96) * TAU, r = 0.5 * k; S.push([[0.3 + Math.cos(a) * r, Y + 1.1 + 0.04 * k, Math.sin(a) * r], [0.3 + Math.cos(b) * r, Y + 1.1 + 0.04 * k, Math.sin(b) * r], k === 3 && i > 66 && i < 80 ? 1 : 0.1, k === 3 && i > 66 && i < 80 ? 5 : 0.6]); }
  along(D, S, n - D.k, 0.008);
  return D.fill();
}
function capital(n: number) {
  const D = new Dots(n), list = stacks(0).flatMap((s) => { let y = -0.95; return s.parts.map((h, i) => { const b = [s.x, y, s.z, 0.27, h - 0.015, 0.27, [0.05, 0.45, 0.95][i]] as const; y += h; return b; }); });
  boxes(D, list, Math.floor(n * 0.8));
  const S: Seg[] = []; for (let i = -9; i <= 9; i++) { S.push([[i * 0.28, -0.95, -1.4], [i * 0.28, -0.95, 1.4], 0]); if (Math.abs(i) < 6) S.push([[-2.52, -0.95, i * 0.28], [2.52, -0.95, i * 0.28], 0]); }
  along(D, S, n - D.k); return D.fill();
}
/** Drawn: two ledgers and the transfers between them. Every debit on one side has its credit on the other. */
function rails(n: number) {
  const D = new Dots(n), S: Seg[] = [], N = 24;
  for (let k = 0; k < N; k++) {
    const x = (k / (N - 1) - 0.5) * 4.4, lift = 0.5 + 0.34 * Math.sin(k * 1.7) + 0.1 * Math.cos(k * 3.1);
    for (let i = 0; i < 40; i++) { const p = (u: number): P3 => [x + 0.22 * Math.sin(u * Math.PI) * Math.sin(k), -0.72 + lift * 1.5 * Math.sin(u * Math.PI), (u - 0.5) * 2.5]; S.push([p(i / 40), p((i + 1) / 40), i / 40, 1]); }
  }
  const L = Array.from({ length: N }, (_, k) => [-1, 1].map((s) => [(k / (N - 1) - 0.5) * 4.4, -0.95, s * 1.38, 0.13, 0.24, 0.24, s < 0 ? 0.03 : 0.97] as const)).flat();
  boxes(D, L, Math.floor(n * 0.42)); along(D, S, n - D.k, 0.012); return D.fill();
}
/** Coastlines, turned so Frankfurt faces the camera; a red spire at each of the eleven places. */
function earth(n: number) {
  const D = new Dots(n), R = 1.5, rad = Math.PI / 180, l0 = 28 * rad, t0 = -26 * rad, GA = Math.PI * (3 - Math.sqrt(5));
  const at = (lat: number, lon: number, r: number): P3 => { const a = lat * rad, b = lon * rad - l0, x = Math.cos(a) * Math.sin(b), y = Math.sin(a), z = Math.cos(a) * Math.cos(b); return [x * r, (y * Math.cos(t0) + z * Math.sin(t0)) * r, (z * Math.cos(t0) - y * Math.sin(t0)) * r]; };
  const spire: Seg[] = PLACES.map((p) => [at(p.lat, p.lon, R), at(p.lat, p.lon, R * 1.16), 1] as const);
  along(D, spire, Math.floor(n * 0.02), 0.012);
  const M = Math.ceil(n * 3.3); for (let i = 0; i < M && D.k < n * 0.94; i++) { const y = 1 - ((i + 0.5) / M) * 2, lat = Math.asin(y) / rad, lon = (((i * GA) / rad) % 360) - 180; if (isLand(lat, lon)) D.put(...at(lat, lon, R), 0); }
  while (D.k < n) { const a = Math.random() * TAU; D.put(Math.cos(a) * R * 1.004, Math.sin(a) * R * 1.004, 0, 0); }
  return D.a;
}
/** Drawn: rings of sound. The stage moves them with the music. */
function waves(n: number) {
  const D = new Dots(n);
  for (let i = 0; i < n; i++) { const k = i % 46, r = 0.16 + Math.pow(k / 45, 0.9) * 2.1, a = (Math.floor(i / 46) + halton(k, 2)) * 2.39996; D.put(r * Math.cos(a), 0, r * Math.sin(a), Math.max(0, r - 0.9) / 1.4); }
  return D.a;
}
/** Drawn: a tied belt. A trefoil knot swept with a flat ribbon, and two loose ends. */
function belt(n: number) {
  const D = new Dots(n), P = (t: number): P3 => [(Math.sin(t) + 2 * Math.sin(2 * t)) * 0.46, (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.46, -Math.sin(3 * t) * 0.42];
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * TAU, v = halton(i, 2) * 2 - 1, p = P(t), q = P(t + 0.01), tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2], l = Math.hypot(tx, ty, tz);
    // ribbon across the direction of travel, twisting once per lobe; seven stitch rows give it weave
    const a = t * 1.5, nx = -ty / l, ny = tx / l, c = Math.cos(a), s = Math.sin(a), row = (Math.round(v * 7) / 7) * 0.7 + v * 0.3, w = 0.21 * row;
    const tip = t > 5.72 && t < 6.05 ? 1 : 0;
    D.put(p[0] + nx * w * c, p[1] + ny * w * c, p[2] + w * s + (Math.random() - 0.5) * 0.02, tip);
  }
  return D.a;
}
/** Drawn: a lens. Seven blades around an opening, and the barrel behind them. */
function iris(n: number) {
  const D = new Dots(n), B = 7, m = Math.floor(n * 0.68), R = 1.42;
  for (let i = 0; i < m; i++) {
    const b = i % B, u = Math.sqrt(halton(i, 2)), v = halton(i, 3), a0 = (b / B) * TAU, r = 0.46 + (R - 0.46) * u, tw = a0 + (1 - u) * 0.95 + v * (TAU / B), edge = v < 0.05 ? 1 : 0;
    D.put(r * Math.cos(tw), r * Math.sin(tw), 0.1 * (v - 0.5) + 0.26 * (1 - u) * 0.4, edge * 0.9 + 0.12 * v);
  }
  const S: Seg[] = []; for (const [r, z, w] of [[1.5, 0.06, 2], [1.56, 0.12, 2], [1.62, -0.16, 1.4], [1.62, -0.42, 1.2], [1.55, -0.7, 1], [0.44, 0.1, 3]]) for (let i = 0; i < 160; i++) { const a = (i / 160) * TAU, b = ((i + 1) / 160) * TAU; S.push([[r * Math.cos(a), r * Math.sin(a), z], [r * Math.cos(b), r * Math.sin(b), z], r < 0.5 ? 1 : 0.1, w]); }
  for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU; S.push([[1.62 * Math.cos(a), 1.62 * Math.sin(a), -0.16], [1.62 * Math.cos(a), 1.62 * Math.sin(a), -0.42], 0.05, 1]); }
  along(D, S, n - D.k, 0.012); return D.fill();
}
/** Thirty people around a table, every one connected to the one asking the question. */
function table(n: number) {
  const D = new Dots(n), S: Seg[] = [], N = 30, seat = (i: number): P3 => { const a = (i / N) * TAU + 0.1; return [Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75]; }, per = Math.floor((n * 0.56) / (N + 1));
  for (let k = 0; k <= N; k++) { const c: P3 = k < N ? seat(k) : [0, 0.1, 0], r = k < N ? 0.115 : 0.3; for (let i = 0; i < per; i++) { const y = 1 - ((i + 0.5) / per) * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y); D.put(c[0] + r * s * Math.cos(a), c[1] + r * y, c[2] + r * s * Math.sin(a), k < N ? (k % 5 === 0 ? 0.8 : 0.1) : 1); } }
  for (let k = 0; k < N; k++) { const a = seat(k); for (let i = 0; i < 24; i++) { const p = (u: number): P3 => [a[0] * u, 0.1 + 0.42 * Math.sin(u * Math.PI), a[2] * u]; S.push([p(i / 24), p((i + 1) / 24), 0.2]); } const b = seat((k + 7) % N); S.push([a, b, 0, 0.5]); }
  along(D, S, n - D.k, 0.006); return D.fill();
}
/** Drawn: an open book, its lines of text, and pages lifting out of it. */
function pages(n: number) {
  const D = new Dots(n), leaf = (u: number, v: number, lift: number): P3 => { const x = u * 1.55; return [x * Math.cos(lift * 0.9), 0.24 * Math.sin(Math.abs(u) * 2.6) * (1 - lift) + Math.abs(x) * Math.sin(lift * 1.15) - 0.42, (v - 0.5) * 2.1]; };
  const m = Math.floor(n * 0.74);
  for (let i = 0; i < m; i++) { const s = i % 2 ? 1 : -1, row = Math.floor(halton(i, 2) * 26), word = halton(i, 3), gap = Math.sin(word * 47 + row * 13) > 0.72; const u = s * (0.1 + 0.82 * word), v = 0.07 + (row / 26) * 0.88; D.put(...leaf(u, gap ? halton(i, 5) : v, 0), !gap && row === 9 && s > 0 && word < 0.7 ? 1 : 0.05); }
  for (let i = D.k; i < n; i++) { const p = i % 5, l = 0.22 + p * 0.25, u = halton(i, 2), v = halton(i, 3), rim = i % 3 === 0; D.put(...leaf(rim ? (i % 2 ? 1 : u) : u, rim && i % 2 ? v : rim ? (i % 4 ? 0 : 1) : v, l), 0.12 + p * 0.1); }
  return D.a;
}
/** Drawn: a window, its grid, and a cursor. */
function frame(n: number) {
  const D = new Dots(n), S: Seg[] = [], rect = (x: number, y: number, w: number, h: number, z: number, t: number, g = 1) => { const c: P3[] = [[x, y, z], [x + w, y, z], [x + w, y - h, z], [x, y - h, z]]; c.forEach((p, i) => S.push([p, c[(i + 1) % 4], t, g])); };
  for (let i = 0; i <= 12; i++) S.push([[-2 + i / 3, 1.25, -0.7], [-2 + i / 3, -1.25, -0.7], 0, 0.5]);
  for (let i = 0; i <= 8; i++) S.push([[-2, 1.25 - i * 0.3125, -0.7], [2, 1.25 - i * 0.3125, -0.7], 0, 0.5]);
  rect(-1.7, 1.05, 3.4, 2.1, 0, 0.1, 3); S.push([[-1.7, 0.82, 0], [1.7, 0.82, 0], 0.1, 2]); rect(-1.45, 0.6, 1.3, 1.35, 0.35, 0.15, 2.4); rect(0.1, 0.6, 1.35, 0.55, 0.35, 0.15, 2.4); rect(0.1, -0.1, 1.35, 0.65, 0.6, 0.4, 2.4);
  for (let i = 0; i < 5; i++) S.push([[-1.3, 0.35 - i * 0.2, 0.36], [-1.3 + 0.95 - (i % 3) * 0.2, 0.35 - i * 0.2, 0.36], 0.1, 2]);
  const cur: P3[] = [[0.7, -0.35, 1.05], [0.7, -0.95, 1.05], [0.85, -0.8, 1.05], [0.95, -1.04, 1.05], [1.04, -1, 1.05], [0.94, -0.77, 1.05], [1.14, -0.77, 1.05]]; cur.forEach((p, i) => S.push([p, cur[(i + 1) % cur.length], 1, 5]));
  along(D, S, n, 0.012); return D.fill();
}

const BUILD: Record<FormId, (n: number) => Float32Array | Promise<Float32Array>> = { network, portrait, record, book, ship, stacks: capital, rails, roots, earth, waves, belt, iris, table, pages, frame, line };

/** Rank dots into columns by x, then by y inside each column. Counting sorts, so 150,000 dots take a few ms. */
export function arrange(src: Float32Array, stride: number): Uint32Array {
  const n = src.length / stride, cols = Math.max(1, Math.round(Math.sqrt(n)));
  const pass = (key: Uint16Array, from: Uint32Array) => { const c = new Uint32Array(65537), out = new Uint32Array(n); for (let i = 0; i < n; i++) c[key[i] + 1]++; for (let i = 0; i < 65536; i++) c[i + 1] += c[i]; for (let i = 0; i < n; i++) out[c[key[from[i]]]++] = from[i]; return out; };
  const quant = (axis: number) => { let lo = Infinity, hi = -Infinity; for (let i = axis; i < src.length; i += stride) { if (src[i] < lo) lo = src[i]; if (src[i] > hi) hi = src[i]; } const k = 65535 / Math.max(1e-6, hi - lo), q = new Uint16Array(n); for (let i = 0; i < n; i++) q[i] = (src[i * stride + axis] - lo) * k; return q; };
  const id = new Uint32Array(n); for (let i = 0; i < n; i++) id[i] = i;
  const byX = pass(quant(0), id), col = new Uint16Array(n); byX.forEach((j, r) => { col[j] = Math.floor(r / cols); });
  return pass(col, pass(quant(1), id));
}

/** Build a form for a body whose particle i sits at canonical rank perm[i]. */
export async function buildForm(id: FormId, n: number, perm: Uint32Array): Promise<Float32Array> {
  const raw = await BUILD[id](n), order = arrange(raw, 4), out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const j = order[perm[i]] * 4; out[i * 4] = raw[j]; out[i * 4 + 1] = raw[j + 1]; out[i * 4 + 2] = raw[j + 2]; out[i * 4 + 3] = raw[j + 3]; }
  return out;
}
