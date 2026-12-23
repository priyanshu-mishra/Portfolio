/**
 * The whole of the physics: a probe in the plane, pulled by a fixed centre and by bodies on analytic circular
 * orbits. Velocity Verlet with a fixed step, so the same push always draws the same curve.
 * Units are arbitrary; one unit of time is called a day.
 */
export interface Body { r: number; ph: number; mu: number; R: number; dir?: 1 | -1; of?: number }
/** A target. With `of`, it rides that body: x is outwards from what the body circles, y is ahead of it. */
export interface Ring { x: number; y: number; r: number; vmax?: number; of?: number }
export interface Chart {
  name: string; line: string;
  mu: number; R: number;
  bodies: Body[];
  from: [number, number];
  rings: Ring[];
  vmax: number; view: number; T: number; ghost: number;
}
export interface Aim { a: number; p: number }
export interface Burn { step: number; a: number }
export type End = 'flying' | 'arrived' | 'crashed' | 'lost' | 'spent' | 'fast';

export const DT = 1 / 64;
/** The correction burn, as a share of the chart's strongest push. */
export const BURN = 0.09;

/** Where body i is at time t. Moons ride their parent; speeds follow Kepler about whatever they circle. */
export function place(c: Chart, i: number, t: number, out: Float64Array, at = 0): void {
  const b = c.bodies[i];
  let cx = 0, cy = 0, mu = c.mu;
  if (b.of !== undefined) { place(c, b.of, t, out, at); cx = out[at]; cy = out[at + 1]; mu = c.bodies[b.of].mu; }
  const w = (b.dir ?? 1) * Math.sqrt(mu / (b.r * b.r * b.r)), th = b.ph + w * t;
  out[at] = cx + b.r * Math.cos(th);
  out[at + 1] = cy + b.r * Math.sin(th);
}

/** Where ring i is at time t. */
export function ringAt(c: Chart, i: number, t: number, out: Float64Array): void {
  const g = c.rings[i];
  if (g.of === undefined) { out[0] = g.x; out[1] = g.y; return; }
  const b = c.bodies[g.of];
  let cx = 0, cy = 0;
  if (b.of !== undefined) { place(c, b.of, t, out); cx = out[0]; cy = out[1]; }
  place(c, g.of, t, out);
  const th = Math.atan2(out[1] - cy, out[0] - cx), d = b.dir ?? 1;
  out[0] += Math.cos(th) * g.x - Math.sin(th) * g.y * d;
  out[1] += Math.sin(th) * g.x + Math.cos(th) * g.y * d;
}

const spot = new Float64Array(2);

export class Flight {
  c: Chart;
  x = 0; y = 0; vx = 0; vy = 0; step = 0;
  ring = 0; burned = false; end: End = 'flying';
  /** index of the body hit; -1 is the centre */
  hit = -1;
  private ax = 0; private ay = 0;
  private pos: Float64Array;

  constructor(c: Chart, aim: Aim) {
    this.c = c;
    this.pos = new Float64Array(Math.max(1, c.bodies.length) * 2);
    this.x = c.from[0]; this.y = c.from[1];
    this.vx = Math.cos(aim.a) * aim.p * c.vmax; this.vy = Math.sin(aim.a) * aim.p * c.vmax;
    this.pull(0);
  }

  get t() { return this.step * DT; }
  get speed() { return Math.hypot(this.vx, this.vy); }

  /** Acceleration at the probe, and whether it is inside anything. */
  private pull(t: number): void {
    const c = this.c, { x, y } = this;
    let ax = 0, ay = 0;
    const r2 = x * x + y * y;
    if (c.mu > 0) {
      const k = c.mu / Math.max(r2 * Math.sqrt(r2), 1);
      ax = -x * k; ay = -y * k;
      if (r2 < c.R * c.R) { this.end = 'crashed'; this.hit = -1; }
    }
    for (let i = 0; i < c.bodies.length; i++) {
      const b = c.bodies[i];
      place(c, i, t, this.pos, i * 2);
      const dx = this.pos[i * 2] - x, dy = this.pos[i * 2 + 1] - y, d2 = dx * dx + dy * dy;
      const k = b.mu / Math.max(d2 * Math.sqrt(d2), 1);
      ax += dx * k; ay += dy * k;
      if (d2 < b.R * b.R) { this.end = 'crashed'; this.hit = i; }
    }
    this.ax = ax; this.ay = ay;
  }

  /** A small push of fixed size in direction a. Once per flight. */
  burn(a: number): boolean {
    if (this.burned || this.end !== 'flying') return false;
    this.burned = true;
    this.vx += Math.cos(a) * BURN * this.c.vmax; this.vy += Math.sin(a) * BURN * this.c.vmax;
    return true;
  }

  advance(): End {
    if (this.end !== 'flying') return this.end;
    this.vx += this.ax * DT / 2; this.vy += this.ay * DT / 2;
    this.x += this.vx * DT; this.y += this.vy * DT;
    this.step++;
    this.pull(this.step * DT);
    this.vx += this.ax * DT / 2; this.vy += this.ay * DT / 2;
    if ((this.end as End) === 'crashed') return this.end;
    const c = this.c, g = c.rings[this.ring];
    if (g) {
      ringAt(c, this.ring, this.step * DT, spot);
      const dx = this.x - spot[0], dy = this.y - spot[1];
      if (dx * dx + dy * dy < g.r * g.r) {
        if (g.vmax === undefined || this.speed <= g.vmax) { if (++this.ring === c.rings.length) return (this.end = 'arrived'); }
      }
    }
    const far = c.view * 1.9;
    if (this.x * this.x + this.y * this.y > far * far) return (this.end = 'lost');
    if (this.step * DT >= c.T) return (this.end = 'spent');
    return this.end;
  }
}

/** Runs a flight to its end. */
export function fly(c: Chart, aim: Aim, burn?: Burn): Flight {
  const f = new Flight(c, aim);
  while (f.end === 'flying') {
    if (burn && f.step === burn.step) f.burn(burn.a);
    f.advance();
  }
  return f;
}

/** Fuel as a share of one full push: what you pulled, plus the burn. */
export const fuel = (aim: Aim, burned: boolean) => Math.round((aim.p + (burned ? BURN : 0)) * 100);

/** Sweeps every angle and pull. Returns the winning aim whose neighbours also win, and how many won. */
export function search(c: Chart, angles = 360, powers = 48): { wins: number; best: Aim | null } {
  const won = new Uint8Array(angles * powers);
  const aimAt = (i: number, j: number): Aim => ({ a: (i / angles) * Math.PI * 2, p: 0.2 + (0.8 * j) / (powers - 1) });
  let wins = 0;
  for (let i = 0; i < angles; i++) for (let j = 0; j < powers; j++) {
    if (fly(c, aimAt(i, j)).end === 'arrived') { won[i * powers + j] = 1; wins++; }
  }
  let best: Aim | null = null, top = -1;
  for (let i = 0; i < angles; i++) for (let j = 0; j < powers; j++) {
    if (!won[i * powers + j]) continue;
    let n = 0;
    for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
      const jj = j + dj;
      if (jj >= 0 && jj < powers) n += won[((i + di + angles) % angles) * powers + jj];
    }
    if (n > top) { top = n; best = aimAt(i, j); }
  }
  return { wins, best };
}
