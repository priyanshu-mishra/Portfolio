/** What every clock is given, and the few things they share. */
import { cells, type Now } from './logic';

export const TAU = Math.PI * 2;
export const DARK = '#0C2A20', MINT = '#BFE3D0', RED = '#C93A14';

export interface Env {
  /** Design box, centred on 0,0; the shorter side is 1000. */
  W: number; H: number;
  n: Now; dt: number; t: number;
  /** A still picture: everything jumps to where it belongs. */
  still: boolean;
  h12: boolean;
  /** Screen pixels per design unit, so small compartments can draw heavier. */
  px: number;
  /** over: the pointer is on this clock; seen: seconds since it was. */
  p: { x: number; y: number; over: boolean; down: boolean; seen: number };
  font: string; mono: string;
}
export interface Clock {
  name: string; hint: string; bg: string; ink: string; accent: string;
  /** Pitch, ring in seconds, wave, noise share. */
  tick: [number, number, OscillatorType, number];
  draw(c: CanvasRenderingContext2D, e: Env): void;
  /** Points standing for what is on the face, for handing over to the next clock. */
  parts(): number[];
  /** Take hold of something: returns a mover that answers with milliseconds of time pushed. */
  press?(x: number, y: number, e: Env): ((x: number, y: number) => number) | null;
}

export const ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
export function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
export function line(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number, stroke: string) { c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
export function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, font: string, fill: string, weight = 700, align: CanvasTextAlign = 'center') {
  c.fillStyle = fill; c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(text, x, y);
}

/** Where the lit squares of HHMM go: one row when wide, hours over minutes when tall. */
export function blocks(text: string, W: number, H: number): { u: number; pts: [number, number][] } {
  const row = W / H >= 1;
  const u = row ? Math.min((W * 0.92) / 26, (H * 0.62) / 7) : Math.min((W * 0.82) / 11, (H * 0.68) / 15);
  const pts = cells(text).map(([cx, cy, d]): [number, number] => {
    if (row) return [([0, 6, 15, 21][d] + cx - 12.5) * u, (cy - 3) * u];
    return [((d % 2) * 6 + cx - 5) * u, ((d > 1 ? 8 : 0) + cy - 7) * u];
  });
  return { u, pts };
}

/** A small synthesised tick, a different one for each clock. */
export class Ticker {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  start() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      const out = (this.out = ctx.createGain()), lim = ctx.createDynamicsCompressor();
      out.gain.value = 0.22; lim.threshold.value = -10; lim.ratio.value = 16;
      out.connect(lim).connect(ctx.destination);
      this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }
  tick([f, decay, type, mix]: Clock['tick']) {
    const ctx = this.ctx, out = this.out;
    if (!ctx || !out || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const env = (peak: number) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + decay); g.connect(out); return g; };
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + decay);
    o.connect(env(1 - mix)); o.start(t); o.stop(t + decay + 0.02);
    if (mix && this.noise) {
      const n = ctx.createBufferSource(), band = ctx.createBiquadFilter(); n.buffer = this.noise; band.type = 'bandpass'; band.frequency.value = f * 2; band.Q.value = 1.5;
      n.connect(band).connect(env(mix)); n.start(t); n.stop(t + Math.min(decay, 0.1));
    }
  }
  close() { void this.ctx?.close(); this.ctx = null; }
}
