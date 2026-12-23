/** Everything drawn: the field, the orrery, the trail, and the printed poster. Plain 2D canvas. */
import { DT, place, ringAt, type Chart } from './sim';

export const INK = { violet: '#2B1055', pale: '#F4EBFF', brass: '#FFCF5C', hot: '#FF5470', lilac: '#A58BFF', deep: '#1A0838' };
export const EVERY = 3;
const TAU = Math.PI * 2;
const PLANETS = ['#F4EBFF', '#FF5470', '#A58BFF', '#FF9E6B', '#8FE3D0', '#E9C8FF'];

/** Trail points are kept flat: x, y, speed. */
export type Trail = number[];

export interface View { s: number; cx: number; cy: number; ox: number; oy: number; turned: boolean }
export const toScreen = (v: View, x: number, y: number): [number, number] =>
  v.turned ? [v.cx + (y - v.oy) * v.s, v.cy - (x - v.ox) * v.s] : [v.cx + (x - v.ox) * v.s, v.cy + (y - v.oy) * v.s];
export const toWorld = (v: View, px: number, py: number): [number, number] => {
  const a = (px - v.cx) / v.s, b = (py - v.cy) / v.s;
  return v.turned ? [v.ox - b, v.oy + a] : [v.ox + a, v.oy + b];
};
export const apply = (g: CanvasRenderingContext2D, v: View, dpr: number) => {
  const k = v.s * dpr;
  if (v.turned) g.setTransform(0, -k, k, 0, (v.cx - v.oy * v.s) * dpr, (v.cy + v.ox * v.s) * dpr);
  else g.setTransform(k, 0, 0, k, (v.cx - v.ox * v.s) * dpr, (v.cy - v.oy * v.s) * dpr);
};

/** Fits everything a chart can show into the box; a tall box turns the chart so the push goes upwards. */
export function frame(c: Chart, w: number, h: number, top: number, bottom: number): View {
  let x0 = c.from[0], x1 = x0, y0 = c.from[1], y1 = y0;
  const add = (x: number, y: number, r: number) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  add(0, 0, c.R * 2);
  // moons and riding rings reach past their planet's circle
  c.bodies.forEach((b, i) => {
    if (b.of !== undefined) return;
    let reach = b.R;
    for (const m of c.bodies) if (m.of === i) reach = Math.max(reach, m.r + m.R);
    for (const g of c.rings) if (g.of === i) reach = Math.max(reach, Math.hypot(g.x, g.y) + g.r);
    add(0, 0, b.r + reach);
  });
  for (const g of c.rings) if (g.of === undefined) add(g.x, g.y, g.r);
  const turned = h - top - bottom > w * 1.05, W = turned ? y1 - y0 : x1 - x0, H = turned ? x1 - x0 : y1 - y0;
  const s = Math.min((w - 28) / (W + 30), (h - top - bottom) / (H + 30));
  return { s, cx: w / 2, cy: top + (h - top - bottom) / 2, ox: (x0 + x1) / 2, oy: (y0 + y1) / 2, turned };
}

// ---------- prints: flat discs with engraved hatching, lit from +x ----------
const cache = new Map<string, HTMLCanvasElement>();
function disc(colour: string, ink: string): HTMLCanvasElement {
  const key = colour + ink;
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.beginPath(); g.arc(128, 128, 127, 0, TAU); g.clip();
  g.fillStyle = colour; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = ink;
  // engraved lines that follow the sphere and thicken into the night side
  for (let i = 0; i < 15; i++) {
    const u = i / 15, rx = Math.abs(127 * Math.cos(u * Math.PI));
    if (u < 0.34) continue;
    g.lineWidth = 2 + (u - 0.34) * 18;
    g.beginPath(); g.ellipse(128, 128, rx, 127, 0, u < 0.5 ? -Math.PI / 2 : Math.PI / 2, u < 0.5 ? Math.PI / 2 : Math.PI * 1.5); g.stroke();
  }
  // halftone on the lit limb's edge of shade
  g.fillStyle = ink;
  for (let y = 6; y < 256; y += 22) for (let x = 6 + ((y - 6) / 22 % 2) * 11; x < 190; x += 22) {
    const k = Math.max(0, 1 - x / 190) * 3.6;
    if (k > 0.5) { g.beginPath(); g.arc(x, y, k, 0, TAU); g.fill(); }
  }
  cache.set(key, c);
  return c;
}

export function planet(g: CanvasRenderingContext2D, x: number, y: number, r: number, i: number, light: number, ink = INK.deep) {
  const col = PLANETS[i % PLANETS.length];
  g.save(); g.translate(x, y);
  // second plate printed a hair off register
  g.fillStyle = i % PLANETS.length === 1 ? INK.lilac : INK.hot; g.globalAlpha *= 0.8;
  g.beginPath(); g.arc(r * 0.13, r * 0.13, r, 0, TAU); g.fill(); g.globalAlpha /= 0.8;
  g.rotate(light);
  g.drawImage(disc(col, ink), -r, -r, r * 2, r * 2);
  g.restore();
}

function sun(g: CanvasRenderingContext2D, c: Chart, px: number, spin: number, ink: string, paper: string) {
  const R = c.R, home = c.mu < 500000;
  if (home) { planet(g, 0, 0, R, 4, -2.4 + spin * 0.2); }
  else {
    g.fillStyle = INK.brass; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    g.fillStyle = INK.hot;
    for (let i = 1; i < 5; i++) {
      const rr = (i / 5) * R, n = i * 9;
      for (let k = 0; k < n; k++) { const a = (k / n) * TAU + spin * (i % 2 ? 0.15 : -0.1); g.beginPath(); g.arc(Math.cos(a) * rr, Math.sin(a) * rr, R * 0.018 * i, 0, TAU); g.fill(); }
    }
    g.strokeStyle = paper === INK.pale ? ink : INK.brass; g.lineWidth = 1.2 * px;
    g.beginPath();
    for (let k = 0; k < 48; k++) { const a = (k / 48) * TAU + spin * 0.05, r1 = R + 5, r2 = R + (k % 2 ? 9 : 14); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); }
    g.stroke();
  }
}

// ---------- the fabric ----------
let mass = new Float64Array(3 * 8);
const pos = new Float64Array(64);
function warp(out: Float64Array, x: number, y: number, n: number) {
  let dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    const vx = mass[i * 3] - x, vy = mass[i * 3 + 1] - y, d = Math.sqrt(vx * vx + vy * vy) + 1e-4;
    const pull = Math.min(d * 0.8, (mass[i * 3 + 2] * 48) / (d + 48)) / d;
    dx += vx * pull; dy += vy * pull;
  }
  out[0] = x + dx; out[1] = y + dy;
}
const q = new Float64Array(2);

/** Fine lines that lean towards every mass, more for heavier ones. */
export function fabric(g: CanvasRenderingContext2D, c: Chart, t: number, v: View, w: number, h: number, colour: string, width = 0.8) {
  if (mass.length < (c.bodies.length + 1) * 3) mass = new Float64Array((c.bodies.length + 1) * 3);
  let n = 0;
  if (c.mu > 0) { mass[0] = 0; mass[1] = 0; mass[2] = Math.sqrt(c.mu) * 0.19; n = 1; }
  for (let i = 0; i < c.bodies.length; i++, n++) {
    place(c, i, t, pos, i * 2);
    mass[n * 3] = pos[i * 2]; mass[n * 3 + 1] = pos[i * 2 + 1]; mass[n * 3 + 2] = Math.sqrt(c.bodies[i].mu) * 0.3;
  }
  const a = toWorld(v, 0, 0), b = toWorld(v, w, h), gap = Math.max(24, 16 / v.s), step = gap / 3;
  const x0 = Math.floor(Math.min(a[0], b[0]) / gap - 1) * gap, x1 = Math.max(a[0], b[0]) + gap * 2;
  const y0 = Math.floor(Math.min(a[1], b[1]) / gap - 1) * gap, y1 = Math.max(a[1], b[1]) + gap * 2;
  g.strokeStyle = colour; g.lineWidth = width / v.s;
  g.beginPath();
  for (let x = x0; x <= x1; x += gap) for (let y = y0, first = true; y <= y1; y += step, first = false) { warp(q, x, y, n); if (first) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); }
  for (let y = y0; y <= y1; y += gap) for (let x = x0, first = true; x <= x1; x += step, first = false) { warp(q, x, y, n); if (first) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); }
  g.stroke();
}

// ---------- trail ----------
const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
const ramp = (lo: number[], mid: number[], hi: number[]) => Array.from({ length: 20 }, (_, i) => (i < 10 ? mix(lo, mid, i / 10) : mix(mid, hi, (i - 10) / 9)));
const NIGHT = ramp([150, 112, 255], [255, 84, 112], [255, 207, 92]);
const PRINT = ramp([43, 16, 85], [222, 36, 94], [214, 146, 8]);
/** Sun-frame speed as a place on the ramp: slow violet, then hot, then brass. */
export const heat = (speed: number, vmax: number) => Math.min(19, Math.max(0, Math.round(((speed - vmax * 0.4) / (vmax * 1.0)) * 19)));
export const speedColour = (speed: number, vmax: number) => NIGHT[heat(speed, vmax)];

export function trail(g: CanvasRenderingContext2D, p: Trail, vmax: number, width: number, print = false) {
  const n = p.length / 3;
  if (n < 2) return;
  const inks = print ? PRINT : NIGHT;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = width;
  let band = heat(p[2], vmax);
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 1; i < n; i++) {
    g.lineTo(p[i * 3], p[i * 3 + 1]);
    const b = heat(p[i * 3 + 2], vmax);
    if (b !== band || i === n - 1) { g.strokeStyle = inks[band]; g.stroke(); g.beginPath(); g.moveTo(p[i * 3], p[i * 3 + 1]); band = b; }
  }
}

export function probe(g: CanvasRenderingContext2D, x: number, y: number, a: number, px: number, stretch = 0) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(px * (1 + stretch), px / (1 + stretch * 0.5));
  g.fillStyle = INK.pale; g.strokeStyle = INK.deep; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(10, 0); g.quadraticCurveTo(4, -6, -5, -5); g.lineTo(-10, -9); g.lineTo(-8, 0); g.lineTo(-10, 9); g.lineTo(-5, 5); g.quadraticCurveTo(4, 6, 10, 0); g.fill(); g.stroke();
  g.fillStyle = INK.hot; g.beginPath(); g.arc(1, 0, 2.4, 0, TAU); g.fill();
  g.restore();
}

/** Orbits, arms, bodies and rings at time t. */
export function orrery(g: CanvasRenderingContext2D, c: Chart, t: number, v: View, spin: number, passed: number, selected = -1) {
  const px = 1 / v.s;
  for (let i = 0; i < c.bodies.length; i++) place(c, i, t, pos, i * 2);
  for (let i = 0; i < c.bodies.length; i++) {
    const b = c.bodies[i], cx = b.of === undefined ? 0 : pos[b.of * 2], cy = b.of === undefined ? 0 : pos[b.of * 2 + 1];
    g.strokeStyle = 'rgba(255,207,92,.55)'; g.lineWidth = 1 * px;
    g.beginPath(); g.arc(cx, cy, b.r, 0, TAU); g.stroke();
    // engraved graduations, marking which way it goes
    g.beginPath();
    const n = Math.round(b.r / 4), d = b.dir ?? 1;
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU, len = (k % 6 ? 2.5 : 6) * px; g.moveTo(cx + Math.cos(a) * b.r, cy + Math.sin(a) * b.r); g.lineTo(cx + Math.cos(a - d * 0.012) * (b.r + len), cy + Math.sin(a - d * 0.012) * (b.r + len)); }
    g.stroke();
    // the brass arm that carries it
    g.strokeStyle = 'rgba(255,207,92,.38)'; g.lineWidth = 2.4 * px;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(pos[i * 2], pos[i * 2 + 1]); g.stroke();
  }
  if (c.mu > 0) sun(g, c, px, spin, INK.deep, INK.violet);
  for (let i = 0; i < c.bodies.length; i++) {
    const b = c.bodies[i], x = pos[i * 2], y = pos[i * 2 + 1], r = Math.max(b.R, 7 * px);
    planet(g, x, y, r, i, c.mu > 500000 ? Math.atan2(-y, -x) : -2.4 + spin * 0.2);
    g.strokeStyle = INK.brass; g.lineWidth = 1.4 * px;
    g.beginPath(); g.arc(x, y, r + 3.5 * px, 0, TAU); g.stroke();
    if (i === selected) { g.strokeStyle = INK.pale; g.setLineDash([4 * px, 5 * px]); g.beginPath(); g.arc(x, y, r + 11 * px, 0, TAU); g.stroke(); g.setLineDash([]); }
  }
  for (let i = 0; i < c.rings.length; i++) {
    const ring = c.rings[i];
    ringAt(c, i, t, q);
    const done = i < passed, next = i === passed, beat = next ? 1 + Math.sin(spin * 3) * 0.05 : 1;
    g.strokeStyle = done ? INK.hot : next ? INK.brass : 'rgba(255,207,92,.5)';
    g.lineWidth = (next ? 3.5 : 2) * px;
    g.beginPath(); g.arc(q[0], q[1], ring.r * beat, 0, TAU); g.stroke();
    g.lineWidth = 1.2 * px;
    g.setLineDash([3 * px, 6 * px]); g.lineDashOffset = spin * 12 * px * (i % 2 ? -1 : 1);
    g.beginPath(); g.arc(q[0], q[1], ring.r * beat + 6 * px, 0, TAU); g.stroke();
    g.setLineDash([]); g.lineDashOffset = 0;
    if (c.rings.length > 1) pips(g, q[0], q[1], i + 1, px, g.strokeStyle as string);
  }
}

/** Ring order as dots, so it reads at any size and whichever way the chart is turned. */
function pips(g: CanvasRenderingContext2D, x: number, y: number, n: number, px: number, colour: string) {
  g.fillStyle = colour;
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU - Math.PI / 2, r = n > 1 ? 5 * px : 0; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.4 * px, 0, TAU); g.fill(); }
}

let grain: HTMLCanvasElement | null = null;
export function paperGrain(): HTMLCanvasElement {
  if (grain) return grain;
  grain = document.createElement('canvas'); grain.width = grain.height = 256;
  const g = grain.getContext('2d')!;
  let s = 9;
  for (let i = 0; i < 5200; i++) {
    s = (s * 16807) % 2147483647; const x = s % 256; s = (s * 16807) % 2147483647; const y = s % 256;
    g.fillStyle = i % 2 ? 'rgba(244,235,255,.09)' : 'rgba(10,0,30,.16)'; g.fillRect(x, y, 1.5, 1.5);
  }
  return grain;
}

export interface Print { chart: Chart; trail: Trail; steps: number; number: string; fuel: number; days: number; top: number; display: string; text: string }

/** The whole flight as one line, with the planets exposed several times over where they were. 3000 by 3750. */
export function poster(p: Print): HTMLCanvasElement {
  const W = 3000, H = 3750, el = document.createElement('canvas');
  el.width = W; el.height = H;
  const g = el.getContext('2d')!, c = p.chart, T = p.steps * DT;
  g.fillStyle = INK.pale; g.fillRect(0, 0, W, H);

  // the picture: fit the flight and everything that moved during it
  let x0 = c.from[0], x1 = x0, y0 = c.from[1], y1 = y0;
  const add = (x: number, y: number, r: number) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  for (let i = 0; i < p.trail.length; i += 3) add(p.trail[i], p.trail[i + 1], 10);
  add(0, 0, c.R);
  const shots = Math.max(5, Math.min(14, Math.round(T / 4)));
  for (let k = 0; k <= shots; k++) for (let i = 0; i < c.bodies.length; i++) { place(c, i, (T * k) / shots, pos, i * 2); add(pos[i * 2], pos[i * 2 + 1], c.bodies[i].R); }
  const box = { x: 180, y: 180, w: W - 360, h: 2700 };
  const s = Math.min(box.w / (x1 - x0 + 60), box.h / (y1 - y0 + 60));
  const v: View = { s, cx: box.x + box.w / 2, cy: box.y + box.h / 2, ox: (x0 + x1) / 2, oy: (y0 + y1) / 2, turned: false };
  const px = 3 / s;

  g.save();
  g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.fillStyle = '#EADCFB'; g.fill(); g.clip();
  apply(g, v, 1);
  fabric(g, c, T, v, W, H, 'rgba(43,16,85,.24)', 3);
  g.strokeStyle = 'rgba(43,16,85,.5)'; g.lineWidth = px * 0.8;
  for (const b of c.bodies) if (b.of === undefined) { g.beginPath(); g.arc(0, 0, b.r, 0, TAU); g.stroke(); }
  // each exposure: the arm, the planet, and a dot where the probe was at that moment
  const points = p.trail.length / 3;
  for (let k = 0; k <= shots; k++) {
    const u = k / shots, ink = 0.16 + 0.84 * u * u;
    for (let i = 0; i < c.bodies.length; i++) {
      const b = c.bodies[i];
      place(c, i, T * u, pos, i * 2);
      const x = pos[i * 2], y = pos[i * 2 + 1], big = Math.max(b.R * 1.35, 9 * px);
      g.globalAlpha = ink * 0.55; g.strokeStyle = INK.violet; g.lineWidth = px * 0.8;
      g.beginPath(); g.moveTo(b.of === undefined ? 0 : pos[b.of * 2], b.of === undefined ? 0 : pos[b.of * 2 + 1]); g.lineTo(x, y); g.stroke();
      g.globalAlpha = ink;
      planet(g, x, y, big, i, c.mu > 500000 ? Math.atan2(-y, -x) : -2.4, INK.violet);
      g.lineWidth = px * 0.7; g.beginPath(); g.arc(x, y, big, 0, TAU); g.stroke();
    }
    const at = Math.round((points - 1) * u) * 3;
    g.globalAlpha = 1; g.fillStyle = INK.pale; g.strokeStyle = INK.violet; g.lineWidth = px * 0.9;
    if (k > 0 && k < shots) { g.save(); g.globalAlpha = 0.9; g.beginPath(); g.arc(p.trail[at], p.trail[at + 1], px * 5, 0, TAU); g.stroke(); g.restore(); }
  }
  if (c.mu > 0) sun(g, c, px, 0, INK.violet, INK.pale);
  for (let i = 0; i < c.rings.length; i++) {
    const ring = c.rings[i];
    ringAt(c, i, T, q);
    g.strokeStyle = INK.violet; g.lineWidth = px * 1.6;
    g.beginPath(); g.arc(q[0], q[1], ring.r, 0, TAU); g.stroke();
    g.lineWidth = px * 0.7; g.beginPath(); g.arc(q[0], q[1], ring.r + 4 * px, 0, TAU); g.stroke();
  }
  trail(g, p.trail, c.vmax, px * 5, true);
  g.fillStyle = INK.violet; g.beginPath(); g.arc(c.from[0], c.from[1], px * 6, 0, TAU); g.fill();
  const n = p.trail.length;
  probe(g, p.trail[n - 3], p.trail[n - 2], Math.atan2(p.trail[n - 2] - p.trail[n - 5], p.trail[n - 3] - p.trail[n - 6]), px * 2.6);
  g.restore();

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.strokeStyle = INK.violet; g.lineWidth = 6; g.strokeRect(box.x, box.y, box.w, box.h);
  g.fillStyle = INK.violet; g.textBaseline = 'alphabetic';
  let size = 190;
  do { g.font = `700 ${size}px ${p.display}`; size -= 6; } while (g.measureText(c.name).width > box.w);
  g.fillText(c.name, box.x, 3130);
  g.fillStyle = INK.hot; g.fillRect(box.x, 3195, box.w, 14);
  g.fillStyle = INK.violet; g.font = `500 74px ${p.text}`;
  g.fillText(`${p.number}. ${p.days.toFixed(1)} days, ${p.fuel}% fuel, top speed ${Math.round(p.top)}.`, box.x, 3340);
  g.font = `400 62px ${p.text}`;
  g.fillText('Slow is violet, fast is brass. Two dimensions; the planets do not pull on each other.', box.x, 3450);
  g.font = `700 54px ${p.display}`; g.fillText('Slingshot', box.x, 3600);
  g.fillStyle = g.createPattern(paperGrain(), 'repeat')!;
  g.save(); g.scale(3, 3); g.fillRect(0, 0, W / 3, H / 3); g.restore();
  return el;
}
