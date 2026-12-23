/** The cabinet: one canvas, twelve clocks, the gestures, and the handing over between them. */
import { crowd, dials, sand, tide } from './clocks-a';
import { dominoes, falling, sundial, words } from './clocks-b';
import { beads, gears, liar, sorter } from './clocks-c';
import { DARK, RED, TAU, Ticker, clamp, type Clock, type Env } from './kit';
import { read } from './logic';

export const SLUGS = ['crowd', 'gears', 'sand', 'dials', 'dominoes', 'tide', 'type', 'words', 'sort', 'sundial', 'beads', 'liar'] as const;
const MAKE = [crowd, gears, sand, dials, dominoes, tide, falling, words, sorter, sundial, beads, liar];
export interface View { index: number; sheet: boolean; h12: boolean; tick: boolean; cols: number; name: string; hint: string; ink: string; names: string[] }
interface Box { x: number; y: number; w: number; h: number }
const PARTS = 260, MS_PER_PX = 7200;

const mixBox = (a: Box, b: Box, q: number): Box => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, w: a.w + (b.w - a.w) * q, h: a.h + (b.h - a.h) * q });
const smooth = (q: number) => q * q * (3 - 2 * q);
/** PARTS points out of however many a clock has, ordered left to right so that pieces travel together. */
function pick(pts: number[]): [number, number][] {
  const n = pts.length / 2;
  if (!n) return [];
  return Array.from({ length: PARTS }, (_, i): [number, number] => { const j = Math.floor((i * n) / PARTS) * 2; return [pts[j], pts[j + 1]]; }).sort((a, b) => Math.round((a[0] - b[0]) / 90) || a[1] - b[1]);
}

export class Cabinet {
  private c: CanvasRenderingContext2D;
  private clocks: Clock[] = MAKE.map((m) => m());
  private lastDrawn = new Array<number>(12).fill(-1e9);
  private seen = new Array<number>(12).fill(99);
  private w = 0; private h = 0; private dpr = 1;
  private index = 0;
  private sheet = false;
  private zoom = 0;
  private turn: { to: number; q: number; goal: number; dir: number; from?: [number, number][]; into?: [number, number][] } | null = null;
  private offset = 0; private lastPush = 0;
  private h12: boolean;
  private tickOn = false; private ticker = new Ticker(); private lastSec = -1;
  private pointer = { x: -9999, y: -9999, over: false, down: false };
  private drag: { x: number; y: number; axis: '' | 'time' | 'turn'; offset: number; grab: ((x: number, y: number) => number) | null; t: number; vy: number; ly: number } | null = null;
  private cell = -1; private keyLook = false;
  private wheel = 0; private wheelAt = 0;
  private raf = 0; private last = 0; private stillKey = '';
  private ro: ResizeObserver;
  private off = new AbortController();

  constructor(private el: HTMLCanvasElement, private font: string, private mono: string, private tell: (v: View) => void, private reduced: () => boolean) {
    this.c = el.getContext('2d')!;
    this.h12 = /h1[12]/.test(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle ?? '');
    this.fromHash();
    const signal = this.off.signal;
    el.addEventListener('pointerdown', this.down, { signal });
    window.addEventListener('pointermove', this.move, { signal });
    window.addEventListener('pointerup', this.up, { signal });
    window.addEventListener('pointercancel', this.up, { signal });
    el.addEventListener('pointerleave', () => { if (!this.drag) this.pointer.over = false; }, { signal });
    el.addEventListener('wheel', this.onWheel, { passive: false, signal });
    el.addEventListener('focus', () => { this.keyLook = el.matches(':focus-visible'); }, { signal });
    el.addEventListener('blur', () => { this.keyLook = false; }, { signal });
    window.addEventListener('keydown', this.key, { signal });
    window.addEventListener('hashchange', () => { this.fromHash(); this.publish(); this.wake(); }, { signal });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    void document.fonts.load(`800 100px ${font}`).then(() => this.wake());
    void document.fonts.load(`600 40px ${mono}`);
    this.resize();
    this.publish();
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose() { cancelAnimationFrame(this.raf); this.off.abort(); this.ro.disconnect(); this.ticker.close(); }
  wake() { this.stillKey = ''; }

  private fromHash() {
    const h = window.location.hash.slice(1), i = (SLUGS as readonly string[]).indexOf(h);
    this.sheet = h === 'all';
    this.zoom = this.sheet ? 1 : 0;
    if (i >= 0) this.index = i;
  }
  private writeHash() { window.history.replaceState(null, '', `#${this.sheet ? 'all' : SLUGS[this.index]}`); }
  private publish() {
    const i = this.turn && this.turn.goal ? this.turn.to : this.index, k = this.clocks[i];
    this.tell({ index: i, sheet: this.sheet, h12: this.h12, tick: this.tickOn, cols: this.cols(), name: k.name, hint: k.hint, ink: k.ink, names: this.clocks.map((c) => c.name) });
  }

  step(dir: number) {
    if (this.turn) { this.index = this.turn.to; this.turn = null; }
    const to = (this.index + dir + 12) % 12;
    if (this.reduced()) this.index = to;
    else this.turn = { to, q: 0, goal: 1, dir };
    const real = this.index; this.index = to; this.writeHash(); this.index = real;
    this.publish(); this.wake();
  }
  open(i: number) { this.index = i; this.sheet = false; this.turn = null; this.cell = -1; this.writeHash(); this.publish(); this.wake(); this.el.focus({ preventScroll: true }); }
  toggleSheet() { this.turn = null; this.sheet = !this.sheet; this.pointer.over = false; this.writeHash(); this.publish(); this.wake(); }
  focusCell(i: number) { this.cell = i; this.wake(); }
  setHours(h12: boolean) { this.h12 = h12; this.publish(); this.wake(); }
  toggleTick() { this.tickOn = !this.tickOn; if (this.tickOn) { this.ticker.start(); this.ticker.tick(this.clocks[this.index].tick); } this.publish(); }

  private cols() { return this.w / Math.max(this.h, 1) > 1.05 ? 4 : 3; }
  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.el.clientWidth; this.h = this.el.clientHeight;
    this.el.width = Math.round(this.w * this.dpr); this.el.height = Math.round(this.h * this.dpr);
    this.publish(); this.wake();
  }
  private bottom() { return this.w < 700 ? 168 : 92; }
  private full(): Box { return { x: 0, y: 48, w: this.w, h: this.h - 48 - this.bottom() }; }
  private slot(i: number): Box {
    const cols = this.cols(), rows = 12 / cols, w = this.w / cols, h = (this.h - 48 - this.bottom()) / rows;
    return { x: (i % cols) * w + 3, y: 48 + Math.floor(i / cols) * h + 3, w: w - 6, h: h - 30 };
  }
  private unit(b: Box) { return Math.min(b.w, b.h) / 1000; }
  private local(px: number, py: number, b: Box): [number, number] { const s = this.unit(b); return [(px - b.x - b.w / 2) / s, (py - b.y - b.h / 2) / s]; }
  private at(ev: PointerEvent | WheelEvent): [number, number] { const r = this.el.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }

  private env(i: number, b: Box, now: number, dt: number, still: boolean): Env {
    const s = this.unit(b);
    const mine = !this.sheet && i === this.index, hovered = this.sheet && i === this.cell;
    let x = -1e5, y = -1e5;
    if (mine && this.pointer.over) [x, y] = this.local(this.pointer.x, this.pointer.y, b);
    const over = (mine && (this.pointer.over || this.keyLook)) || hovered;
    this.seen[i] = over ? 0 : this.seen[i] + dt;
    return { W: b.w / s, H: b.h / s, n: read(Date.now() + this.offset), dt, t: now / 1000, still, h12: this.h12, px: s, p: { x, y, over, down: mine && this.pointer.down, seen: this.seen[i] }, font: this.font, mono: this.mono };
  }

  private paint(i: number, b: Box, now: number, dt: number, alpha: number, still: boolean) {
    const c = this.c, k = this.clocks[i], s = this.unit(b) * this.dpr;
    if (b.w < 2 || b.h < 2) return;
    // a clock that has been out of sight starts from where it should be; the crowd walks back in
    const stale = now - this.lastDrawn[i] > 500 && i !== 0;
    this.lastDrawn[i] = now;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath(); c.rect(b.x * this.dpr, b.y * this.dpr, b.w * this.dpr, b.h * this.dpr); c.clip();
    c.globalAlpha = alpha;
    c.fillStyle = k.bg; c.fillRect(b.x * this.dpr, b.y * this.dpr, b.w * this.dpr, b.h * this.dpr);
    c.setTransform(s, 0, 0, s, (b.x + b.w / 2) * this.dpr, (b.y + b.h / 2) * this.dpr);
    const e = this.env(i, b, now, dt, still || stale);
    if (alpha < 1) {
      // fade the whole face as one: a veil of its own ground over it
      c.globalAlpha = 1; k.draw(c, e);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - alpha; c.fillStyle = k.bg; c.fillRect(b.x * this.dpr, b.y * this.dpr, b.w * this.dpr, b.h * this.dpr);
    } else k.draw(c, e);
    c.restore();
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (document.hidden || !this.w) return;
    const still = this.reduced();
    // pushed time finds its way home once let go
    if (!this.drag && this.offset && now - this.lastPush > 600) {
      this.offset *= still ? 0 : Math.exp(-dt * 2.6);
      if (Math.abs(this.offset) < 400) this.offset = 0;
    }
    if (still) {
      const key = `${read(Date.now()).minute}|${Math.round(this.offset / 1000)}|${this.sheet}|${this.index}|${this.pointer.down}|${this.cell}`;
      if (key === this.stillKey) return;
      this.stillKey = key;
      this.zoom = this.sheet ? 1 : 0; this.turn = null;
    }
    const c = this.c;
    this.zoom = clamp(this.zoom + (this.sheet ? dt : -dt) * 2.2);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    const full = this.full();
    if (this.zoom > 0) {
      c.fillStyle = DARK; c.fillRect(0, 0, this.el.width, this.el.height);
      const q = smooth(this.zoom);
      for (let i = 0; i < 12; i++) if (i !== this.index) this.paint(i, this.slot(i), now, dt, q, still);
      // the chosen one shrinks into its compartment
      const b = mixBox(full, this.slot(this.index), q);
      this.paint(this.index, b, now, dt, 1, still);
      if (this.cell >= 0 && this.zoom === 1) { const s = this.slot(this.cell); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.strokeStyle = RED; c.lineWidth = 4; c.strokeRect(s.x, s.y, s.w, s.h); }
    } else if (this.turn) this.handOver(now, dt, still);
    else {
      c.fillStyle = this.clocks[this.index].bg; c.fillRect(0, 0, this.el.width, this.el.height);
      this.paint(this.index, full, now, dt, 1, still);
    }
    const n = read(Date.now() + this.offset);
    if (this.tickOn && !this.sheet && n.s !== this.lastSec) this.ticker.tick(this.clocks[this.index].tick);
    this.lastSec = n.s;
  };

  /** One clock comes apart into its pieces and they settle as the next. */
  private handOver(now: number, dt: number, still: boolean) {
    const turn = this.turn!, c = this.c, full = this.full();
    if (!(this.drag && this.drag.axis === 'turn')) turn.q = clamp(turn.q + (turn.goal ? dt : -dt) * 1.35);
    const q = turn.q, a = this.clocks[this.index], b = this.clocks[turn.to], s = this.unit(full) * this.dpr;
    const late = q > 0.5, shown = late ? turn.to : this.index;
    c.fillStyle = a.bg; c.fillRect(0, 0, this.el.width, this.el.height);
    c.globalAlpha = smooth(clamp((q - 0.2) / 0.6)); c.fillStyle = b.bg; c.fillRect(0, 0, this.el.width, this.el.height); c.globalAlpha = 1;
    // draw the newcomer once, unseen, so it has pieces to aim at
    if (now - this.lastDrawn[turn.to] > 500) this.paint(turn.to, full, now, dt, 0, still);
    const alpha = late ? smooth(clamp((q - 0.55) / 0.45)) : 1 - smooth(clamp(q / 0.45));
    if (alpha > 0.01) this.paint(shown, full, now, dt, alpha, still);
    if (!turn.from?.length) turn.from = pick(a.parts());
    if (!turn.into?.length) turn.into = pick(b.parts());
    const from = turn.from, to = turn.into;
    const fade = Math.min(clamp(q / 0.12), clamp((1 - q) / 0.2));
    if (from.length && to.length && fade > 0) {
      c.setTransform(s, 0, 0, s, (full.x + full.w / 2) * this.dpr, (full.y + full.h / 2) * this.dpr);
      c.globalAlpha = fade;
      for (let pass = 0; pass < 2; pass++) {
        c.fillStyle = pass ? b.accent : a.accent; c.beginPath();
        for (let i = 0; i < PARTS; i++) {
          if (((i % 17) / 17 < q ? 1 : 0) !== pass) continue;
          const lag = i / PARTS, m = smooth(clamp((q - (turn.dir > 0 ? lag : 1 - lag) * 0.35) / 0.65));
          const lift = Math.sin(m * Math.PI);
          const x = from[i][0] + (to[i][0] - from[i][0]) * m + lift * ((i % 5) - 2) * 12, y = from[i][1] + (to[i][1] - from[i][1]) * m - lift * turn.dir * 110;
          const r = 11 + lift * 4;
          c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU);
        }
        c.fill();
      }
      c.globalAlpha = 1;
    }
    if (turn.q >= 1) { this.index = turn.to; this.turn = null; this.publish(); }
    else if (turn.q <= 0 && !turn.goal) { this.turn = null; this.publish(); }
  }

  private down = (ev: PointerEvent) => {
    if (this.sheet || ev.button > 0) return;
    const [x, y] = this.at(ev);
    try { this.el.setPointerCapture(ev.pointerId); } catch { /* the pointer has already gone */ }
    Object.assign(this.pointer, { x, y, over: true, down: true });
    const full = this.full(), [lx, ly] = this.local(x, y, full);
    const grab = this.turn ? null : this.clocks[this.index].press?.(lx, ly, this.env(this.index, full, performance.now(), 0, false)) ?? null;
    this.drag = { x, y, axis: '', offset: this.offset, grab, t: performance.now(), vy: 0, ly: y };
    if (this.tickOn) this.ticker.start();
    this.wake();
  };
  private move = (ev: PointerEvent) => {
    if (this.sheet) return;
    const d = this.drag;
    if (!d && ev.target !== this.el) { this.pointer.over = false; return; }
    const [x, y] = this.at(ev);
    Object.assign(this.pointer, { x, y, over: true });
    if (!d) return;
    this.wake();
    if (d.grab) {
      this.offset += d.grab(...this.local(x, y, this.full()));
      this.lastPush = performance.now();
      return;
    }
    const dx = x - d.x, dy = y - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 10) d.axis = Math.abs(dx) >= Math.abs(dy) ? 'time' : 'turn';
    if (d.axis === 'time') { this.offset = d.offset + dx * MS_PER_PX; this.lastPush = performance.now(); }
    if (d.axis === 'turn') {
      const dir = dy < 0 ? 1 : -1, to = (this.index + dir + 12) % 12, q = clamp(Math.abs(dy) / (this.h * 0.55), 0, 0.98);
      const now = performance.now();
      d.vy = (y - d.ly) / Math.max(1, now - d.t); d.ly = y; d.t = now;
      if (this.reduced()) return;
      if (!this.turn || this.turn.to !== to) this.turn = { to, q, goal: 1, dir };
      else this.turn.q = q;
    }
  };
  private up = (ev: PointerEvent) => {
    const d = this.drag;
    if (ev.pointerType !== 'mouse') this.pointer.over = false;
    this.pointer.down = false;
    this.drag = null;
    this.wake();
    if (!d || d.axis !== 'turn') return;
    const dy = d.ly - d.y, dir = dy < 0 ? 1 : -1;
    const far = Math.abs(dy) > this.h * 0.14 || (Math.abs(d.vy) > 0.5 && Math.abs(dy) > 30);
    if (this.reduced()) { if (far) this.step(dir); return; }
    if (this.turn) { this.turn.goal = far && ev.type !== 'pointercancel' ? 1 : 0; const real = this.index; if (this.turn.goal) this.index = this.turn.to; this.writeHash(); this.index = real; this.publish(); }
  };
  private onWheel = (ev: WheelEvent) => {
    ev.preventDefault();
    if (this.sheet) return;
    const now = performance.now();
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { this.offset -= ev.deltaX * MS_PER_PX; this.lastPush = now; return; }
    if (this.turn || now - this.wheelAt < 250) { if (Math.abs(ev.deltaY) > 4) this.wheelAt = this.turn ? now : this.wheelAt; return; }
    this.wheel += ev.deltaY;
    if (Math.abs(this.wheel) > 60) { this.step(Math.sign(this.wheel)); this.wheel = 0; this.wheelAt = now; }
  };
  private key = (ev: KeyboardEvent) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || (ev.target as HTMLElement).closest?.('input, textarea, select, [role="dialog"]')) return;
    if (ev.key === 'Escape') { this.toggleSheet(); return; }
    if (this.sheet) return;
    if (ev.key === 'ArrowRight' || ev.key === 'PageDown') this.step(1);
    else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') this.step(-1);
    else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { this.offset += (ev.key === 'ArrowUp' ? 1 : -1) * (ev.shiftKey ? 3600000 : 60000); this.lastPush = performance.now() + 1200; this.wake(); }
    else return;
    ev.preventDefault();
  };
}
