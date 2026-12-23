/** The poster: one canvas, one clock. Sets the type, runs the behaviour, answers the hand, and writes files. */
import { FACES, LOOPS, FORMATS, THEMES, two, type State } from './logic';
import { FIT, FX, breathe, clamp, type Draw, type Grab, type Letter, type Pointer, type Scene } from './fx';
import { makeBody, step, type Body, type Hold } from './sim';
import { Press, type Traced } from './type';

export interface Events {
  /** a change made on the poster or by the tour */
  change(p: Partial<State>): void;
  /** a tap on the poster: bring up the keyboard */
  write(): void;
  touched(): void;
}
interface Pull extends Grab { vx: number; vy: number; held: boolean }
type RGB = [number, number, number];

const TAU = Math.PI * 2, RES = 420, THUMB_RES = 140, LOOP = 5;
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const palette = (i: number): RGB[] => [rgb(THEMES[i].ink), rgb(THEMES[i].acc), rgb(THEMES[i].paper)];
export const rateOf = (speed: number) => 0.07 + speed * 0.55;

export function paint(ctx: CanvasRenderingContext2D, draws: Draw[], colors: string[]) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const d of draws) {
    if (d.a <= 0.004) continue;
    ctx.globalAlpha = Math.min(1, d.a);
    ctx.fillStyle = ctx.strokeStyle = colors[d.c];
    ctx.beginPath();
    if (d.k === 'poly') {
      for (const p of d.p) {
        ctx.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
        ctx.closePath();
      }
      if (d.line) { ctx.lineWidth = d.line; ctx.stroke(); }
      else { ctx.fill(); if (d.seam) { ctx.lineWidth = 0.7; ctx.stroke(); } }
    } else if (d.k === 'dots') {
      for (let i = 0; i < d.d.length; i += 3) { ctx.moveTo(d.d[i] + d.d[i + 2], d.d[i + 1]); ctx.arc(d.d[i], d.d[i + 1], d.d[i + 2], 0, TAU); }
      ctx.fill();
    } else {
      for (let i = 0; i < d.d.length; i += 4) { ctx.moveTo(d.d[i], d.d[i + 1]); ctx.lineTo(d.d[i + 2], d.d[i + 3]); }
      ctx.lineWidth = d.w; ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function svg(draws: Draw[], colors: string[], W: number, H: number): string {
  const n = (v: number) => +v.toFixed(1);
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(W)} ${n(H)}" width="${n(W)}" height="${n(H)}"><rect width="100%" height="100%" fill="${colors[2]}"/>`];
  for (const d of draws) {
    if (d.a <= 0.004) continue;
    const col = colors[d.c], a = d.a < 1 ? ` opacity="${d.a.toFixed(2)}"` : '';
    if (d.k === 'poly') {
      const path = d.p.map((p) => { let s = `M${n(p[0])} ${n(p[1])}L`; for (let i = 2; i < p.length; i += 2) s += `${n(p[i])} ${n(p[i + 1])} `; return `${s}Z`; }).join('');
      out.push(d.line ? `<path d="${path}" fill="none" stroke="${col}" stroke-width="${n(d.line)}" stroke-linejoin="round"${a}/>` : `<path d="${path}" fill="${col}"${d.seam ? ` stroke="${col}" stroke-width="0.7"` : ''}${a}/>`);
    } else if (d.k === 'dots') {
      let s = '';
      for (let i = 0; i < d.d.length; i += 3) { const r = n(d.d[i + 2]); s += `<circle cx="${n(d.d[i])}" cy="${n(d.d[i + 1])}" r="${r}"/>`; }
      out.push(`<g fill="${col}"${a}>${s}</g>`);
    } else {
      let s = '';
      for (let i = 0; i < d.d.length; i += 4) s += `M${n(d.d[i])} ${n(d.d[i + 1])}L${n(d.d[i + 2])} ${n(d.d[i + 3])}`;
      out.push(`<path d="${s}" stroke="${col}" stroke-width="${n(d.w)}" stroke-linecap="round"${a}/>`);
    }
  }
  return out.join('') + '</svg>';
}

const save = (blob: Blob, name: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

export class Engine {
  private ctx: CanvasRenderingContext2D;
  private press: Press;
  private s: State;
  private ev: Events;
  private still: boolean;
  private raf = 0;
  private dirty = true;
  private off: (() => void)[] = [];

  /** canvas size and the poster rectangle inside it, CSS pixels */
  private cw = 0; private ch = 0; private dpr = 1;
  private box = { x: 0, y: 0, w: 1, h: 1 };
  private dock = 190;

  private now = 0; private u = 0;
  private cur: number; private m = 0; private mv = 0; private face: number;
  private size = 0;
  private born: number[] = [];
  private colors: RGB[];
  private ready = false;
  private last: Letter[] = [];
  private draws: Draw[] = [];
  private paintedLetters = new Map<number, Traced>();

  private ptr: Pointer | null = null;
  private drag: { mode: 'gesture' | 'body' | 'pull' | 'idle'; x: number; y: number; a: number; s: number; moved: boolean; id: number } | null = null;
  private bodies = new Map<string, Body>();
  private hold: Hold | null = null;
  private pulls: Pull[] = [];
  private nextPluck = 2;

  private anatomyOn = false;
  private touched = false;
  private tourAt = 6;

  private audio: { ctx: AudioContext; stream: MediaStream; an: AnalyserNode; buf: Float32Array<ArrayBuffer> } | null = null;
  private level = 0;
  private beat = 0; private beatAt = 0;

  private rec: { canvas: HTMLCanvasElement; t: number; u0: number; k: number } | null = null;

  private thumbs: { el: HTMLCanvasElement; b: number; hot: boolean; stale: boolean }[] = [];
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, families: string[], state: State, still: boolean, fresh: boolean, ev: Events) {
    this.canvas = canvas; this.ev = ev; this.s = state; this.still = still; this.cur = state.b; this.face = state.face;
    this.touched = !fresh;
    this.ctx = canvas.getContext('2d')!;
    this.press = new Press(canvas.parentElement!, families);
    this.colors = palette(state.theme);
    void this.press.load(state.face, state.text).finally(() => { this.ready = true; this.dirty = true; this.thumbs.forEach((t) => (t.stale = true)); this.born = [...state.text].map((_, i) => this.now + 0.15 + i * 0.14); });

    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void) => { canvas.addEventListener(t, f); this.off.push(() => canvas.removeEventListener(t, f)); };
    on('pointerdown', (e) => this.down(e));
    on('pointermove', (e) => this.move(e));
    on('pointerup', (e) => this.up(e, true));
    on('pointercancel', (e) => this.up(e, false));
    on('pointerleave', () => { if (!this.drag) { this.ptr = null; this.dirty = true; } });
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(canvas);
    this.off.push(() => ro.disconnect());
    this.resize();
    let then = performance.now();
    const tick = (t: number) => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (t - then) / 1000);
      then = t;
      if (!document.hidden && this.ready) this.frame(dt);
    };
    this.raf = requestAnimationFrame(tick);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.off.forEach((f) => f());
    this.stopMic();
    this.rec = null;
    this.press.dispose();
  }

  // ---------- what the page tells the engine ----------
  set(next: State) {
    const prev = this.s;
    this.s = next; this.dirty = true;
    if (next.face !== prev.face) void this.press.load(next.face, next.text).finally(() => { this.face = this.s.face; this.size = 0; this.bodies.clear(); this.dirty = true; });
    if (next.text !== prev.text) {
      const a = [...prev.text], b = [...next.text];
      this.born = b.map((c, i) => (a[i] === c ? this.born[i] ?? 0 : this.now));
      void this.press.load(next.face, next.text).finally(() => (this.dirty = true));
    }
    if (next.theme !== prev.theme) this.thumbs.forEach((t) => (t.stale = true));
  }
  setStill(v: boolean) { this.still = v; this.dirty = true; }
  setDock(px: number) { this.dock = px; this.size = 0; this.dirty = true; }
  interact() { if (!this.touched) { this.touched = true; this.ev.touched(); } }
  anatomy(v: boolean) { this.anatomyOn = v; this.dirty = true; }

  addThumb(el: HTMLCanvasElement, b: number) {
    const t = { el, b, hot: false, stale: true };
    this.thumbs.push(t);
    const over = () => (t.hot = true), out = () => { t.hot = false; t.stale = true; };
    const btn = el.parentElement!;
    const evs = [['pointerenter', over], ['focus', over], ['pointerleave', out], ['blur', out]] as const;
    evs.forEach(([n, f]) => btn.addEventListener(n, f));
    return () => { evs.forEach(([n, f]) => btn.removeEventListener(n, f)); this.thumbs = this.thumbs.filter((x) => x !== t); };
  }

  async startMic(): Promise<boolean> {
    if (this.audio) return true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext(), an = ctx.createAnalyser();
      an.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(an); // analysed only, never played or sent
      this.audio = { ctx, stream, an, buf: new Float32Array(an.fftSize) };
      return true;
    } catch { return false; }
  }
  stopMic() {
    if (!this.audio) return;
    this.audio.stream.getTracks().forEach((t) => t.stop());
    void this.audio.ctx.close();
    this.audio = null; this.level = 0;
  }
  setTempo(bpm: number) { this.beat = bpm; this.beatAt = this.now; }

  // ---------- the hand ----------
  private at(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left - this.box.x, y: e.clientY - r.top - this.box.y };
  }
  private down(e: PointerEvent) {
    if (this.drag || e.button > 0) return;
    this.interact();
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.at(e);
    this.ptr = { ...p, vx: 0, vy: 0 };
    let mode: 'gesture' | 'body' | 'pull' = 'gesture';
    if (this.cur === 2) {
      let best: Body | null = null, bd = 30 ** 2, lx = 0, ly = 0;
      for (const b of this.bodies.values()) for (let i = 0; i < b.wx.length; i += 2) {
        const d = (b.wx[i] - p.x) ** 2 + (b.wx[i + 1] - p.y) ** 2 - b.r ** 2;
        if (d < bd) { bd = d; best = b; const c = Math.cos(b.a), s = Math.sin(b.a), dx = p.x - b.x, dy = p.y - b.y; lx = dx * c + dy * s; ly = -dx * s + dy * c; }
      }
      if (best) { this.hold = { b: best, lx, ly, x: p.x, y: p.y }; mode = 'body'; }
    } else if (this.cur === 3 && this.last.some((l) => p.x >= l.x + l.g.box[0] * l.s - 8 && p.x <= l.x + l.g.box[2] * l.s + 8 && p.y >= l.y + l.g.box[1] * l.s - 8 && p.y <= l.y + l.g.box[3] * l.s + 8)) {
      this.pulls.push({ x: p.x, y: p.y, dx: 0, dy: 0, vx: 0, vy: 0, held: true });
      mode = 'pull';
    } else if (this.cur === 7) this.u = Math.floor(this.u) + 1;
    this.drag = { mode, x: p.x, y: p.y, a: this.s.amount, s: this.s.speed, moved: false, id: e.pointerId };
    this.dirty = true;
  }
  private move(e: PointerEvent) {
    const p = this.at(e), o = this.ptr;
    this.ptr = { ...p, vx: o ? p.x - o.x : 0, vy: o ? p.y - o.y : 0 };
    this.dirty = true;
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) > 8) d.moved = true;
    if (d.mode === 'body' && this.hold) { this.hold.x = p.x; this.hold.y = p.y; }
    else if (d.mode === 'pull') { const g = this.pulls[this.pulls.length - 1]; if (g) { g.dx = p.x - d.x; g.dy = p.y - d.y; } }
    else if (d.moved) this.ev.change({ amount: two(d.a - ((p.y - d.y) / this.box.h) * 1.6), speed: two(d.s + ((p.x - d.x) / this.box.w) * 1.4) });
  }
  private up(e: PointerEvent, ok: boolean) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (d.mode === 'pull') { const g = this.pulls[this.pulls.length - 1]; if (g) g.held = false; }
    this.hold = null; this.drag = null;
    if (e.pointerType === 'touch') this.ptr = null;
    if (ok && !d.moved) this.ev.write();
    this.dirty = true;
  }

  // ---------- setting the type ----------
  private resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cw = r.width; this.ch = r.height;
    this.canvas.width = Math.round(r.width * this.dpr); this.canvas.height = Math.round(r.height * this.dpr);
    this.size = 0; this.dirty = true;
    this.bodies.clear();
  }
  private place() {
    const ratio = FORMATS[this.s.format][1];
    if (!ratio) { this.box = { x: 0, y: 0, w: this.cw, h: this.ch }; return; }
    const top = 54, availH = Math.max(120, this.ch - top - this.dock), availW = this.cw - 32;
    const w = Math.min(availW, availH * ratio), h = w / ratio;
    this.box = { x: (this.cw - w) / 2, y: top + (availH - h) / 2, w, h };
  }
  /** top and bottom kept clear for the controls when the poster is the whole screen */
  private inset() { return FORMATS[this.s.format][1] ? this.box.h * 0.04 : Math.min(this.dock * 0.82, this.box.h * 0.24); }

  private layout(amt: number, m: number, res: number, budget: boolean): Letter[] {
    const s = this.s, face = FACES[this.face], W = this.box.w, H = this.box.h;
    const quiet = /^(quiet|shh+|hush|whisper)$/i.test(s.text.trim());
    const [A, B] = face.axes;
    // a tall poster asks for condensed letters
    const tall = W / H < 0.8 && B.tag === 'wdth';
    let restA: number = A.rest, restB: number = B.rest;
    if (tall) restB = B.lo + (B.rest - B.lo) * 0.28;
    if (quiet) restA = A.tag === 'YEAR' ? A.hi : A.lo + (A.hi - A.lo) * 0.14;
    const rest = (ch: string) => this.press.glyph(this.face, ch, restA, restB, res);

    const text = s.text.length ? s.text : ' ';
    const hard = text.split('\n').slice(0, 5);
    const run = (w: string[]) => { let k = 0; return w.map((c, i) => (k = i && c.toLowerCase() === w[i - 1].toLowerCase() && /\S/.test(c) ? k + 1 : 0)).map((k) => 1 + Math.min(k, 6) * 0.075); };
    const widthOf = (line: string) => {
      const c = [...line], grow = run(c);
      return c.reduce((t, ch, i) => t + rest(ch).adv * grow[i] + (i ? this.press.pair(this.face, c[i - 1], ch) : 0), 0);
    };
    // try the words on one to four lines and keep whichever sets largest
    const words = text.split(' ').filter(Boolean);
    const options: string[][] = [hard];
    if (hard.length === 1) for (let k = 2; k <= Math.min(4, words.length); k++) {
      const lines: string[] = [], per = text.length / k;
      let line = '';
      for (const w of words) {
        if (line && lines.length < k - 1 && line.length + w.length / 2 > per) { lines.push(line); line = w; }
        else line = line ? `${line} ${w}` : w;
      }
      options.push([...lines, line]);
    }
    const [fw, fh] = FIT[this.cur], inset = this.inset(), safeH = H - inset * 2;
    const lead = 0.88;
    let lines = hard, best = 0;
    for (const o of options) {
      const wide = Math.max(...o.map(widthOf), 0.3);
      const size = Math.min((W * fw) / wide, (safeH * fh) / (o.length * s.repeat * lead + 0.1));
      if (size > best) { best = size; lines = o; }
    }
    if (quiet) best *= 0.42;
    this.size = this.size && !this.still ? this.size + (best - this.size) * 0.16 : best;
    if (Math.abs(best - this.size) > 0.3) this.dirty = true;
    const size = this.size;

    const out: Letter[] = [];
    const all = Array.from({ length: s.repeat }, () => lines).flat();
    const blockH = all.length * lead * size;
    let y = inset + (safeH - blockH) / 2 + size * 0.75, i = 0, traced = 0;
    const margin = (W * (1 - fw)) / 2;
    const t0 = performance.now();
    all.forEach((line, li) => {
      const chars = [...line], grow = run(chars), row: Letter[] = [];
      let x = 0;
      chars.forEach((ch, c) => {
        const idx = li % lines.length === li ? i : i % Math.max(1, [...text].length);
        let a = restA, b = restB;
        if (this.cur === 0 && m > 0.002) {
          const near = this.ptr ? Math.exp(-(((this.ptr.x - (margin + x + size * 0.25)) ** 2 + (this.ptr.y - (y - size * 0.3)) ** 2 * 0.4) / (size * size * 0.3))) : 0;
          const [ta, tb] = breathe(i, this.u, amt, near);
          const k = clamp(m);
          a = quantise(restA + (A.lo + (A.hi - A.lo) * ta - restA) * k, A.lo, A.hi, 18);
          b = quantise(restB + (B.lo + (B.hi - B.lo) * tb - restB) * k, B.lo, B.hi, 10);
          // tracing a new instance costs a few milliseconds, so only a couple a frame; the rest keep their last shape
          if (budget && !this.press.has(this.face, ch, a, b, res)) {
            const prev = this.paintedLetters.get(i);
            if (prev && prev.seed === ch.codePointAt(0) && (traced > 0 && performance.now() - t0 > 6)) { a = prev.values[0][1]; b = prev.values[1]?.[1] ?? a; }
            traced++;
          }
        }
        const g = this.press.glyph(this.face, ch, a, b, res);
        this.paintedLetters.set(i, g);
        const ls = size * grow[c];
        if (c) x += this.press.pair(this.face, chars[c - 1], ch) * size;
        row.push({ g, ch, i: idx, line: li, x, y, s: ls, sy: 1, axes: g.values.map(([t, v]) => `${t} ${+v.toFixed(t === 'CASL' ? 1 : 0)}`).join('  ') });
        x += g.adv * ls;
        i++;
      });
      const squeeze = Math.min(1, (W * 0.96) / Math.max(x, 1));
      const left = s.align === 0 ? margin : s.align === 2 ? W - margin - x * squeeze : (W - x * squeeze) / 2;
      for (const l of row) { l.x = left + l.x * squeeze; l.s *= squeeze; out.push(l); }
      y += lead * size;
    });

    // letters arrive one at a time and overshoot
    const shout = (text.match(/!/g)?.length ?? 0) * 0.012;
    return out.filter((l) => {
      if (shout && !this.still) { l.x += Math.sin(TAU * this.u * 13 + l.i * 2) * l.s * shout; l.y += Math.cos(TAU * this.u * 17 + l.i * 3) * l.s * shout; }
      if (this.still || this.rec) return l.ch !== ' ';
      const age = (this.now - (this.born[l.i] ?? 0)) / 0.5;
      if (age < 0) return false;
      if (age < 1) {
        const k = 1 + 2.7 * (age - 1) ** 3 + 1.7 * (age - 1) ** 2;
        l.y -= (1 - k) * l.s * 0.9;
        const grown = Math.max(0.05, 0.4 + 0.6 * k);
        l.x += (l.g.adv * l.s * (1 - grown)) / 2; l.s *= grown;
        this.dirty = true;
      }
      return l.ch !== ' ';
    });
  }

  // ---------- simulations ----------
  private fall(letters: Letter[], dt: number, amt: number) {
    const floor = this.box.h - (FORMATS[this.s.format][1] ? this.box.h * 0.02 : this.dock);
    const seen = new Set<string>();
    let added = false;
    letters.slice(0, 48).forEach((l, n) => {
      const key = `${n}${l.ch}`;
      seen.add(key);
      if (this.bodies.has(key)) { const b = this.bodies.get(key)!; b.hx = l.x + (l.g.adv * l.s) / 2; b.hy = l.y + ((l.g.box[1] + l.g.box[3]) / 2) * l.s; return; }
      const [x0, y0, x1, y1] = l.g.box, gap = 0.085, r = gap * l.s * 0.56;
      const cx = l.x + (l.g.adv * l.s) / 2, cy = l.y + ((y0 + y1) / 2) * l.s, circles: number[] = [];
      for (let y = y0 + gap / 2; y < y1; y += gap) for (let x = x0 + gap / 2; x < x1; x += gap) if (l.g.inside(x, y)) circles.push(l.x + x * l.s - cx, l.y + y * l.s - cy);
      if (!circles.length) circles.push(l.x + ((x0 + x1) / 2) * l.s - cx, 0);
      const b = makeBody(cx, cy, circles, r);
      b.vx = (this.box.w / 2 - cx) * 0.4 + Math.sin(n * 2.3) * 90; b.vy = -240 - (n % 3) * 260; b.w = Math.sin(n * 5.1 + 1) * 3.2;
      this.bodies.set(key, b);
      added = true;
    });
    for (const k of this.bodies.keys()) if (!seen.has(k)) this.bodies.delete(k);
    const list = [...this.bodies.values()];
    if (this.ptr && !this.drag) for (const b of list) {
      const dx = b.x - this.ptr.x, dy = b.y - this.ptr.y, d = Math.max(Math.hypot(dx, dy), 1);
      if (d < b.reach) { b.vx += this.ptr.vx * 6 + (dx / d) * 14; b.vy += this.ptr.vy * 6 + (dy / d) * 14; }
    }
    const g = 500 + amt * 3200, e = 0.1 + amt * 0.35;
    if (this.still) { if (added) for (let k = 0; k < 220; k++) step(list, 1 / 60, this.box.w, floor, g, 0, null); if (this.hold) step(list, dt, this.box.w, floor, g, 0, this.hold); }
    else step(list, dt * (0.45 + this.s.speed * 1.4), this.box.w, floor, g, e, this.hold);
    const m = clamp(this.m, 0, 1);
    letters.forEach((l, n) => {
      const b = this.bodies.get(`${n}${l.ch}`);
      if (!b) return;
      const a = b.a - TAU * Math.round(b.a / TAU);
      // turn about where the letter was set, then carry it to where the body is
      l.turn = { a: (m > 0.98 ? b.a : a * m), ox: b.hx, oy: b.hy, dx: (b.x - b.hx) * m, dy: (b.y - b.hy) * m };
    });
  }

  private springs(letters: Letter[], dt: number) {
    if (!this.still && !this.drag && letters.length && (!this.touched || this.rec) && this.now > this.nextPluck) {
      const l = letters[Math.floor(Math.abs(Math.sin(this.now * 13.7)) * letters.length)];
      this.pulls.push({ x: l.x + (l.g.adv * l.s) / 2, y: l.y - l.s * 0.4, dx: Math.sin(this.now * 5) * l.s * 0.7, dy: -l.s * 0.5, vx: 0, vy: 0, held: false });
      this.nextPluck = this.now + 1.3;
    }
    this.pulls = this.pulls.filter((g) => {
      if (g.held) return true;
      if (this.still) return false;
      const h = Math.min(dt, 0.033) * (0.6 + this.s.speed);
      g.vx += (-260 * g.dx - 6 * g.vx) * h; g.vy += (-260 * g.dy - 6 * g.vy) * h;
      g.dx += g.vx * h; g.dy += g.vy * h;
      return Math.abs(g.dx) + Math.abs(g.dy) > 0.6 || Math.abs(g.vx) + Math.abs(g.vy) > 4;
    });
  }

  // ---------- the frame ----------
  private frame(dt: number) {
    this.now += dt;
    const s = this.s;
    if (this.audio) {
      this.audio.an.getFloatTimeDomainData(this.audio.buf);
      let sum = 0;
      for (const v of this.audio.buf) sum += v * v;
      const loud = clamp(Math.sqrt(sum / this.audio.buf.length) * 6);
      this.level += (loud - this.level) * (loud > this.level ? 0.5 : 0.08);
    }
    const pulse = this.beat && !this.still ? Math.exp(-(((this.now - this.beatAt) * this.beat) / 60 % 1) * 5) : 0;
    const amt = clamp(s.amount + this.level * 0.9 + pulse * 0.3);
    const rate = this.beat ? this.beat / 240 : rateOf(s.speed);

    if (this.rec) this.u = this.rec.u0 + this.rec.k * ((this.now - this.rec.t) / LOOP);
    else if (!this.still) this.u += dt * rate * (1 + this.level * 1.5);
    else this.u = 0.13;

    // left alone, it shows what it can do
    if (!this.touched && !this.still && !this.rec && this.now > this.tourAt) {
      const order = [0, 2, 6, 5, 7, 3, 9, 1, 8, 4], themes = [0, 5, 1, 2, 3, 0, 4, 1, 2, 3];
      const k = (order.indexOf(s.b) + 1) % order.length;
      this.tourAt = this.now + 6;
      this.ev.change({ b: order[k], theme: themes[k] });
    }

    // one behaviour lets go, the next takes hold
    const leaving = s.b !== this.cur;
    let target = leaving || this.anatomyOn ? 0 : 1;
    if (this.rec && !LOOPS[this.cur]) { const t = this.now - this.rec.t; target = t > LOOP - 1.2 ? 0 : 1; }
    if (this.still) { this.m = target; if (leaving) this.swap(); this.m = this.anatomyOn ? 0 : 1; }
    else if (!this.rec || !LOOPS[this.cur]) {
      const h = Math.min(dt, 0.033), k = target ? 150 : 320, c = target ? 17 : 34;
      this.mv += (k * (target - this.m) - c * this.mv) * h;
      this.m += this.mv * h;
      if (leaving && this.m < 0.03) this.swap();
    } else this.m = 1;

    let moving = !this.still || !!this.drag || !!this.audio;
    for (let i = 0; i < 3; i++) {
      const want = rgb([THEMES[s.theme].ink, THEMES[s.theme].acc, THEMES[s.theme].paper][i]);
      for (let c = 0; c < 3; c++) {
        const d = want[c] - this.colors[i][c];
        if (Math.abs(d) > 0.5) { this.colors[i][c] += this.still ? d : d * Math.min(1, dt * 11); moving = true; this.thumbs.forEach((t) => (t.stale = true)); } else this.colors[i][c] = want[c];
      }
    }
    this.drawThumbs();
    if (!moving && !this.dirty) return;
    this.dirty = false;

    this.place();
    const quiet = /^(quiet|shh+|hush|whisper)$/i.test(s.text.trim());
    const scene = this.scene(dt, quiet ? amt * 0.15 : amt, RES);
    this.draws = FX[this.cur](scene);
    this.render();
    if (this.rec) this.recordFrame();
  }

  private swap() {
    this.cur = this.s.b; this.pulls = []; this.hold = null; this.bodies.clear(); this.mv = Math.max(this.mv, 0); this.m = Math.max(0, this.m);
    this.nextPluck = this.now + 0.6;
  }

  private scene(dt: number, amt: number, res: number): Scene {
    const letters = this.layout(amt, this.m, res, res === RES);
    if (this.cur === 2) this.fall(letters, dt, amt);
    if (this.cur === 3) this.springs(letters, dt);
    this.last = letters;
    return { W: this.box.w, H: this.box.h, u: this.u, amt, m: this.m, ptr: this.rec ? null : this.ptr, letters, grabs: this.pulls };
  }

  private render() {
    const { ctx, dpr, box } = this, cols = this.colors.map(css);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = cols[2];
    ctx.fillRect(0, 0, this.cw, this.ch);
    const framed = FORMATS[this.s.format][1] > 0;
    if (framed) {
      // the mat round a fixed format: the same paper, a shade towards the ink, so the controls keep their contrast
      ctx.fillStyle = cols[0]; ctx.globalAlpha = 0.07; ctx.fillRect(0, 0, this.cw, this.ch); ctx.globalAlpha = 1;
      ctx.fillStyle = cols[2]; ctx.fillRect(box.x, box.y, box.w, box.h);
    }
    ctx.save();
    ctx.translate(box.x, box.y);
    if (framed) { ctx.beginPath(); ctx.rect(0, 0, box.w, box.h); ctx.clip(); }
    paint(ctx, this.draws, cols);
    if (this.anatomyOn) this.drawAnatomy(cols);
    if (this.gridUntil > this.now) this.drawGrid(cols);
    ctx.restore();
    this.canvas.dataset.b = `${this.cur}`;
  }

  private gridUntil = 0;
  showGrid() { this.gridUntil = this.now + 1.6; this.dirty = true; if (this.still) setTimeout(() => (this.dirty = true), 1700); }
  private drawGrid(cols: string[]) {
    const { ctx } = this, { w, h } = this.box, [fw] = FIT[this.cur], m = (w * (1 - fw)) / 2, n = w < 600 ? 4 : 12;
    ctx.strokeStyle = cols[1]; ctx.lineWidth = 1; ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const x = Math.round(m + ((w - 2 * m) * i) / n) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (const l of new Map(this.last.map((l) => [l.line, l])).values()) { ctx.moveTo(0, Math.round(l.y) + 0.5); ctx.lineTo(w, Math.round(l.y) + 0.5); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    this.dirty = true;
  }

  private drawAnatomy(cols: string[]) {
    const { ctx } = this, { w } = this.box, met = this.press.metrics(this.face), fam = this.press.families[0];
    const k = clamp(1 - this.m * 1.4);
    if (k <= 0) return;
    ctx.globalAlpha = k;
    ctx.font = `500 11px ${fam}`;
    ctx.lineWidth = 1;
    const label = (t: string, x: number, y: number, c = cols[0]) => {
      const tw = ctx.measureText(t).width;
      ctx.fillStyle = cols[2]; ctx.fillRect(x - 3, y - 9, tw + 6, 13);
      ctx.fillStyle = c; ctx.fillText(t, x, y + 1);
    };
    const lines = new Map<number, Letter>();
    this.last.forEach((l) => lines.has(l.line) || lines.set(l.line, l));
    for (const l of lines.values()) for (const [name, v] of [['ascender', met.asc], ['cap height', met.cap], ['x-height', met.x], ['baseline', 0], ['descender', -met.desc]] as const) {
      const y = Math.round(l.y - v * l.s) + 0.5;
      ctx.strokeStyle = cols[1]; ctx.setLineDash(v ? [5, 4] : []);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      if (name !== 'cap height' || Math.abs(met.cap - met.asc) * l.s > 14) label(`${name} ${Math.round(v * 1000)}`, name === 'cap height' ? 130 : 12, y - 3);
    }
    ctx.setLineDash([]);
    this.last.forEach((l, n) => {
      const g = l.g, top = l.y - met.asc * l.s - 8, bottom = l.y + met.desc * l.s + 4, x = l.x, x1 = l.x + g.adv * l.s;
      ctx.strokeStyle = cols[0];
      ctx.strokeRect(Math.round(x) + 0.5, top, Math.round(x1 - x), bottom - top);
      // side bearings, hatched
      for (const [a, b] of [[x, x + g.box[0] * l.s], [x + g.box[2] * l.s, x1]] as const) {
        ctx.save(); ctx.beginPath(); ctx.rect(Math.min(a, b), top, Math.abs(b - a), bottom - top); ctx.clip(); ctx.beginPath();
        for (let d = -(bottom - top); d < Math.abs(b - a); d += 6) { ctx.moveTo(Math.min(a, b) + d, bottom); ctx.lineTo(Math.min(a, b) + d + (bottom - top), top); }
        ctx.strokeStyle = cols[1]; ctx.stroke(); ctx.restore();
      }
      // the points of the outline
      ctx.fillStyle = cols[2]; ctx.strokeStyle = cols[1];
      for (const p of (g as Traced).nodes) for (let i = 0; i < p.length; i += 2) {
        const px = x + p[i] * l.s, py = l.y + p[i + 1] * l.s;
        ctx.fillRect(px - 2.5, py - 2.5, 5, 5); ctx.strokeRect(px - 2.5, py - 2.5, 5, 5);
      }
      if (g.adv * l.s > 54) {
        const under = bottom + 14 + (n % 2 && g.adv * l.s < 110 ? 28 : 0);
        (g as Traced).values.forEach(([t, v], j) => label(`${t} ${+v.toFixed(t === 'CASL' ? 1 : 0)}`, x + 4, under + j * 13));
        label(`${Math.round(g.box[0] * 1000)} | ${Math.round((g.adv - g.box[2]) * 1000)}`, x + 4, top - 4, cols[0]);
      }
    });
    ctx.globalAlpha = 1;
  }

  // ---------- the strip of behaviours: each name does what it says ----------
  private drawThumbs() {
    for (const t of this.thumbs) {
      const live = !this.still && (t.hot || t.b === this.s.b);
      const on = t.el.dataset.on === '1';
      if (!live && !t.stale && t.el.dataset.was === t.el.dataset.on) continue;
      t.stale = false; t.el.dataset.was = t.el.dataset.on;
      const w = t.el.clientWidth, h = t.el.clientHeight, d = this.dpr;
      if (!w) { t.stale = true; continue; }
      if (t.el.width !== Math.round(w * d)) { t.el.width = Math.round(w * d); t.el.height = Math.round(h * d); }
      const ctx = t.el.getContext('2d')!, name = t.el.dataset.name!;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const [A, B] = FACES[0].axes, u = live ? this.now * 0.45 : 0.14;
      let adv = 0;
      const glyphs = [...name].map((ch, i) => {
        const [ta, tb] = t.b === 0 ? breathe(i, u, 0.8, 0) : [0, 0];
        const g = this.press.glyph(0, ch, t.b === 0 ? quantise(A.lo + (A.hi - A.lo) * ta, A.lo, A.hi, 10) : A.rest, t.b === 0 ? quantise(60 + 60 * tb, B.lo, B.hi, 10) : 80, THUMB_RES);
        adv += g.adv;
        return g;
      });
      const size = Math.min((w * (t.b === 5 ? 0.5 : 0.82)) / adv, h * 0.62);
      let x = (w - adv * size) / 2;
      const letters: Letter[] = glyphs.map((g, i) => { const l = { g, ch: name[i], i, line: 0, x, y: h * 0.5 + size * 0.36, s: size, sy: 1, axes: '' }; x += g.adv * size; return l as Letter; });
      if (t.b === 2) letters.forEach((l, i) => {
        const bob = live ? Math.abs(Math.sin(this.now * 4 - i * 0.6)) * h * 0.2 : 0;
        l.turn = { a: Math.sin(i * 4.3) * 0.45, ox: l.x + (l.g.adv * size) / 2, oy: l.y - size * 0.3, dx: 0, dy: (i % 2 ? 0.12 : 0.2) * size - bob };
      });
      const last = letters[letters.length - 1];
      const ink = css(this.colors[on ? 2 : 0]), paperC = css(this.colors[on ? 0 : 2]);
      paint(ctx, FX[t.b]({ W: w, H: h, u, amt: t.b === 7 ? 0.45 : 0.6, m: t.b === 7 && !live ? 0.45 : t.b === 5 ? 0.6 : 1, ptr: null, letters, mini: true, grabs: t.b === 3 ? [{ x: last.x + size * 0.3, y: last.y - size * 0.5, dx: size * (0.5 + (live ? Math.sin(this.now * 7) * 0.4 : 0)), dy: -size * 0.3 }] : [] }), [ink, on ? ink : css(this.colors[1]), paperC]);
    }
  }

  // ---------- taking it away ----------
  /** The poster as it stands, with letters traced at print size. */
  private fine(): Draw[] {
    const keep = this.paintedLetters;
    this.paintedLetters = new Map();
    const draws = FX[this.cur](this.scene(0, clamp(this.s.amount), 1200));
    this.paintedLetters = keep;
    return draws;
  }
  private posterCanvas(scale: number, draws: Draw[], into?: HTMLCanvasElement) {
    const c = into ?? document.createElement('canvas');
    if (!into) { c.width = Math.round(this.box.w * scale); c.height = Math.round(this.box.h * scale); }
    const x = c.getContext('2d')!, cols = this.colors.map(css);
    x.setTransform(c.width / this.box.w, 0, 0, c.height / this.box.h, 0, 0);
    x.fillStyle = cols[2]; x.fillRect(0, 0, this.box.w, this.box.h);
    paint(x, draws, cols);
    return c;
  }
  png(): Promise<boolean> {
    const scale = Math.min(4, 8192 / Math.max(this.box.w, this.box.h));
    return new Promise((done) => this.posterCanvas(scale, this.fine()).toBlob((b) => { if (b) save(b, 'loud-letters.png'); done(!!b); }, 'image/png'));
  }
  svgFile() { save(new Blob([svg(this.fine(), this.colors.map(css), this.box.w, this.box.h)], { type: 'image/svg+xml' }), 'loud-letters.svg'); this.dirty = true; }

  /** Five seconds that end where they began. */
  video(done: (ok: boolean) => void) {
    if (this.rec) return;
    const type = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
    if (!type) return done(false);
    const k = 1440 / Math.max(this.box.w, this.box.h), canvas = document.createElement('canvas');
    canvas.width = Math.round((this.box.w * k) / 2) * 2; canvas.height = Math.round((this.box.h * k) / 2) * 2;
    this.posterCanvas(k, this.draws, canvas);
    const recorder = new MediaRecorder(canvas.captureStream(60), { mimeType: type, videoBitsPerSecond: 12_000_000 }), chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => { canvas.getContext('2d'); if (this.raf) { save(new Blob(chunks, { type }), `loud-letters.${type.includes('mp4') ? 'mp4' : 'webm'}`); done(true); } };
    if (!LOOPS[this.cur]) { this.bodies.clear(); this.pulls = []; this.m = this.mv = 0; this.nextPluck = this.now + 0.4; }
    else { this.m = 1; this.mv = 0; }
    const rate = rateOf(this.s.speed);
    this.rec = { canvas, t: this.now, u0: this.u, k: Math.max(1, Math.round(rate * LOOP)) };
    recorder.start();
    this.stopRec = () => { this.rec = null; recorder.stop(); };
  }
  private stopRec = () => {};
  private recordFrame() {
    const r = this.rec!;
    if (this.now - r.t >= LOOP) return this.stopRec();
    this.posterCanvas(1, this.draws, r.canvas);
  }
}

const quantise = (v: number, lo: number, hi: number, n: number) => (hi === lo ? lo : Math.round((lo + Math.round(((v - lo) / (hi - lo)) * n) * ((hi - lo) / n)) * 100) / 100);
