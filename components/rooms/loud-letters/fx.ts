/**
 * The ten behaviours. Each turns placed letters into flat drawing instructions, so the screen, the PNG, the video
 * and the SVG are all the same picture. `m` is how far the behaviour has taken hold: at 0 every one of them is
 * plain type, which is how one turns into the next without a cut. All are periodic in `u` with period 1.
 */
import { clip, hash, shards, type Poly } from './geo';

export interface Glyph {
  /** outlines in em units, origin on the baseline at the letter's left */
  loops: Poly[];
  adv: number;
  box: [number, number, number, number];
  inside(x: number, y: number): boolean;
  /** scattered interior points, x y pairs */
  fill: Float32Array;
  seed: number;
  cache: { shards?: ReturnType<typeof shards> };
}
export interface Letter {
  g: Glyph; ch: string; i: number; line: number;
  /** baseline-left in poster pixels, pixels per em, vertical squash */
  x: number; y: number; s: number; sy: number;
  /** set by the gravity simulation: rotation about (ox, oy) */
  turn?: { a: number; ox: number; oy: number; dx: number; dy: number };
  axes: string;
}
export interface Pointer { x: number; y: number; vx: number; vy: number }
export interface Grab { x: number; y: number; dx: number; dy: number }
export interface Scene {
  W: number; H: number; u: number; amt: number; m: number; ptr: Pointer | null; letters: Letter[];
  grabs: Grab[]; mini?: boolean;
}
/** c: 0 ink, 1 accent, 2 paper. `line` > 0 strokes instead of filling. */
export type Draw =
  | { k: 'poly'; p: Poly[]; c: number; a: number; line?: number; seam?: boolean }
  | { k: 'dots'; d: Float32Array; c: number; a: number }
  | { k: 'segs'; d: Float32Array; w: number; c: number; a: number };

const TAU = Math.PI * 2;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
const back = (t: number) => { const x = clamp(t) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };

/** A letter's outlines moved into the poster, each point optionally warped. */
export function place(l: Letter, warp?: (x: number, y: number, out: number[]) => void, loops: Poly[] = l.g.loops): Poly[] {
  const o = [0, 0], t = l.turn, cos = t ? Math.cos(t.a) : 1, sin = t ? Math.sin(t.a) : 0;
  return loops.map((p) => {
    const q = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 2) {
      let x = l.x + p[i] * l.s, y = l.y + p[i + 1] * l.s * l.sy;
      if (t) { const dx = x - t.ox, dy = y - t.oy; x = t.ox + dx * cos - dy * sin + t.dx; y = t.oy + dx * sin + dy * cos + t.dy; }
      if (warp) { o[0] = x; o[1] = y; warp(x, y, o); x = o[0]; y = o[1]; }
      q[i] = x; q[i + 1] = y;
    }
    return q;
  });
}
const solid = (letters: Letter[], a = 1, c = 0): Draw[] => (a > 0.004 ? letters.map((l) => ({ k: 'poly' as const, p: place(l), c, a })) : []);
const bounds = (letters: Letter[]) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const l of letters) { x0 = Math.min(x0, l.x); x1 = Math.max(x1, l.x + l.g.adv * l.s); y0 = Math.min(y0, l.y - l.s * 0.75); y1 = Math.max(y1, l.y + l.s * 0.05); }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
};

/** Where on its two axes each letter sits, 0..1. Read before layout, because width changes the spacing. */
export function breathe(i: number, u: number, amt: number, near: number): [number, number] {
  const a = Math.sin(TAU * (u - i * 0.11)), b = Math.cos(TAU * (u - i * 0.11) - 0.9);
  return [clamp(0.56 + a * 0.6 * amt + near * 0.6, 0.2), clamp(0.5 + b * 0.75 * amt - near * 0.25)];
}

function breath({ letters, u, amt, m }: Scene): Draw[] {
  return letters.map((l) => {
    const k = 1 + Math.sin(TAU * (u - l.i * 0.11) + 0.8) * 0.09 * amt * m;
    return { k: 'poly', p: place({ ...l, sy: l.sy * k }), c: 0, a: 1 };
  });
}

function slices({ letters, u, amt, m, ptr, mini }: Scene): Draw[] {
  const out: Draw[] = [];
  const lines = new Map<number, Letter[]>();
  for (const l of letters) (lines.get(l.line) ?? lines.set(l.line, []).get(l.line)!).push(l);
  const N = mini ? 4 : 7 + Math.round(amt * 14);
  for (const [line, ls] of lines) {
    const s = ls[0].s, top = ls[0].y - s * 1.02, h = (s * 1.32) / N;
    const shift = [new Float32Array(N), new Float32Array(N)];
    for (let j = 0; j < N; j++) {
      // a flap holds, then snaps: a sine pushed hard towards its ends
      const w = Math.sin(TAU * (u + j * 0.071 + line * 0.23)), snap = Math.tanh(w * 3.2);
      let dx = snap * amt * amt * s * 0.13 * (j % 2 ? 1 : -1) * (0.45 + hash(j + line * 31));
      const y = top + (j + 0.5) * h;
      if (ptr) { const near = Math.exp(-(((ptr.y - y) / (h * 2.2)) ** 2)); dx += near * (ptr.x - (ls[0].x + (ls[ls.length - 1].x - ls[0].x) / 2)) * 0.45; }
      shift[0][j] = dx * m;
      shift[1][j] = 1 - 0.3 * m * (1 - Math.abs(snap)) * amt;
    }
    for (const l of ls) {
      const loops = place(l);
      for (let j = 0; j < N; j++) {
        const y0 = top + j * h, y1 = y0 + h, mid = y0 + h / 2, dx = shift[0][j], sq = shift[1][j];
        const p: Poly[] = [];
        for (const loop of loops) {
          const q = clip(clip(loop, 0, -1, -y0), 0, 1, y1);
          if (q.length < 6) continue;
          for (let i = 0; i < q.length; i += 2) { q[i] += dx; q[i + 1] = mid + (q[i + 1] - mid) * sq; }
          p.push(Float32Array.from(q));
        }
        if (p.length) out.push({ k: 'poly', p, c: Math.abs(dx) > s * 0.13 ? 1 : 0, a: 1, seam: true });
      }
    }
  }
  return out;
}

function gravity({ letters }: Scene): Draw[] {
  return letters.map((l) => ({ k: 'poly', p: place(l), c: 0, a: 1 }));
}

function rubber({ letters, u, amt, m, ptr, grabs }: Scene): Draw[] {
  const out: Draw[] = [];
  const s = letters[0]?.s ?? 100, R = s * (0.28 + amt * 0.55);
  const warp = (x: number, y: number, o: number[]) => {
    // jelly: two slow waves through the line, big enough to read in a still
    let dx = Math.sin(TAU * u + y / (s * 0.17)) * s * 0.085 * amt, dy = Math.sin(TAU * u + x / (s * 0.27)) * s * 0.15 * amt;
    for (const g of grabs) { const f = Math.exp(-((x - g.x) ** 2 + (y - g.y) ** 2) / (R * R)); dx += g.dx * f; dy += g.dy * f; }
    if (ptr && !grabs.length) {
      const px = x - ptr.x, py = y - ptr.y, f = Math.exp(-(px * px + py * py) / (R * R * 0.6)) * 0.55;
      dx += px * f; dy += py * f;
    }
    o[0] = x + dx * m; o[1] = y + dy * m;
  };
  const stretched = grabs.some((g) => Math.hypot(g.dx, g.dy) > s * 0.08);
  if (stretched) for (const l of letters) out.push({ k: 'poly', p: place(l), c: 1, a: 0.9 * m, line: Math.max(1, s * 0.004) });
  for (const l of letters) out.push({ k: 'poly', p: place(l, warp), c: 0, a: 1 });
  return out;
}

function echo({ letters, u, amt, m, ptr, W, H, mini }: Scene): Draw[] {
  if (!letters.length) return [];
  const b = bounds(letters), s = letters[0].s, K = mini ? 4 : 5 + Math.round(amt * 15), out: Draw[] = [];
  const reach = s * (0.18 + amt * 0.55);
  for (let j = K; j >= 1; j--) {
    const d = (j / K) * m, v = TAU * (u - j * 0.028);
    let dx = Math.cos(v) * reach, dy = Math.sin(v * 2) * reach * 0.55 + reach * 0.35;
    if (ptr) { dx = clamp((ptr.x - b.cx) / (W * 0.5), -1, 1) * reach * 1.3 + Math.cos(v) * reach * 0.18; dy = clamp((ptr.y - b.cy) / (H * 0.5), -1, 1) * reach * 1.3 + Math.sin(v) * reach * 0.18; }
    const k = 1 - d * 0.16;
    const warp = (x: number, y: number, o: number[]) => { o[0] = b.cx + (x - b.cx) * k + dx * d; o[1] = b.cy + (y - b.cy) * k + dy * d; };
    const p = letters.flatMap((l) => place(l, warp));
    out.push({ k: 'poly', p, c: 2, a: m }, { k: 'poly', p, c: j % 3 === 1 ? 0 : 1, a: m * (1 - (j / K) * 0.55), line: Math.max(1, s * 0.007) });
  }
  out.push(...solid(letters));
  return out;
}

function orbit({ letters, u, amt, m, ptr, W, H, mini }: Scene): Draw[] {
  if (!letters.length) return [];
  const b = bounds(letters), R = mini ? b.w * 0.5 : Math.min(W * 0.4, H * 0.72), F = R * 3.2;
  const tilt = ptr ? (ptr.y - H / 2) / H : 0.22;
  const spin = ptr ? (ptr.x - W / 2) / W : 0;
  const lines = new Map<number, Letter[]>();
  for (const l of letters) (lines.get(l.line) ?? lines.set(l.line, []).get(l.line)!).push(l);
  const items: { z: number; d: Draw }[] = [];
  for (const [line, ls] of lines) {
    const lb = bounds(ls), gap = ls[0].s * 0.35;
    // one full turn holds n copies of the line, so a whole turn per loop lands where it started
    const n = Math.max(1, Math.round((TAU * R) / (lb.w + gap)));
    const arc = TAU / n, dir = line % 2 ? -1 : 1;
    const dy = lb.cy - b.cy;
    const belt = 1 - amt * (1 - Math.sqrt(Math.max(0.12, 1 - (dy / Math.max(b.h * 0.75, 1)) ** 2)));
    for (let c = 0; c < n; c++) for (const l of ls) {
      const phase = c * arc + dir * u * arc + spin * 2.4;
      const mid = (l.x + (l.g.adv * l.s) / 2 - lb.cx) / (R * Math.max(1, (lb.w + gap) / (TAU * R) * n)) + phase;
      const z = Math.cos(mid), front = z >= 0;
      if (c > 0 && m < 0.01) continue;
      const warp = (x: number, y: number, o: number[]) => {
        const th = (x - lb.cx) / R + phase, r = R * belt, cz = Math.cos(th), persp = F / (F - r * cz);
        const px = b.cx + Math.sin(th) * r * persp;
        const py = b.cy + (y - b.cy) * persp * 0.92 + cz * r * tilt * 0.45;
        o[0] = x + (px - x) * m; o[1] = y + (py - y) * m;
      };
      const a = (c ? clamp(m) : 1) * (front ? 1 : 1 - 0.72 * clamp(m));
      items.push({ z, d: { k: 'poly', p: place(l, warp), c: front || m < 0.5 ? 0 : 1, a } });
    }
  }
  return items.sort((p, q) => p.z - q.z).map((i) => i.d);
}

function tide({ letters, u, amt, m, ptr, W, H, mini }: Scene): Draw[] {
  if (!letters.length) return [];
  const rows = mini ? 3 : 9 + Math.round((1 - amt) * 4);
  const rowH = H / (rows - (mini ? 0 : 0.6)), mid = (rows - 1) >> 1;
  const s = rowH * 1.08, gap = s * 0.22;
  // where each letter falls in one long run of the text, keeping its spaces and line ends
  let w = 0;
  const at = letters.map((l, i) => {
    const p = letters[i - 1];
    if (p && (p.line !== l.line || l.x - (p.x + p.g.adv * p.s) > p.s * 0.08)) w += s * 0.24;
    const x = w;
    w += l.g.adv * s;
    return x;
  });
  w += gap * 2;
  const amp = rowH * (0.25 + amt * 0.85);
  const out: Draw[] = [];
  for (let r = 0; r < rows; r++) {
    const hero = r === mid;
    const base = (r + 0.82) * rowH - (mini ? rowH * 0.1 : rowH * 0.3);
    const slide = (r % 2 ? 1 : -1) * u * w + r * w * 0.29;
    const start = (((slide % w) + w) % w) - w;
    for (let c = 0, x0 = start; x0 < W; c++, x0 += w) {
      for (const [li, l] of letters.entries()) {
        const to: Letter = { ...l, x: x0 + at[li], y: base, s, turn: undefined };
        if (to.x > W || to.x + l.g.adv * s < 0) continue;
        const primary = hero && c === 1;
        if (!primary && m < 0.01) continue;
        const warp = (px: number, py: number, o: number[]) => {
          const ph = TAU * (px / Math.max(W, 1) * 1.25 - u + r * 0.085);
          let ty = base + (py - base) * (1 + Math.sin(ph + 1.6) * 0.62 * amt) + Math.sin(ph) * amp * 0.55;
          if (ptr) { const d2 = ((px - ptr.x) ** 2 + (py - ptr.y) ** 2 * 2) / (W * W * 0.012); const f = Math.exp(-d2); ty += (ty - ptr.y) * f * 1.1 - f * rowH * 0.7; }
          o[0] = px + Math.cos(ph) * amp * 0.22; o[1] = ty;
        };
        const tp = place(to, warp);
        if (primary && m < 0.999) {
          // the hero row starts as the flat word and grows into the sea
          const from = place(l);
          out.push({ k: 'poly', p: tp.map((q, i) => q.map((v, j) => from[i][j] + (v - from[i][j]) * m)), c: 0, a: 1 });
        } else out.push({ k: 'poly', p: tp, c: hero ? 1 : 0, a: primary ? 1 : clamp(m) });
      }
    }
  }
  return out;
}

/** 0 whole, 1 fully apart: bursts early in the loop, hangs, then snaps home with a little overshoot. */
export const burst = (u: number) => { const e = ((u % 1) + 1) % 1; return e < 0.16 ? back(e / 0.16) : e < 0.52 ? 1 + (e - 0.16) * 0.35 : e < 0.82 ? 1.126 * (1 - back((e - 0.52) / 0.3)) : 0; };

function shatter({ letters, u, amt, m, ptr }: Scene): Draw[] {
  const out: Draw[] = [];
  for (const l of letters) {
    const g = l.g, pieces = (g.cache.shards ??= shards(g.loops, g.box, g.seed));
    const cx = (g.box[0] + g.box[2]) / 2, cy = (g.box[1] + g.box[3]) / 2;
    const e = burst(u - l.i * 0.025);
    pieces.forEach((pc, j) => {
      const r = hash(g.seed + l.i * 17 + j), r2 = hash(g.seed + l.i * 29 + j + 7);
      const px = l.x + pc.x * l.s, py = l.y + pc.y * l.s;
      let dx = ((pc.x - cx) * 1.6 + (r - 0.5) * 0.5) * l.s * e * amt, dy = ((pc.y - cy) * 1.1 + (r2 - 0.5) * 0.4 + e * 0.05) * l.s * e * amt, a = (r - 0.5) * 3.2 * e * amt;
      if (ptr) {
        const qx = px + dx - ptr.x, qy = py + dy - ptr.y, d = Math.max(Math.hypot(qx, qy), 1), f = Math.exp(-((d / (l.s * 0.45)) ** 2)) * l.s * 0.45;
        dx += (qx / d) * f; dy += (qy / d) * f; a += (r - 0.5) * (f / l.s) * 5;
      }
      dx *= m; dy *= m; a *= m;
      const cos = Math.cos(a), sin = Math.sin(a);
      const warp = (x: number, y: number, o: number[]) => { const rx = x - px, ry = y - py; o[0] = px + rx * cos - ry * sin + dx; o[1] = py + rx * sin + ry * cos + dy; };
      out.push({ k: 'poly', p: place(l, warp, pc.loops), c: r > 0.84 && Math.hypot(dx, dy) > l.s * 0.04 ? 1 : 0, a: 1, seam: true });
    });
  }
  return out;
}

function swarm({ letters, u, amt, m, ptr, mini }: Scene): Draw[] {
  const out: Draw[] = solid(letters, mini ? 0.75 : 1 - clamp(m * 1.15));
  if (m < 0.01) return out;
  const ink: number[] = [], acc: number[] = [];
  let w = 1;
  for (const l of letters) {
    const f = l.g.fill, step = mini ? 8 : 2, len = l.s * (mini ? 0.1 : 0.018 + amt * 0.04);
    w = l.s * (mini ? 0.035 : 0.0105);
    for (let i = 0; i < f.length; i += step) {
      const k = i / 2 + l.i * 977, h = hash(k);
      let x = l.x + f[i] * l.s, y = l.y + f[i + 1] * l.s;
      const orbit = TAU * (u * (h > 0.5 ? 2 : 1) + h);
      x += Math.cos(orbit) * l.s * 0.022 * amt * 2 * m; y += Math.sin(orbit) * l.s * 0.022 * amt * 2 * m;
      let ang = Math.sin(f[i] * 7 + TAU * u + l.i) * 1.9 + Math.cos(f[i + 1] * 8 - TAU * u) * 1.9;
      let grow = m;
      if (ptr) {
        const dx = x - ptr.x, dy = y - ptr.y, d = Math.max(Math.hypot(dx, dy), 1), near = Math.exp(-((d / (l.s * 0.38)) ** 2));
        x += (dx / d) * near * l.s * 0.2 * (0.4 + h) * m; y += (dy / d) * near * l.s * 0.2 * (0.4 + h) * m;
        ang += (Math.atan2(dy, dx) + Math.PI / 2 - ang) * near; grow *= 1 + near * 1.4;
      }
      const cx = Math.cos(ang) * len * grow * 0.5, cy = Math.sin(ang) * len * grow * 0.5;
      (h > 0.88 ? acc : ink).push(x - cx, y - cy, x + cx, y + cy);
    }
  }
  out.push({ k: 'segs', d: Float32Array.from(ink), w, c: 0, a: clamp(m) }, { k: 'segs', d: Float32Array.from(acc), w, c: 1, a: clamp(m) });
  return out;
}

function eclipse({ letters, u, amt, m, ptr, mini }: Scene): Draw[] {
  if (!letters.length) return [];
  const out: Draw[] = solid(letters, 1 - ease(m * 1.2));
  if (m < 0.01) return out;
  const b = bounds(letters), s = letters[0].s;
  // the moon: the pointer if there is one, otherwise a slow pass across the word
  const mx = ptr ? ptr.x : b.cx + Math.cos(TAU * u) * b.w * 0.45, my = ptr ? ptr.y : b.cy + Math.sin(TAU * u * 2) * b.h * 0.2;
  const sp = mini ? Math.max(s / 13, 2) : Math.max(s / 40, 4.5);
  const layer = (angle: number, ox: number, oy: number, c: number, size: number) => {
    const d: number[] = [], cos = Math.cos(angle), sin = Math.sin(angle);
    for (const l of letters) {
      const [x0, y0, x1, y1] = l.g.box;
      const hw = ((x1 - x0) * l.s) / 2, hh = ((y1 - y0) * l.s) / 2, cx = l.x + x0 * l.s + hw, cy = l.y + y0 * l.s + hh, half = Math.ceil(Math.hypot(hw, hh) / sp);
      for (let j = -half; j <= half; j++) for (let i = -half; i <= half; i++) {
        const x = cx + (i * cos - j * sin) * sp, y = cy + (i * sin + j * cos) * sp;
        if (!l.g.inside((x - l.x) / l.s, (y - l.y) / l.s)) continue;
        const dist = Math.hypot(x - mx, y - my) / (s * 0.75);
        const r = sp * size * (0.2 + 0.28 * ease(dist));
        d.push(x + ox * m, y + oy * m, r * (0.4 + 0.6 * m));
      }
    }
    out.push({ k: 'dots', d: Float32Array.from(d), c, a: clamp(m) });
  };
  const dx = (mx - b.cx) / Math.max(b.w, 1), dy = (my - b.cy) / Math.max(b.h, 1);
  layer(-0.03 - amt * 0.12, -dx * s * 0.11 * amt, -dy * s * 0.09 * amt, 1, 1);
  layer(0.02 + Math.sin(TAU * u) * 0.04 * amt, dx * s * 0.05 * amt, dy * s * 0.04 * amt, 0, 0.93);
  return out;
}

export const FX: ((s: Scene) => Draw[])[] = [breath, slices, gravity, rubber, echo, orbit, tide, shatter, swarm, eclipse];
/** How much of the poster the words take, by behaviour: [width, height]. */
export const FIT: [number, number][] = [[0.9, 0.82], [0.84, 0.74], [0.8, 0.64], [0.78, 0.68], [0.72, 0.58], [0.66, 0.6], [0.8, 0.5], [0.72, 0.56], [0.88, 0.76], [0.9, 0.78]];
