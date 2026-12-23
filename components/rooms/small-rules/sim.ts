/** The rules, with no browser in them. Distances are in units of the reach, so the grid cell is 1. */
export const KINDS = 5;
export const HUES = ['#58d3ba', '#d2ba5e', '#fb9f88', '#e49fde', '#9bb8ff'];
export const KIND_NAMES = ['sea green', 'straw', 'coral', 'orchid', 'periwinkle'];
export const DT = 0.02;

/** beta: size of the personal space. halfLife: seconds for speed to halve. force: how hard the table pushes. */
export interface Physics { beta: number; halfLife: number; force: number }
export interface Preset { name: string; says: string; physics: Physics; table: number[] }

export const PRESETS: Preset[] = [
  { name: 'Swimmers', says: 'Most colours want the one before them, so small bodies form, and some join into long swimmers.', physics: { beta: 0.3, halfLife: 0.04, force: 10 },
    table: [0.9, -0.3, -0.4, -0.4, -0.4, 0.8, 0.3, -0.2, -0.3, -0.3, 0.3, 0.7, 0.2, -0.3, -0.3, -0.1, 0.1, 0.7, 0.2, -0.3, -0.3, -0.2, 0.1, 0.7, 0.2] },
  { name: 'Chasers', says: 'Each colour wants the next one, which does not want it back.', physics: { beta: 0.3, halfLife: 0.04, force: 9 },
    table: [0.5, 0.6, 0, 0, -0.4, -0.4, 0.5, 0.6, 0, 0, 0, -0.4, 0.5, 0.6, 0, 0, 0, -0.4, 0.5, 0.6, 0.6, 0, 0, -0.4, 0.5] },
  { name: 'Worms', says: 'Each kind holds together and leans on its neighbour, so bodies stretch out.', physics: { beta: 0.3, halfLife: 0.04, force: 10 },
    table: [1, 0.2, -0.3, -0.3, -0.3, -0.3, 1, 0.2, -0.3, -0.3, -0.3, -0.3, 1, 0.2, -0.3, -0.3, -0.3, -0.3, 1, 0.2, 0.2, -0.3, -0.3, -0.3, 1] },
  { name: 'Slow web', says: 'Like avoids like, and seeks the two colours beside it. They line up in short striped threads.', physics: { beta: 0.25, halfLife: 0.02, force: 6 },
    table: [-0.3, 0.5, -0.6, -0.6, 0.5, 0.5, -0.3, 0.5, -0.6, -0.6, -0.6, 0.5, -0.3, 0.5, -0.6, -0.6, -0.6, 0.5, -0.3, 0.5, 0.5, -0.6, -0.6, 0.5, -0.3] },
  { name: 'Crystals', says: 'Each colour likes only itself, and drag is heavy. Small rings settle at even distances.', physics: { beta: 0.62, halfLife: 0.008, force: 12 },
    table: [1, -0.5, -0.5, -0.5, -0.5, -0.5, 1, -0.5, -0.5, -0.5, -0.5, -0.5, 1, -0.5, -0.5, -0.5, -0.5, -0.5, 1, -0.5, -0.5, -0.5, -0.5, -0.5, 1] },
];

/** Force along the line to a neighbour at distance r; positive is towards it. */
export function force(r: number, a: number, beta: number): number {
  if (r >= 1) return 0;
  if (r < beta) return r / beta - 1;
  return a * (1 - Math.abs(2 * r - 1 - beta) / (1 - beta));
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const tenth = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 10) / 10 || 0;
export const randomTable = (seed: number) => { const r = rng(seed); return Array.from({ length: KINDS * KINDS }, () => tenth(r() * 2 - 1)); };

export interface State { table: number[]; seed: number; physics: number }
/** #t=<one base-36 digit per cell>&s=<seed>&p=<which preset's physics>; "surprise" tables use p=1. */
export const toHash = (s: State) => `#t=${s.table.map((v) => (Math.round(v * 10) + 10).toString(36)).join('')}&s=${s.seed}&p=${s.physics}`;
export function fromHash(hash: string): State | null {
  const q = new URLSearchParams(hash.replace(/^#/, '')), t = q.get('t') ?? '', seed = Number(q.get('s')), physics = Number(q.get('p'));
  if (!/^[0-9a-k]{25}$/.test(t) || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !PRESETS[physics]) return null;
  return { table: [...t].map((c) => (parseInt(c, 36) - 10) / 10), seed, physics };
}

/** A world in grid cells that matches the view, sized so each dot has about `near` neighbours. */
export function worldFor(n: number, aspect: number, near: number) {
  const cells = (n * Math.PI) / near;
  return { gw: Math.max(3, Math.round(Math.sqrt(cells * aspect))), gh: Math.max(3, Math.round(Math.sqrt(cells / aspect))) };
}

/** The same rules on the CPU: counting sort into a grid, then the 3 by 3 cells around each dot. */
export class Sim {
  n = 0;
  readonly x: Float32Array; readonly y: Float32Array; readonly vx: Float32Array; readonly vy: Float32Array;
  readonly kind: Uint8Array;
  private head: Int32Array; private order: Int32Array; private cell: Int32Array;

  readonly gw: number; readonly gh: number; readonly capacity: number;

  constructor(gw: number, gh: number, capacity: number) {
    this.gw = gw; this.gh = gh; this.capacity = capacity;
    this.x = new Float32Array(capacity); this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity); this.vy = new Float32Array(capacity);
    this.kind = new Uint8Array(capacity);
    this.head = new Int32Array(gw * gh + 1); this.order = new Int32Array(capacity); this.cell = new Int32Array(capacity);
  }
  add(x: number, y: number, kind: number) {
    if (this.n >= this.capacity) return;
    const i = this.n++;
    this.x[i] = ((x % this.gw) + this.gw) % this.gw; this.y[i] = ((y % this.gh) + this.gh) % this.gh;
    this.vx[i] = 0; this.vy[i] = 0; this.kind[i] = kind;
  }
  private sort() {
    const { head, order, cell, gw, gh, n } = this;
    head.fill(0);
    for (let i = 0; i < n; i++) { cell[i] = Math.min(gw - 1, this.x[i] | 0) + gw * Math.min(gh - 1, this.y[i] | 0); head[cell[i]]++; }
    for (let c = 1; c <= gw * gh; c++) head[c] += head[c - 1];
    for (let i = 0; i < n; i++) order[--head[cell[i]]] = i;
  }
  /** Calls `visit` for every other dot within reach of dot i (the grid must be sorted). */
  private around(i: number, visit: (j: number, dx: number, dy: number, r: number) => void) {
    const { head, order, gw, gh } = this, px = this.x[i], py = this.y[i];
    const cx = Math.min(gw - 1, px | 0), cy = Math.min(gh - 1, py | 0);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const c = ((cx + ox + gw) % gw) + gw * ((cy + oy + gh) % gh);
      for (let s = head[c]; s < head[c + 1]; s++) {
        const j = order[s]; if (j === i) continue;
        let dx = this.x[j] - px, dy = this.y[j] - py;
        if (dx > gw / 2) dx -= gw; else if (dx < -gw / 2) dx += gw;
        if (dy > gh / 2) dy -= gh; else if (dy < -gh / 2) dy += gh;
        const r2 = dx * dx + dy * dy;
        if (r2 < 1 && r2 > 0) visit(j, dx, dy, Math.sqrt(r2));
      }
    }
  }
  neighbours(i: number): number[] { this.sort(); const out: number[] = []; this.around(i, (j) => out.push(j)); return out; }

  step(table: number[], ph: Physics) {
    this.sort();
    const damp = 0.5 ** (DT / ph.halfLife), { kind, vx, vy } = this;
    let row = 0, fx = 0, fy = 0;
    const add = (j: number, dx: number, dy: number, r: number) => { const f = force(r, table[row + kind[j]], ph.beta) / r; fx += dx * f; fy += dy * f; };
    for (let i = 0; i < this.n; i++) {
      row = kind[i] * KINDS; fx = 0; fy = 0;
      this.around(i, add);
      vx[i] = vx[i] * damp + fx * ph.force * DT; vy[i] = vy[i] * damp + fy * ph.force * DT;
    }
    for (let i = 0; i < this.n; i++) {
      this.x[i] = (this.x[i] + vx[i] * DT + this.gw) % this.gw;
      this.y[i] = (this.y[i] + vy[i] * DT + this.gh) % this.gh;
    }
  }
  /** Mode 1 pushes away, 2 stirs, for dots within `radius` of the pointer. */
  poke(mode: number, px: number, py: number, dx: number, dy: number, radius: number) {
    for (let i = 0; i < this.n; i++) {
      let x = this.x[i] - px, y = this.y[i] - py;
      x -= this.gw * Math.round(x / this.gw); y -= this.gh * Math.round(y / this.gh);
      const r = Math.hypot(x, y); if (r >= radius) continue;
      const k = 1 - r / radius, l = Math.max(r, 1e-4);
      if (mode === 1) { this.vx[i] += (x / l) * k * 4; this.vy[i] += (y / l) * k * 4; }
      else { this.vx[i] += (-y / l) * k * 1.6 + dx * k * 1.5; this.vy[i] += (x / l) * k * 1.6 + dy * k * 1.5; }
    }
  }
}
