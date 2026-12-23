/**
 * The banknote. Everything on screen is a function of one film clock and the recorded history of the game,
 * so the replay is the same drawing with the clock run backwards and forwards.
 */
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { LEVELS, ORDERLY, RECOVERY, act, clone, cost, exposure, over, queueing, rumourFrom, shadow, start, step, type Action, type Level, type Move, type State } from './logic';
import type { Press } from './audio';

export const INK = '#2A1240', CRIMSON = '#B3124F', PAPER = '#E7D9E8', GREEN = '#1D6650', OCHRE = '#8F5E0E';
const BEAT = 4.6, FALL = 2.4, HIT = 1.25, TAU = Math.PI * 2;
const PETALS = [7, 11, 5, 9, 13, 8, 6];
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ease = (t: number) => t * t * (3 - 2 * t);

interface Strand { color: string; width: number; pts: Float32Array }
interface Art { key: string; strands: Strand[]; ink: HTMLCanvasElement; red: HTMLCanvasElement; size: number; gaps: number[] }
interface Pt { x: number; y: number }
export interface View {
  state: State; level: Level; running: boolean; over: boolean; replay: boolean;
  /** screen positions of the banks and their radius, for the real buttons laid over them */
  spots: Pt[]; r: number; moves: Move[];
}

export class Stage {
  private ctx: CanvasRenderingContext2D;
  private back = document.createElement('canvas');
  private w = 0; private h = 0; private dpr = 1; private R = 50; private spots: Pt[] = []; private phone = false;
  private level: Level = LEVELS[0];
  private state: State = start(LEVELS[0]);
  private history: { T: number; s: State }[] = [];
  private deaths: number[] = []; private cuts: number[] = []; private queuedAt: number[] = [];
  private flights: { T: number; bank: number }[] = [];
  private art: (Art | null)[] = [];
  private kick: number[] = [];
  private T = 0; private fill = 0; private last = 0; private raf = 0;
  private mode: 'attract' | 'play' | 'replay' = 'attract';
  private dir = 1; private shake = 0;
  private ghost: { bank: number; list: { bank: number; after: number }[] } | null = null;
  private drag: Pt | null = null; private pointer: Pt | null = null; private blade: Pt[] = [];
  private motion = !reducedMotion();
  private ro: ResizeObserver;
  running = false; held = false; loupe = false; moves: Move[] = [];
  private canvas: HTMLCanvasElement;
  private sound: Press;
  private onView: (v: View) => void;

  constructor(canvas: HTMLCanvasElement, sound: Press, onView: (v: View) => void) {
    this.canvas = canvas; this.sound = sound; this.onView = onView;
    this.ctx = canvas.getContext('2d')!;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    window.addEventListener(MOTION_CHANGE, this.onMotion);
    canvas.addEventListener('pointerdown', this.down);
    canvas.parentElement!.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    canvas.parentElement!.addEventListener('pointerleave', this.leave);
    this.raf = requestAnimationFrame(this.tick);
  }

  destroy() {
    cancelAnimationFrame(this.raf); this.ro.disconnect();
    window.removeEventListener(MOTION_CHANGE, this.onMotion);
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.down); c.parentElement?.removeEventListener('pointermove', this.move);
    c.removeEventListener('pointerup', this.up); c.removeEventListener('pointercancel', this.up); c.parentElement?.removeEventListener('pointerleave', this.leave);
  }

  private onMotion = () => { this.motion = !reducedMotion(); this.emit(); };

  /* ---------- game ---------- */

  load(level: Level, attract = false) {
    this.level = level; this.state = start(level); this.mode = attract ? 'attract' : 'play';
    const n = this.state.banks.length;
    this.deaths = Array(n).fill(-1); this.cuts = this.state.loans.map(() => -1); this.queuedAt = Array(n).fill(-1);
    this.art = Array(n).fill(null); this.kick = Array(n).fill(0);
    this.flights = []; this.moves = []; this.running = false; this.fill = 0; this.ghost = null; this.T = 10; this.dir = 1;
    this.history = [{ T: 0, s: clone(this.state) }];
    this.markQueues();
    if (attract) {
      // record a whole untouched game, then just play the film
      for (let k = 0; k < 30 && !over(this.state); k++) { this.T = 10 + 0.8 + k * 1.9; this.advance(true); }
      this.T = this.motion ? 8.5 : this.history[Math.min(2, this.history.length - 1)].T + 0.1;
    }
    this.resize();
  }

  private record() { this.history.push({ T: this.T, s: clone(this.state) }); }
  private markQueues() { this.state.banks.forEach((_, i) => { if (!queueing(this.state, i)) this.queuedAt[i] = -1; else if (this.queuedAt[i] < 0) this.queuedAt[i] = this.T; }); }

  private advance(quiet = false) {
    const ev = step(this.state);
    for (const i of ev.failed) this.deaths[i] = this.T + 0.02;
    this.markQueues(); this.record();
    this.fill = 0; this.ghost = null;
    if (quiet) return;
    this.sound.tick();
    if (ev.failed.length) { this.sound.unravel(); this.shake = 1; }
    this.emit();
  }

  /** One beat, by hand. */
  nextBeat() {
    if (this.mode !== 'play' || over(this.state)) return;
    this.T += this.motion ? 0 : 30;
    this.advance();
    if (!this.motion) this.T += 30;
    this.finish();
  }

  setRunning(on: boolean) { this.running = on; this.emit(); }

  do(action: Action): boolean {
    if (this.mode !== 'play' || over(this.state)) return false;
    const beat = this.state.beat;
    if (!act(this.state, action)) return false;
    this.moves.push({ beat, action });
    if (action.type === 'lend') { this.flights.push({ T: this.T, bank: action.bank }); }
    if (action.type === 'cut') { this.cuts[action.loan] = this.T; this.sound.snap(); }
    if (action.type === 'close') { this.deaths[action.bank] = this.T; this.sound.unravel(); this.kick[action.bank] = 1; }
    if (action.type === 'pledge') { this.sound.coin(); this.kick[action.bank] = 1; }
    this.running = this.motion;
    this.markQueues(); this.record(); this.ghost = null;
    if (!this.motion) this.T += 30;
    this.emit(); this.finish();
    return true;
  }

  private finish() { if (over(this.state)) { this.running = false; this.emit(); } }

  replay() {
    if (!over(this.state)) return;
    this.mode = 'replay'; this.dir = -1;
    if (!this.motion) { this.mode = 'play'; return; }
    this.emit();
  }

  setGhost(bank: number | null) {
    if (bank === null || this.loupe || this.mode !== 'play' || over(this.state) || this.state.banks[bank].dead) this.ghost = null;
    else if (this.ghost?.bank !== bank) this.ghost = { bank, list: shadow(this.state, bank) };
  }

  setDrag(p: Pt | null) { this.drag = p; }
  local(x: number, y: number): Pt { const b = this.canvas.getBoundingClientRect(); return { x: x - b.left, y: y - b.top }; }
  bankAt(p: Pt): number {
    let best = -1, d = this.R * 1.5;
    this.spots.forEach((s, i) => { const k = Math.hypot(s.x - p.x, s.y - p.y); if (k < d) { d = k; best = i; } });
    return best;
  }

  private emit() {
    this.onView({ state: clone(this.state), level: this.level, running: this.running, over: this.mode !== 'attract' && over(this.state), replay: this.mode === 'replay', spots: this.spots.map((p) => ({ ...p })), r: this.R, moves: [...this.moves] });
  }

  /* ---------- swiping across a cable cuts it ---------- */

  private down = (e: PointerEvent) => {
    const p = this.local(e.clientX, e.clientY);
    this.pointer = p;
    if (this.mode === 'play' && this.state.tools.includes('cut') && this.bankAt(p) < 0) { this.blade = [p]; this.canvas.setPointerCapture(e.pointerId); this.held = true; }
  };
  private move = (e: PointerEvent) => {
    const p = (this.pointer = this.local(e.clientX, e.clientY));
    if (!this.blade.length) return;
    const a = this.blade[this.blade.length - 1];
    this.blade.push(p); if (this.blade.length > 14) this.blade.shift();
    this.state.loans.forEach((l, k) => {
      if (l.cut) return;
      let q = this.cable(k, 0);
      for (let i = 1; i <= 20; i++) {
        const r = this.cable(k, i / 20);
        if (crosses(a, p, q, r)) { this.do({ type: 'cut', loan: k }); return; }
        q = r;
      }
    });
  };
  private up = (e: PointerEvent) => { this.blade = []; this.held = false; if (e.pointerType === 'touch') this.pointer = null; };
  private leave = () => { this.pointer = null; };

  /* ---------- layout ---------- */

  private resize() {
    const c = this.canvas;
    this.w = c.clientWidth; this.h = c.clientHeight; this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!this.w) return;
    c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr);
    this.phone = this.w < 700;
    const short = this.h < 640;
    const pad = this.phone ? { l: 52, r: 52, t: 236, b: 236 } : { l: 190, r: 190, t: short ? 130 : 176, b: short ? 130 : 150 };
    // while the title is up, the film plays beside it (below it on a phone)
    if (this.mode === 'attract') Object.assign(pad, this.phone ? { t: 80, b: 390 } : { l: Math.min(600, this.w * 0.48), r: 100, t: 130, b: 120 });
    const pw = this.w - pad.l - pad.r, ph = Math.max(150, this.h - pad.t - pad.b);
    const tall = ph > pw * 1.15;
    this.R = clamp(Math.sqrt(pw * ph) / 11.5, 27, 76);
    this.spots = this.level.banks.map((b) => {
      const x = tall ? b[7] : b[6], y = tall ? b[6] : b[7];
      return { x: pad.l + clamp((x - 0.08) / 0.84) * pw, y: pad.t + clamp((y - 0.08) / 0.82) * ph };
    });
    this.art = this.art.map(() => null);
    this.paintBack();
    this.emit();
  }

  /** The sheet itself: woven frame, fine ruling and a line of microtext. Drawn once per size. */
  private paintBack() {
    const { w, h, dpr } = this, b = this.back;
    b.width = this.canvas.width; b.height = this.canvas.height;
    const g = b.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
    g.lineWidth = 0.5; g.strokeStyle = 'rgba(42,18,64,.09)';
    for (let y = -20; y < h + 20; y += 7) {
      g.beginPath();
      for (let x = 0; x <= w; x += 9) { const v = y + Math.sin(x * 0.011 + y * 0.03) * 9 + Math.sin(x * 0.037 - y * 0.011) * 3; if (x) g.lineTo(x, v); else g.moveTo(x, v); }
      g.stroke();
    }
    // the large faint rosette behind the middle of the note
    g.strokeStyle = 'rgba(29,102,80,.13)';
    const cx = w / 2, cy = h / 2, big = Math.min(w, h) * 0.46;
    for (let j = 0; j < 14; j++) {
      g.beginPath();
      for (let i = 0; i <= 720; i++) {
        const t = (i / 720) * TAU, r = big * (0.72 + 0.2 * Math.sin(17 * t + j * 0.45) + 0.08 * Math.sin(5 * t - j * 0.2));
        if (i) g.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); else g.moveTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
      }
      g.stroke();
    }
    const m = this.phone ? 8 : 14, band = this.phone ? 7 : 12, top = 44;
    const edges: [number, number, number, number][] = [[m, top + m, w - m, top + m], [w - m, top + m, w - m, h - m], [w - m, h - m, m, h - m], [m, h - m, m, top + m]];
    for (const [x0, y0, x1, y1] of edges) {
      const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      for (let j = 0; j < 7; j++) {
        g.strokeStyle = j % 3 === 0 ? 'rgba(143,94,14,.55)' : 'rgba(42,18,64,.4)';
        g.beginPath();
        for (let d = 0; d <= len; d += 2) {
          const o = Math.sin(d * (TAU / 46) + (j * TAU) / 7) * band * 0.5 * (0.75 + 0.25 * Math.sin(d * (TAU / 184)));
          const x = x0 + ux * d - uy * o, y = y0 + uy * d + ux * o;
          if (d) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
    }
    const s = start(this.level);
    const micro = s.banks.map((k) => `${k.name} capital ${k.capital} cash ${k.cash} deposits ${k.deposits}`).join(' · ') + ' · made-up banks, made-up money · ';
    g.fillStyle = 'rgba(42,18,64,.75)'; g.font = '4px ui-monospace, monospace';
    const line = micro.repeat(Math.ceil(w / (micro.length * 2.2)) + 1);
    if (!this.phone) g.fillText(line, m + band, top + m + band + 3);
    g.fillText(line, m + band, h - m - band);
  }

  /* ---------- geometry ---------- */

  private cable(k: number, t: number): Pt {
    const l = this.state.loans[k], a = this.spots[l.lender], b = this.spots[l.borrower];
    const dx = b.x - a.x, dy = b.y - a.y, mx = (a.x + b.x) / 2 - dy * 0.13, my = (a.y + b.y) / 2 + dx * 0.13, u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * mx + t * t * b.x, y: u * u * a.y + 2 * u * t * my + t * t * b.y };
  }

  /** A rosette whose rings are the balance sheet: capital at the heart, then cash, then money lent out. */
  private rosette(i: number, s: State): Art {
    const b = s.banks[i], capital = Math.max(0, b.capital), cash = Math.max(0, b.cash), lent = exposure(s, i), R = this.R;
    const key = `${capital.toFixed(1)}|${cash}|${lent}`;
    const old = this.art[i];
    if (old?.key === key) return old;
    const k = PETALS[b.fam % PETALS.length];
    const core = R * (0.16 + 0.34 * clamp(capital / 16));
    const cw = R * (0.05 + 0.3 * clamp(cash / 30)), lw = R * (0.05 + 0.3 * clamp(lent / 45));
    const strands: Strand[] = [];
    const add = (color: string, width: number, n: number, radius: (t: number) => number) => {
      const pts = new Float32Array((n + 1) * 2);
      for (let p = 0; p <= n; p++) { const t = (p / n) * TAU, r = radius(t); pts[p * 2] = Math.cos(t) * r; pts[p * 2 + 1] = Math.sin(t) * r; }
      strands.push({ color, width, pts });
    };
    for (let j = 0; j < 9; j++) add(INK, 0.55, 260, (t) => core * (0.68 + 0.32 * Math.sin(k * t + j * 0.7)) * (1 - j * 0.012));
    add(INK, 1.1, 90, () => core * 0.3);
    const c0 = core + R * 0.09 + cw / 2;
    for (let j = 0; j < 6; j++) add(GREEN, 0.65, 300, (t) => c0 + (cw / 2) * Math.sin(k * 2 * t + (j * TAU) / 6));
    const l0 = c0 + cw / 2 + R * 0.09 + lw / 2;
    for (let j = 0; j < 7; j++) add(OCHRE, 0.65, 340, (t) => l0 + (lw / 2) * Math.sin(k * 3 * t + (j * TAU) / 7) * (0.8 + 0.2 * Math.cos(k * t)));
    add(INK, 0.9, 340, (t) => l0 + lw / 2 + R * 0.05 + R * 0.035 * Math.abs(Math.sin(k * 2 * t)));
    const size = Math.ceil((l0 + lw / 2 + R * 0.14) * 2);
    const sprite = (tint?: string) => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil(size * this.dpr);
      const g = c.getContext('2d')!;
      g.setTransform(this.dpr, 0, 0, this.dpr, c.width / 2, c.height / 2);
      for (const st of strands) stroke(g, st.pts, tint ?? st.color, st.width);
      return c;
    };
    return (this.art[i] = { key, strands, size, ink: sprite(), red: sprite(CRIMSON), gaps: [core + R * 0.045, c0 + cw / 2 + R * 0.045] });
  }

  /* ---------- the frame ---------- */

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (document.hidden || !this.w) return;
    const slow = this.held || this.drag || this.ghost ? 0.25 : 1;
    if (this.mode === 'play') {
      if (this.motion) this.T += dt * slow;
      if (this.running && this.motion && !over(this.state)) {
        this.fill += (dt * slow) / BEAT;
        if (this.fill >= 1) { this.advance(); this.finish(); }
      }
    } else if (this.mode === 'attract') {
      if (this.motion) {
        const end = this.history[this.history.length - 1].T + FALL + 1;
        const was = this.T;
        this.T += this.dir > 0 ? dt : -dt * 4.5;
        if (this.dir > 0) for (const d of this.deaths) if (d > was && d <= this.T) { this.sound.unravel(); this.shake = 0.6; }
        if (this.T >= end) this.dir = -1;
        if (this.T <= 8) this.dir = 1;
      }
    } else {
      const first = 9, end = this.history[this.history.length - 1].T + FALL, was = this.T;
      this.T += this.dir > 0 ? dt * 2 : -dt * Math.max(6, (end - first) / 1.6);
      if (this.dir > 0) for (const d of this.deaths) if (d > was && d <= this.T) { this.sound.snap(); this.shake = 0.7; }
      if (this.dir < 0 && this.T <= first) this.dir = 1;
      if (this.dir > 0 && this.T >= end) { this.mode = 'play'; this.emit(); }
    }
    this.draw(dt);
  };

  private at(T: number): State {
    if (this.mode === 'play') return this.state;
    let s = this.history[0].s;
    for (const h of this.history) { if (h.T > T) break; s = h.s; }
    return s;
  }

  private draw(dt: number) {
    const g = this.ctx, { dpr, T, motion } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.back, 0, 0);
    // a failure knocks the plates out of register for a moment
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sh = motion ? this.shake * this.shake * 7 : 0;
    g.setTransform(dpr, 0, 0, dpr, Math.sin(T * 71) * sh * dpr, Math.cos(T * 53) * sh * dpr * 0.6);
    const s = this.at(T);
    this.scene(g, s, dt);
    if (this.blade.length > 1) {
      g.strokeStyle = CRIMSON; g.lineCap = 'round';
      for (let i = 1; i < this.blade.length; i++) { g.lineWidth = (i / this.blade.length) * 4; g.beginPath(); g.moveTo(this.blade[i - 1].x, this.blade[i - 1].y); g.lineTo(this.blade[i].x, this.blade[i].y); g.stroke(); }
    }
    this.vault(g, s);
    if (this.loupe && this.pointer) this.lens(g, s, this.pointer);
    if (this.drag) coin(g, this.drag.x, this.drag.y, 19, T * 5);
    if (this.mode === 'play' && this.running && motion && !over(this.state)) {
      // the beat, as an inked rule filling along the top of the sheet
      const x = this.phone ? 16 : 30;
      g.fillStyle = this.held || this.drag || this.ghost ? GREEN : INK;
      g.fillRect(x, 45, (this.w - x * 2) * this.fill, 3);
    }
  }

  private scene(g: CanvasRenderingContext2D, s: State, dt: number) {
    const { T, motion } = this;
    // cables of fine lines, as thick as the exposure
    s.loans.forEach((l, k) => {
      const a = this.spots[l.lender], b = this.spots[l.borrower];
      const cutT = this.cuts[k], cutP = cutT >= 0 ? clamp((T - cutT) / 0.9) : 0;
      if (cutP >= 1) return;
      const gone = this.deaths[l.borrower] >= 0 ? clamp((T - this.deaths[l.borrower] - FALL * 0.7) / 0.6) : 0;
      const lines = 2 + Math.round(l.amount / 3), wide = l.amount * (this.phone ? 0.2 : 0.34), len = Math.hypot(b.x - a.x, b.y - a.y);
      const hot = this.deaths[l.borrower] >= 0 && T >= this.deaths[l.borrower] && s.banks[l.borrower].dead !== 'closed';
      const dim = this.ghost && this.ghost.bank !== l.borrower;
      g.strokeStyle = hot ? CRIMSON : INK;
      g.lineWidth = 0.6;
      g.globalAlpha = (1 - gone * 0.8) * (1 - cutP) * (dim ? 0.3 : 0.85);
      for (let j = 0; j < lines; j++) {
        g.beginPath();
        let pen = false;
        for (let i = 0; i <= 34; i++) {
          const t = i / 34;
          if (cutP > 0 && Math.abs(t - 0.5) < cutP * 0.5) { pen = false; continue; }
          const p = this.cable(k, t), q = this.cable(k, Math.min(1, t + 0.02)), o0 = this.cable(k, Math.max(0, t - 0.02));
          const tx = q.x - o0.x, ty = q.y - o0.y, n = Math.max(Math.hypot(tx, ty), 1e-4);
          let off = Math.sin(t * len * 0.045 + (j * Math.PI * 2) / lines - (motion ? T * 0.9 : 0)) * wide * 0.5;
          if (cutP > 0) off += Math.sin(t * 30 + j) * cutP * 22;
          const x = p.x - (ty / n) * off, y = p.y + (tx / n) * off + cutP * cutP * 30;
          if (pen) g.lineTo(x, y); else g.moveTo(x, y);
          pen = true;
        }
        g.stroke();
      }
      // the figure, riding on the cable
      if (!cutP && !gone) {
        const p = this.cable(k, 0.5);
        g.globalAlpha = dim ? 0.3 : 1;
        g.fillStyle = PAPER; g.beginPath(); g.ellipse(p.x, p.y, 13, 9.5, 0, 0, TAU); g.fill();
        g.lineWidth = 0.7; g.stroke();
        g.fillStyle = hot ? CRIMSON : INK; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `600 11px ${this.mono}`;
        g.fillText(String(l.amount), p.x, p.y + 0.5);
      }
      g.globalAlpha = 1;
    });

    // rumours: a dotted whisper from a failed bank to one like it
    s.banks.forEach((b, i) => {
      if (b.dead || this.queuedAt[i] < 0 || T < this.queuedAt[i] || b.capital < 6) return;
      const j = rumourFrom(s, i);
      if (j < 0) return;
      const a = this.spots[j], c = this.spots[i];
      g.strokeStyle = CRIMSON; g.lineWidth = 1.6; g.setLineDash([1.5, 7]); g.lineDashOffset = motion ? -T * 26 : 0; g.lineCap = 'round';
      g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + c.x) / 2 + (c.y - a.y) * 0.3, (a.y + c.y) / 2 - (c.x - a.x) * 0.3, c.x, c.y); g.stroke();
      g.setLineDash([]);
    });

    s.banks.forEach((b, i) => {
      const p = this.spots[i], deathT = this.deaths[i];
      // without motion there is no fall to watch, only its result
      const fall = deathT >= 0 && T >= deathT ? (motion ? (T - deathT) / FALL : 3) : -1;
      const sheet = this.rosette(i, fall >= 0 ? this.before(deathT) : s);
      const stressed = !b.dead && (b.capital < 6 || (this.queuedAt[i] >= 0 && T >= this.queuedAt[i]) || b.capital <= 0);
      // did something just arrive?
      let jolt = 0;
      for (const l of s.loans) {
        if (l.cut || l.lender !== i) continue;
        const d = this.deaths[l.borrower];
        if (d >= 0) { const q = T - d - HIT; if (q >= 0 && q < 1.2) jolt = Math.max(jolt, Math.exp(-q * 3.5) * Math.sin(q * 22)); }
      }
      this.kick[i] = Math.max(0, this.kick[i] - dt * 2);
      const bounce = motion ? jolt * 0.14 + Math.sin(this.kick[i] * 14) * this.kick[i] * 0.09 : 0;
      const dim = this.ghost && this.ghost.bank !== i && !this.ghost.list.some((x) => x.bank === i);
      g.globalAlpha = dim ? 0.3 : 1;

      if (fall >= 0) this.unravel(g, i, s, sheet, fall);
      else {
        const turn = motion ? T * (stressed ? 0.35 : 0.07) * (i % 2 ? -1 : 1) : i;
        g.save();
        g.translate(p.x, p.y);
        g.scale(1 + bounce, 1 - bounce * 0.6);
        // a paper disc so cables pass under the rosette
        g.fillStyle = PAPER; g.beginPath(); g.arc(0, 0, sheet.size * 0.43, 0, TAU); g.fill();
        const half = sheet.size / 2;
        if (stressed) {
          const wob = motion ? Math.sin(T * 7 + i) : 1, off = 2.5 + Math.abs(wob) * 2.5 + Math.abs(jolt) * 6;
          g.rotate(motion ? Math.sin(T * 3.1 + i) * 0.07 : 0);
          g.scale(1 + wob * 0.025, 1 - wob * 0.025);
          g.save(); g.translate(off, -off * 0.5); g.rotate(turn + 0.05); g.drawImage(sheet.red, -half, -half, sheet.size, sheet.size); g.restore();
          g.globalAlpha *= 0.55;
          g.rotate(turn); g.drawImage(sheet.ink, -half, -half, sheet.size, sheet.size);
        } else {
          g.rotate(turn); g.drawImage(Math.abs(jolt) > 0.15 ? sheet.red : sheet.ink, -half, -half, sheet.size, sheet.size);
        }
        g.restore();
      }
      g.globalAlpha = dim ? 0.3 : 1;
      this.queue(g, s, i);
      this.label(g, s, i, sheet.size, fall);
      if (b.pledged && !b.dead) this.seal(g, p.x + sheet.size * 0.34, p.y - sheet.size * 0.34, s.vault >= s.banks.reduce((n, x) => n + (x.pledged && !x.dead ? x.deposits : 0), 0));
      g.globalAlpha = 1;
    });

    // coins in flight
    for (const f of this.flights) {
      const q = (T - f.T) / 0.55;
      if (q < 0 || q >= 1 || !motion) continue;
      const a = this.vaultAt(), b = this.spots[f.bank], e = ease(q);
      coin(g, a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - Math.sin(q * Math.PI) * 110, 14, q * 14);
      if (q + dt / 0.55 >= 1) { this.sound.coin(); this.kick[f.bank] = 1; }
    }

    // the shadow of what would follow
    if (this.ghost) {
      const gh = this.ghost, from = this.spots[gh.bank];
      for (const x of gh.list) {
        const p = this.spots[x.bank], r = this.R * 1.05;
        g.save(); g.beginPath(); g.arc(p.x + 7, p.y + 9, r, 0, TAU); g.clip();
        g.strokeStyle = 'rgba(42,18,64,.7)'; g.lineWidth = 1.2;
        g.beginPath(); for (let d = -r * 2; d < r * 2; d += 5) { g.moveTo(p.x + d - r, p.y + r + 12); g.lineTo(p.x + d + r, p.y - r); } g.stroke();
        g.restore();
        badge(g, p.x + this.R * 0.9, p.y - this.R * 0.9, String(x.after), INK);
      }
      g.strokeStyle = INK; g.lineWidth = 1.5; g.setLineDash([3, 5]); g.beginPath(); g.arc(from.x, from.y, this.R * 1.3, 0, TAU); g.stroke(); g.setLineDash([]);
    }
  }

  /** The balance sheet as it was just before a bank fell. */
  private before(T: number): State {
    let s = this.history[0].s;
    for (const h of this.history) { if (h.T >= T) break; s = h.s; }
    return s;
  }

  /** Line by line the rosette comes apart, and each thread whips along a loan to the bank that made it. */
  private unravel(g: CanvasRenderingContext2D, i: number, s: State, art: Art, fall: number) {
    const p = this.spots[i], closed = s.banks[i].dead === 'closed';
    const lenders: number[] = [];
    s.loans.forEach((l, k) => { if (!l.cut && l.borrower === i) lenders.push(k); });
    // what is left: a cancelled stamp, punched through
    const gone = clamp((fall - 0.5) * 1.6);
    if (gone > 0) {
      g.save(); g.globalAlpha *= gone;
      g.strokeStyle = INK; g.lineWidth = 0.8; g.setLineDash([2, 3]);
      g.beginPath(); g.arc(p.x, p.y, this.R * 0.8, 0, TAU); g.stroke(); g.setLineDash([]);
      g.fillStyle = closed ? GREEN : CRIMSON;
      for (let k = 0; k < 40; k++) {
        const x = ((k % 10) - 4.5) * this.R * 0.13, y = (Math.floor(k / 10) - 1.5) * this.R * 0.13 - x * 0.22;
        g.beginPath(); g.arc(p.x + x, p.y + y, this.R * 0.033, 0, TAU); g.fill();
      }
      g.restore();
    }
    if (fall > 2.2 || !this.motion) return;
    const n = art.strands.length;
    for (let j = 0; j < n; j++) {
      const st = art.strands[n - 1 - j], pts = st.pts, m = pts.length / 2;
      const delay = (j / n) * 0.75;
      const k = lenders.length ? lenders[j % lenders.length] : -1;
      g.strokeStyle = closed ? GREEN : fall > 0.02 ? CRIMSON : st.color;
      g.lineWidth = st.width * 1.25;
      g.beginPath();
      let pen = false;
      for (let q = 0; q < m; q += 3) {
        const u = q / (m - 1);
        const local = clamp((fall - delay * 0.55 - u * 0.4) / 0.55);
        let x = p.x + pts[q * 2], y = p.y + pts[q * 2 + 1];
        if (local >= 1) { pen = false; continue; }
        if (local > 0) {
          const lift = clamp(local * 3.5), e = ease(local);
          let tx: number, ty: number;
          if (k >= 0) {
            // travel the cable backwards, from the borrower to the lender, cracking like a whip
            const c = this.cable(k, 1 - e), c2 = this.cable(k, Math.max(0, 0.96 - e));
            const dx = c2.x - c.x, dy = c2.y - c.y, len = Math.max(Math.hypot(dx, dy), 1e-4);
            const wave = Math.sin(local * 17 - u * 6 + j * 0.9) * Math.sin(local * Math.PI) * this.R * 0.55;
            tx = c.x - (dy / len) * wave; ty = c.y + (dx / len) * wave;
          } else {
            tx = x + Math.cos(u * 9 + j) * this.R * local; ty = y + local * local * this.R * 3;
          }
          x += (tx - x) * lift; y += (ty - y) * lift;
        }
        if (pen) g.lineTo(x, y); else g.moveTo(x, y);
        pen = true;
      }
      g.stroke();
    }
  }

  private label(g: CanvasRenderingContext2D, s: State, i: number, size: number, fall: number) {
    const b = s.banks[i], p = this.spots[i], low = p.y + Math.min(size / 2, this.R * 1.25) + (this.phone ? 8 : 12);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${this.phone ? 13 : 17}px ${this.serif}`;
    plate(g, b.name, p.x, low, fall >= 0 ? CRIMSON : INK);
    if (fall >= 0) { g.fillStyle = b.dead === 'closed' ? GREEN : CRIMSON; const w = g.measureText(b.name).width; g.fillRect(p.x - w / 2 - 2, low, w + 4, 1.5); }
    g.font = `${this.phone ? 10 : 11.5}px ${this.mono}`;
    const y = low + (this.phone ? 14 : 18);
    if (b.dead) {
      if (fall >= 0.6) plate(g, b.dead === 'closed' ? 'closed' : b.dead === 'liquidity' ? 'no cash' : 'no capital', p.x, y, b.dead === 'closed' ? GREEN : CRIMSON);
      return;
    }
    const a = this.phone ? `${fmt(b.capital)}` : `capital ${fmt(b.capital)}`, c = this.phone ? `${fmt(b.cash)}` : `cash ${fmt(b.cash)}`;
    const wa = g.measureText(a).width, wc = g.measureText(c).width, gap = 9, x = p.x - (wa + wc + gap) / 2;
    g.fillStyle = PAPER; g.fillRect(x - 4, y - 8, wa + wc + gap + 8, 16);
    g.textAlign = 'left';
    g.fillStyle = b.capital < 6 ? CRIMSON : INK; g.fillText(a, x, y);
    g.fillStyle = b.cash < b.drain && this.queuedAt[i] >= 0 ? CRIMSON : GREEN; g.fillText(c, x + wa + gap, y);
    let due = 0;
    for (const l of s.loans) {
      const o = s.banks[l.borrower], d = this.deaths[l.borrower];
      if (!l.cut && l.lender === i && o.dead && !o.paid && this.T > d + HIT) due += l.amount * (1 - (o.dead === 'closed' ? ORDERLY : RECOVERY));
    }
    if (due) plate(g, `loses ${fmt(due)} next`, p.x, y + 15, CRIMSON);
  }

  serif = 'Georgia, serif';
  mono = 'ui-monospace, monospace';

  /** Depositors, drawn small: they queue outside, away from the middle of the sheet. */
  private queue(g: CanvasRenderingContext2D, s: State, i: number) {
    const b = s.banks[i], since = this.queuedAt[i];
    if (b.dead || since < 0 || this.T < since || b.deposits <= 0) return;
    const p = this.spots[i], n = Math.min(12, Math.ceil(b.deposits / 5)), k = this.phone ? 0.75 : 1;
    const dir = p.x < this.w / 2 ? -1 : 1, T = this.T;
    g.strokeStyle = INK; g.lineWidth = 1.1; g.fillStyle = PAPER;
    for (let q = 0; q < n; q++) {
      // they walk up one after another, then shuffle forward
      const come = ease(clamp((T - since - q * 0.09) / 0.6));
      if (!come) continue;
      const room = dir < 0 ? p.x - 16 : this.w - p.x - 16;
      const step = Math.min(13 * k, Math.max(6, (room - this.R * 0.9) / 7));
      const col = Math.min(q, 6), row = q > 6 ? 1 : 0;
      const x = p.x + dir * (this.R * 0.95 + (q - row * 7) * step + (1 - come) * 60);
      const y = p.y - this.R * 0.35 + row * 24 * k + Math.sin(col * 0.9) * 3 + (this.motion ? Math.sin(T * 5 + q * 1.7) * 1.4 : 0);
      g.globalAlpha = come;
      g.beginPath(); g.arc(x, y - 8 * k, 3 * k, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x - 4 * k, y + 4 * k); g.quadraticCurveTo(x - 4 * k, y - 4 * k, x, y - 4 * k); g.quadraticCurveTo(x + 4 * k, y - 4 * k, x + 4 * k, y + 4 * k);
      g.moveTo(x - 2 * k, y + 4 * k); g.lineTo(x - 2 * k, y + 10 * k); g.moveTo(x + 2 * k, y + 4 * k); g.lineTo(x + 2 * k, y + 10 * k); g.stroke();
    }
    g.globalAlpha = 1;
  }

  private seal(g: CanvasRenderingContext2D, x: number, y: number, ok: boolean) {
    g.strokeStyle = ok ? GREEN : CRIMSON; g.fillStyle = PAPER; g.lineWidth = 1.2;
    g.beginPath();
    for (let i = 0; i <= 120; i++) { const t = (i / 120) * TAU, r = 14 + Math.sin(t * 16) * 2; if (i) g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); else g.moveTo(x + r, y); }
    g.fill(); g.stroke();
    g.beginPath();
    if (ok) { g.moveTo(x - 5, y); g.lineTo(x - 1, y + 4); g.lineTo(x + 6, y - 5); }
    else { g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); }
    g.lineWidth = 2; g.stroke();
  }

  vaultAt(): Pt { return this.phone ? { x: 62, y: this.h - 158 } : { x: 96, y: this.h - 96 }; }

  private vault(g: CanvasRenderingContext2D, s: State) {
    if (this.mode === 'attract') return;
    const p = this.vaultAt(), n = Math.max(0, Math.ceil(s.vault / 5));
    for (let k = 0; k < Math.min(n, 24); k++) {
      const col = Math.floor(k / 6), lvl = k % 6;
      const x = p.x - 30 + col * (this.phone ? 23 : 32), y = p.y + 14 - lvl * 7;
      g.fillStyle = PAPER; g.strokeStyle = OCHRE; g.lineWidth = 1;
      g.beginPath(); g.ellipse(x, y, this.phone ? 11 : 15, 6.5, 0, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(x, y - 2, this.phone ? 7 : 10, 3.5, 0, 0, TAU); g.stroke();
    }
  }

  /** The loupe: the same plate drawn again four times larger, with the microtext that is too small to read without it. */
  private lens(g: CanvasRenderingContext2D, s: State, p: Pt) {
    const r = this.phone ? 78 : 112, k = 4, cy = this.phone ? p.y - r - 20 : p.y;
    g.save();
    g.beginPath(); g.arc(p.x, cy, r, 0, TAU); g.clip();
    g.fillStyle = PAPER; g.fillRect(p.x - r, cy - r, r * 2, r * 2);
    g.translate(p.x, cy); g.scale(k, k); g.translate(-p.x, -p.y);
    g.lineWidth = 0.15; g.strokeStyle = INK;
    s.loans.forEach((l, n) => {
      if (l.cut) return;
      const mid = this.cable(n, 0.5);
      for (let j = -3; j <= 3; j++) { g.beginPath(); for (let i = 0; i <= 80; i++) { const c = this.cable(n, i / 80); const o = j * 0.9 + Math.sin(i * 1.7 + j) * 0.5; if (i) g.lineTo(c.x + o, c.y + o); else g.moveTo(c.x + o, c.y + o); } g.stroke(); }
      g.fillStyle = INK; g.font = `2.6px ${this.mono}`; g.textAlign = 'center';
      g.fillText(`${s.banks[l.lender].name} lent ${s.banks[l.borrower].name} ${l.amount}`, mid.x, mid.y + 6);
    });
    s.banks.forEach((b, i) => {
      if (b.dead) return;
      const c = this.spots[i], art = this.rosette(i, s);
      if (Math.hypot(c.x - p.x, c.y - p.y) > art.size) return;
      g.save(); g.translate(c.x, c.y);
      for (const st of art.strands) stroke(g, st.pts, st.color, st.width * 0.35);
      const text = `capital ${fmt(b.capital)} · cash ${fmt(b.cash)} · lent ${exposure(s, i)} · deposits ${b.deposits} · ${b.name} · `;
      g.fillStyle = INK; g.font = `2.6px ${this.mono}`; g.textAlign = 'center';
      // written in the bare gaps between the rings, and round the rim
      for (const radius of [...art.gaps, art.size / 2 - 1]) {
        const count = Math.floor((TAU * radius) / 1.75);
        for (let q = 0; q < count; q++) { g.save(); g.rotate((q / count) * TAU); g.fillText(text[q % text.length], 0, -radius); g.restore(); }
      }
      g.restore();
    });
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(p.x, cy, r, 0, TAU); g.stroke();
    g.lineWidth = 0.6;
    g.beginPath(); for (let i = 0; i <= 360; i++) { const t = (i / 360) * TAU, q = r + 6 + Math.sin(t * 60) * 3; if (i) g.lineTo(p.x + Math.cos(t) * q, cy + Math.sin(t) * q); else g.moveTo(p.x + q, cy); } g.stroke();
  }

  cost(a: Action) { return cost(this.state, a); }
}

const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('-', '−');

function stroke(g: CanvasRenderingContext2D, pts: Float32Array, color: string, width: number) {
  g.strokeStyle = color; g.lineWidth = width;
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
}
function plate(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) {
  const w = g.measureText(text).width;
  g.textAlign = 'center';
  g.fillStyle = PAPER; g.fillRect(x - w / 2 - 4, y - 8, w + 8, 16);
  g.fillStyle = color; g.fillText(text, x, y);
}
function badge(g: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) {
  g.fillStyle = color; g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill();
  g.fillStyle = PAPER; g.font = '600 12px ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 0.5);
}
function coin(g: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number) {
  const sx = 0.25 + 0.75 * Math.abs(Math.cos(spin));
  g.save(); g.translate(x, y); g.scale(sx, 1);
  g.fillStyle = PAPER; g.strokeStyle = OCHRE; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke();
  g.lineWidth = 0.7;
  for (let j = 0; j < 4; j++) { g.beginPath(); for (let i = 0; i <= 80; i++) { const t = (i / 80) * TAU, q = r * (0.55 + 0.2 * Math.sin(9 * t + j * 1.5)); if (i) g.lineTo(Math.cos(t) * q, Math.sin(t) * q); else g.moveTo(q, 0); } g.stroke(); }
  g.restore();
}
const side = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const crosses = (a: Pt, b: Pt, c: Pt, d: Pt) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
