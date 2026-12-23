/**
 * The stage. The drawn line is the ground the players stand on: it scrolls past with the music, ripples where a
 * note is struck, and folds into hills behind. One frame loop reads the audio clock and also reads the hand.
 */
import { BANDS, type Band } from './bands';
import { ROLES, type Note, type Role } from './compose';
import { at, bend, N, read, READY, type Line, type Pt } from './gesture';
import { INST, KITS, resolve, type KitId } from './instruments';
import { figure, type Paint, type Pose } from './players';
import type { Player } from './player';
import { DRUMS } from './voices';
import { clamp, mod } from './theory';

type V3 = [number, number, number];
const rgb = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as V3, css = (c: readonly number[], a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a: readonly number[], b: readonly number[], k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const TINTS = ['sky', 'low', 'ground', 'hill', 'home', 'away', 'pull', 'lent', 'ribbon', 'second', 'mark', 'disc'] as const;
type Tints = Record<(typeof TINTS)[number], V3>;
const LOOKS = new Map(BANDS.map((b) => [b.id, Object.fromEntries(TINTS.map((k) => [k, rgb(b.look[k])])) as Tints]));
const ease = (x: number) => { const t = clamp(x, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
/** Which colour of the band each part is dressed in, and where it stands: [across, back row?] on wide and tall screens. */
const DRESS: Record<Role, keyof Tints> = { lead: 'ribbon', counter: 'second', bass: 'lent', chords: 'away', pulse: 'disc', answer: 'pull' };
const SPOT: Record<Role, { wide: readonly [number, number]; tall: readonly [number, number] }> = {
  bass: { wide: [0.14, 0], tall: [0.17, 0] }, chords: { wide: [0.3, 1], tall: [0.2, 1] }, lead: { wide: [0.47, 0], tall: [0.5, 0] },
  pulse: { wide: [0.64, 1], tall: [0.53, 1] }, counter: { wide: [0.79, 0], tall: [0.83, 0] }, answer: { wide: [0.91, 1], tall: [0.85, 1] },
};
interface Down { x: number; y: number; t: number; id: number; mode: 'draw' | 'wait' | 'bend' | 'hold' | 'reply' | 'tap'; role?: Role }
export type Phase = 'draw' | 'play';
export interface Hooks { drawn(l: Line, pts: Pt[]): void; reply(l: Line): void; bend(l: Line): void; hold(on: boolean): void; tap(role: Role): void; frame(beat: number): void }

export class World {
  phase: Phase = 'draw';
  ghost = 0;
  /** Lines that draw themselves while nobody else is: ours, or the one that came with the link. */
  examples: readonly Line[] = READY;
  private g: CanvasRenderingContext2D; private raf = 0; private off = new AbortController(); private ro: ResizeObserver;
  private w = 1; private h = 1; private dpr = 1; private last = 0; private clock = 0; private born = performance.now(); private left = 0;
  private now = 0; private real = 0; private col: Tints = structuredClone(LOOKS.get('strings')!); private mood: V3 = [...LOOKS.get('strings')!.home]; private zoom = 1;
  /** The heights the hills are folded from: they ease towards whatever line is current. */
  private shape = new Float32Array(N).fill(0.3);
  private version = -1; private parts: Record<Role, Note[]> = { lead: [], counter: [], bass: [], chords: [], pulse: [], answer: [] };
  private lit: Record<Role, number> = { lead: 1, counter: 1, bass: 1, chords: 1, pulse: 1, answer: 1 };
  private played: Record<Role, Note | null> = { lead: null, counter: null, bass: null, chords: null, pulse: null, answer: null };
  private ripples = new Float32Array(6 * 3); private nr = 0;
  private stroke: { x: number; y: number; t: number }[] = []; private down: Down | null = null; private cloud: Pt[] = []; private hand = 0;
  private pull = { on: false, x: 0, y: 0, off: 0, vel: 0, beat: 0, sent: 0, from: 0 };

  constructor(private canvas: HTMLCanvasElement, private player: () => Player | null, public band: Band, private calm: () => boolean, private font: string, private hooks: Hooks) {
    this.g = canvas.getContext('2d', { alpha: false })!;
    this.paint(band, true);
    const o = { signal: this.off.signal };
    canvas.addEventListener('pointerdown', this.onDown, o); canvas.addEventListener('pointermove', this.onMove, o); canvas.addEventListener('pointerup', this.onUp, o); canvas.addEventListener('pointercancel', this.onUp, o); canvas.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    document.addEventListener('visibilitychange', () => { cancelAnimationFrame(this.raf); if (!document.hidden) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }, o);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(canvas); this.size(); this.raf = requestAnimationFrame(this.frame);
  }
  dispose() { cancelAnimationFrame(this.raf); this.off.abort(); this.ro.disconnect(); }
  private size() { const r = this.canvas.getBoundingClientRect(); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = Math.min(2, devicePixelRatio || 1); this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr); }

  /** New colours. They arrive over a bar, not at once. */
  paint(band: Band, now = false) { this.band = band; if (now) { const l = LOOKS.get(band.id)!; for (const k of TINTS) for (let i = 0; i < 3; i++) this.col[k][i] = l[k][i]; } }
  go(pts: Pt[] | null) { this.cloud = pts ?? this.examples[this.ghost].y.map((y, i) => this.ghostAt(i / (N - 1), y)); this.phase = 'play'; this.left = performance.now(); this.version = -1; this.now = -2; this.stroke = []; }
  back() { this.phase = 'draw'; this.stroke = []; this.born = performance.now(); this.ghost = (this.ghost + 1) % this.examples.length; this.version = -1; }

  /* Where things are */
  private get tall() { return this.w / this.h < 0.85; }
  private get beatPx() { return this.w / (this.tall ? 9 : 16); }
  private get headX() { return this.w * (this.tall ? 0.5 : 0.47); }
  private get baseY() { return this.h * (this.phase === 'draw' ? 0.735 : this.tall ? 0.615 : 0.69); }
  private get amp() { return this.h * (this.tall ? 0.05 : 0.075); }
  /** Height of the drawn line at a beat, -1..1. It repeats every eight bars, joined over the last two beats. */
  private lift(l: readonly number[], beat: number) { const b = mod(beat, 32), y = at(l as number[], b / 32); return ((b > 30 ? y + (l[0] - y) * ease((b - 30) / 2) : y) - 0.5) * 2; }
  private lineAt(x: number) {
    const p = this.player(), beat = this.phase === 'play' ? this.now + (x - this.headX) / this.beatPx : (x / this.w) * 30;
    let y = this.baseY - this.lift(this.phase === 'play' && p ? p.line.y : this.shape as unknown as number[], beat) * this.amp * (this.phase === 'play' ? 1 : 0.35);
    if (this.pull.off) y -= this.pull.off * Math.exp(-(((beat - this.pull.beat) / 1.6) ** 2)) * this.amp * 4;
    for (let i = 0; i < this.nr * 3; i += 3) { const d = Math.abs(x - this.ripples[i]), age = this.ripples[i + 1]; y += this.ripples[i + 2] * Math.exp(-d / 90 - age * 2.6) * Math.sin(d / 9 - age * 22) * (d < age * 420 + 20 ? 1 : 0); }
    return y;
  }
  private place(r: Role) { const [u, back] = SPOT[r][this.tall ? 'tall' : 'wide'], x = u * this.w, size = Math.min(this.w * (this.tall ? 0.27 : 0.125), this.h * 0.205) * (back ? 0.86 : 1); return { x, y: back ? this.baseY - this.h * (this.tall ? 0.168 : 0.175) : this.lineAt(x), size, back }; }
  private hearing(r: Role) { return r !== 'answer' || !!this.player()?.reply; }

  private frame = (time: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (time - this.last) / 1000 || 0.016), calm = this.calm(), p = this.player(), playing = this.phase === 'play', beat = p && playing ? p.beat() : -1; this.last = time; if (!p || p.playing || !playing) this.clock += dt;
    if (playing) { this.real = p?.pieces.length && beat > -50 ? Math.max(-2, beat) : -2; this.now = calm ? Math.floor(Math.max(0, this.real) / 4) * 4 : this.real; } else this.real = this.now = 0;
    if (p?.pieces.length && p.version !== this.version) { this.version = p.version; for (const r of ROLES) this.parts[r].length = 0; for (const s of p.pieces) for (const n of s.notes) if (!n.voice || n.p === 'pulse' || n.voice === 'lowstrings') this.parts[n.p].push(n); }
    const look = p && playing && p.pieces.length ? p.bandAt(Math.max(0, this.real)) : null; if (look && look !== this.band) this.paint(look);
    // Colour follows the harmony.
    const l = LOOKS.get(this.band.id)!, k = calm ? 1 : 1 - Math.exp(-dt * 2.4); for (const t of TINTS) this.col[t] = mix(this.col[t], l[t], k);
    const slot = playing ? p?.slotAt(Math.max(0, this.real)) : undefined, c = slot?.c; this.mood = mix(this.mood, !c ? l.home : c.why === 'borrowed' ? l.lent : c.fn === 'T' ? l.home : c.fn === 'S' ? l.away : l.pull, calm ? 1 : 1 - Math.exp(-dt * 5));
    const piece = playing ? p?.pieceAt(Math.max(0, this.real)) : undefined, energy = piece?.energy[clamp(Math.floor((this.real - piece.t0) / 4), 0, piece.bars - 1)] ?? 0;
    this.zoom += ((calm ? 1 : 1 + energy * 0.035) - this.zoom) * Math.min(1, dt * 0.7);
    // The hills fold towards the current line, or towards the one being drawn.
    if (!playing) this.idle(time, calm);
    const target = playing && p ? p.line.y : null; for (let i = 0; i < N; i++) { const to = target ? target[i] : this.traced(i / (N - 1)); this.shape[i] += (to - this.shape[i]) * (calm ? 1 : Math.min(1, dt * 4)); }
    this.listen(p, calm); this.flex(dt);
    this.scene(p, energy, calm, time);
    this.hooks.frame(playing ? beat : -9);
  };

  /** Find the note each part is on, and start a ripple where one has just begun. */
  private listen(p: Player | null, calm: boolean) {
    this.nr = 0; const playing = this.phase === 'play';
    for (const r of ROLES) {
      this.lit[r] += ((p && playing && !p.on(r) ? 0.28 : 1) - this.lit[r]) * (calm ? 1 : 0.15);
      let hit: Note | null = null; if (playing) { const ns = this.parts[r]; for (let i = ns.length - 1; i >= 0; i--) if (ns[i].t <= this.real) { hit = ns[i]; break; } }
      this.played[r] = hit;
      const age = hit ? this.real - hit.t : 9;
      if (!calm && hit && age < 1.6 && this.nr < 6 && this.lit[r] > 0.5 && this.hearing(r)) { const o = this.nr++ * 3, at = this.place(r); this.ripples[o] = at.x; this.ripples[o + 1] = age * 0.6; this.ripples[o + 2] = (r === 'pulse' && !/kick|ge|taiko|timp/.test(hit.voice ?? '') ? 4 : 11) * hit.v; }
    }
  }
  private pose(r: Role, p: Player | null, calm: boolean): { pose: Pose; shape: Parameters<typeof figure>[1]; size: number } {
    const n = this.played[r], band = p && this.phase === 'play' ? p.bandAt(Math.max(0, this.real)) : this.band, picks = p?.picks ?? this.picks;
    const v = resolve(n ?? { p: r, t: 0, d: 1, m: 60, v: 0, o: 0 }, band, picks), age = n ? this.real - n.t : 9, on = !!n && age < n.d + 0.05 && this.lit[r] > 0.5;
    const kit = (picks.pulse ?? band.kit) as KitId | undefined, inst = v.inst ?? INST.get(v.synth), struck = r === 'pulse' && (DRUMS.has(v.synth) || !inst);
    const shape = struck ? KITS[kit ?? 'machine'].shape : inst?.shape ?? (v.synth === 'lowdrone' || v.synth === 'lowstrings' || v.synth === 'spicc' || v.synth === 'sarangi' ? 'bowed' : v.synth === 'tanpura' ? 'guitar' : v.synth === 'whistle' ? 'flute' : 'keys');
    const [lo, hi] = r === 'bass' ? band.range.bass : r === 'chords' ? band.range.chords : r === 'counter' ? band.range.counter : [(r === 'answer' ? band.range.answer : band.range.lead) - 10, (r === 'answer' ? band.range.answer : band.range.lead) + 12];
    const ring = this.lit[r] < 0.5 || !n ? 0 : calm ? (on ? 1 : 0) : on && !struck ? 0.55 + 0.45 * Math.exp(-age * 2) : Math.exp(-age * 3);
    return { shape, size: inst && !struck ? inst.size : 1, pose: { age: this.lit[r] > 0.5 ? age : 9, on, ring, pitch: clamp(((n?.m ?? lo) - lo) / Math.max(5, hi - lo), 0, 1), midi: n?.m ?? 0, hit: n?.voice, time: this.clock, calm, asleep: this.phase === 'draw' } };
  }
  /** Choices made before anything plays still show on the sleeping cast. */
  picks: Player['picks'] = {};

  /* Painting */
  private scene(p: Player | null, energy: number, calm: boolean, time: number) {
    const { g, w, h, col } = this, base = this.baseY, playing = this.phase === 'play', mood = this.mood;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round';
    const sky = g.createLinearGradient(0, 0, 0, base); sky.addColorStop(0, css(col.sky)); sky.addColorStop(0.62, css(mix(col.sky, col.low, 0.8))); sky.addColorStop(1, css(mix(col.low, mood, 0.55))); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // Paper stars and the disc.
    g.fillStyle = css(col.ribbon, 0.75); for (let i = 0; i < 46; i++) { const x = mod(i * 197.3 - (calm ? 0 : this.now * (1.5 + (i % 3))), w), y = mod(i * 89.7, base * 0.55), r = 0.8 + (i % 4) * 0.45; g.globalAlpha = calm ? 0.6 : 0.4 + 0.35 * Math.sin(this.clock * (0.5 + (i % 5) * 0.3) + i); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
    const R = Math.min(w, h) * (this.tall ? 0.075 : 0.1), mx = w * (this.tall ? 0.87 : 0.76), my = h * (this.tall ? 0.4 : 0.22);
    g.fillStyle = css(col.disc, 0.1); g.beginPath(); g.arc(mx, my, R * (1.5 + (calm ? 0 : energy * 0.25)), 0, 7); g.fill(); g.fillStyle = css(col.disc); g.beginPath(); g.arc(mx, my, R, 0, 7); g.fill();

    g.save(); g.translate(w / 2, base); g.scale(this.zoom, this.zoom); g.translate(-w / 2, -base);
    // Three folds of hills made from the same line, each moving at its own pace.
    const fold = (lift: number, height: number, stretch: number, speed: number, colour: string, edge: string) => {
      const path = (dy: number) => { g.beginPath(); g.moveTo(-60, h + 60); for (let x = -60; x <= w + 72; x += 12) g.lineTo(x, base - lift - this.lift(this.shape as unknown as number[], x / stretch + this.now * speed + lift) * height + dy); g.lineTo(w + 72, h + 60); g.closePath(); };
      g.fillStyle = 'rgba(0,0,0,.2)'; path(-7); g.fill(); g.fillStyle = edge; path(-1.5); g.fill(); g.fillStyle = colour; path(1); g.fill();
    };
    fold(h * 0.21, h * 0.075, w / 26, 0.18, css(mix(col.low, col.hill, 0.45)), css(mix(col.hill, mood, 0.7)));
    fold(h * 0.12, h * 0.055, w / 40, 0.4, css(mix(col.hill, mood, 0.28)), css(mix(mood, col.ribbon, 0.25)));
    // Light falls on whoever is playing, in the colour of the chord.
    const cast = ROLES.filter((r) => this.hearing(r)), poses = cast.map((r) => ({ r, ...this.pose(r, p, calm), at: this.place(r) }));
    if (playing) for (const c of poses) { const a = c.pose.ring * 0.16 * this.lit[c.r]; if (a < 0.01) continue; g.fillStyle = css(mix(mood, col.ribbon, 0.45), a); g.beginPath(); g.moveTo(c.at.x - 6, -40); g.lineTo(c.at.x + 6, -40); g.lineTo(c.at.x + c.at.size * 0.6, c.at.y); g.lineTo(c.at.x - c.at.size * 0.6, c.at.y); g.fill(); }
    const stand = (c: (typeof poses)[number]) => {
      const s = (c.at.size / 100) * c.size, paint: Paint = { body: css(col[DRESS[c.r]]), dark: css(col.sky), accent: css(mix(col[DRESS[c.r]], c.r === 'lead' ? col.pull : col.ribbon, 0.5)), paper: css(col.ribbon) };
      g.save(); g.translate(c.at.x, c.at.y); g.scale(s, s); g.globalAlpha = this.lit[c.r]; figure(g, c.shape, paint, c.pose); g.restore();
      if (playing && !calm) this.notes(c.r, c.at.x, c.at.y - c.at.size, col[DRESS[c.r]]);
    };
    // Those at the back stand on their own paper shelves.
    for (const c of poses) if (c.at.back) { const half = c.at.size * 0.55; g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.roundRect(c.at.x - half + 4, c.at.y + 3, half * 2, 11, 5); g.fill(); g.fillStyle = css(mix(col.hill, col.ribbon, 0.35)); g.beginPath(); g.roundRect(c.at.x - half, c.at.y - 1, half * 2, 9, 5); g.fill(); line2(g, css(col.ribbon, 0.25), 1.5, c.at.x, c.at.y + 8, c.at.x, this.lineAt(c.at.x)); stand(c); }
    // The floor, and the line itself.
    const trace = () => { g.beginPath(); for (let x = -40; x <= w + 46; x += 6) { if (x === -40) g.moveTo(x, this.lineAt(x)); else g.lineTo(x, this.lineAt(x)); } };
    trace(); g.lineTo(w + 60, h + 60); g.lineTo(-60, h + 60); g.closePath(); g.fillStyle = css(col.ground); g.fill();
    if (playing && p?.pieces.length) this.names(p);
    const show = !playing || calm ? 1 : clamp((time - this.left - 1100) / 450, 0, 1);
    g.save(); g.translate(0, 8); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 9; trace(); g.stroke(); g.restore();
    g.globalAlpha = (playing ? 1 : 0.3) * show; g.strokeStyle = css(col.ribbon); g.lineWidth = playing ? Math.max(5, h * 0.009) : 4; trace(); g.stroke(); g.globalAlpha = 1;
    for (const c of poses) if (!c.at.back) stand(c);
    if (playing && calm) line2(g, css(col.second), 2, this.headX + (this.real - this.now) * this.beatPx, base + 20, this.headX + (this.real - this.now) * this.beatPx, base + 60);
    g.restore();

    // The flat layer: the stroke being drawn, the one turning into the stage, and the bend handle.
    if (!playing && this.stroke.length > 1) { const e = this.stroke.at(-1)!; this.brush(this.stroke, css(col.ribbon, this.down ? 1 : this.hand), 1); if (!this.down && this.hand > 0.1) { g.fillStyle = css(col.second, this.hand); g.beginPath(); g.arc(e.x, e.y, 8, 0, 7); g.fill(); } }
    if (playing && show < 1) this.becoming(time);
    if (this.down?.mode === 'reply' && this.stroke.length > 1) this.brush(this.stroke, css(col.second), 1);
    if (this.pull.on) { g.strokeStyle = css(col.second); g.lineWidth = 3; g.beginPath(); g.arc(this.pull.x, this.pull.y, 18, 0, 7); g.stroke(); }
  }
  /** Notes leave their player as scraps of paper: higher notes fly higher. */
  private notes(r: Role, x: number, top: number, colour: V3) {
    const { g } = this, ns = this.parts[r]; if (r === 'pulse' || this.lit[r] < 0.5) return;
    for (let i = ns.length - 1, shown = 0; i >= 0 && shown < 5; i--) {
      const n = ns[i], age = this.real - n.t; if (age < 0) continue; if (age > 3) break; shown++;
      const X = x + Math.sin(age * 2.1 + n.m) * 14 + age * 9, Y = top - age * (20 + ((n.m % 24) / 24) * 34), s = 4 + n.v * 4;
      g.save(); g.translate(X, Y); g.rotate(Math.sin(age * 3 + n.m) * 0.4); g.globalAlpha = (1 - age / 3) * 0.9; g.fillStyle = g.strokeStyle = css(colour);
      g.beginPath(); g.ellipse(0, 0, s, s * 0.72, -0.4, 0, 7); g.fill(); g.lineWidth = 2; g.beginPath(); g.moveTo(s * 0.85, -1); g.lineTo(s * 0.85, -s * 3); if (n.d < 1) g.lineTo(s * 1.8, -s * 2.2); g.stroke(); g.restore();
    }
  }
  /** Chord names, cut out of the floor where each chord begins. */
  private names(p: Player) {
    const { g, col } = this, size = clamp(this.w * 0.022, 20, 30); g.font = `700 ${size}px ${this.font}`; g.textBaseline = 'top';
    for (const s of p.pieces) for (const c of s.slots) {
      const x = this.headX + (c.t - this.now) * this.beatPx; if (x < -80 || x > this.w + 40) continue;
      const here = this.real >= c.t && this.real < c.t + c.d; g.fillStyle = here ? css(col.second) : css(col.ribbon, this.real > c.t ? 0.22 : 0.45); g.fillText(c.c.name, x, this.lineAt(x) + 16, Math.max(28, c.d * this.beatPx - 10));
    }
  }
  /** A tapered stroke: thin where the hand was fast. */
  private brush(pts: { x: number; y: number; t: number }[], colour: string, wide: number) {
    const { g } = this, n = pts.length; g.strokeStyle = colour;
    for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i], v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(4, b.t - a.t), t = Math.min(1, i / 8, (n - i + 2) / 5); g.lineWidth = Math.max(1.4, (9 - Math.min(5, v * 1.9)) * t) * wide; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
  }
  /** The first moment: the stroke is let go, rings like a string, and lies down as the stage. */
  private becoming(time: number) {
    const { g, w, h } = this, t = time - this.left, k = ease((t - 180) / 1100), ring = 20 * Math.exp(-t / 260) * Math.sin(t / 21), pts = this.cloud;
    g.globalAlpha = 1 - clamp((t - 1300) / 250, 0, 1); g.strokeStyle = css(this.col.ribbon); g.lineWidth = 7; g.beginPath();
    for (let i = 0; i <= 120; i++) { const u = i / 120, f = u * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), a = pts[j], b = pts[j + 1], x0 = (a.x + (b.x - a.x) * (f - j)) * w, y0 = (1 - a.y - (b.y - a.y) * (f - j)) * h, x = x0 + (u * w - x0) * k, y = y0 + (this.lineAt(u * w) - y0) * k + ring * Math.sin(u * Math.PI) * Math.cos(u * 22); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke(); g.globalAlpha = 1;
  }

  /* While nothing plays, an example draws itself, waits, lets go, and another one starts. */
  private ghostAt(u: number, y: number): Pt { const s = this.w < 700 ? 0.08 : 0.14; return { x: s + u * (1 - 2 * s), y: 0.27 + y * 0.3, t: 0 }; }
  private traced(u: number) { const s = this.stroke; if (s.length < 2) return this.examples[this.ghost].y[Math.round(u * (N - 1))]; return clamp(1 - (s[Math.round(u * (s.length - 1))].y / this.h - 0.2) * 1.6, 0, 1); }
  private idle(time: number, calm: boolean) {
    if (this.down?.mode === 'draw') return;
    const l = this.examples[this.ghost], t = (time - this.born - 350) / 1000, secs = 2.1; if (!calm && t > secs + 3.6 && this.examples.length > 1) { this.ghost = (this.ghost + 1) % this.examples.length; this.born = time; return; }
    const u = calm ? 1 : ease(clamp(t / secs, 0, 1)) * 0.6 + clamp(t / secs, 0, 1) * 0.4, n = Math.max(0, Math.round(u * 120)); this.stroke.length = 0;
    for (let i = 0; i <= n; i++) { const k = i / 160 * (160 / 120), q = this.ghostAt(k, at(l.y, k)); this.stroke.push({ x: q.x * this.w, y: (1 - q.y) * this.h, t: i * 16 }); }
    this.hand = calm ? 0.8 : 0.8 * clamp(t * 3, 0, 1) * (this.examples.length > 1 ? 1 - clamp((t - secs - 2.9) / 0.6, 0, 1) : 1);
  }

  /* The hand */
  private grabbable(x: number, y: number) { return Math.abs(this.lineAt(x) - y) < 30; }
  private whoAt(x: number, y: number) { return ROLES.filter((r) => this.hearing(r)).find((r) => { const a = this.place(r); return Math.abs(x - a.x) < a.size * 0.45 && y < a.y + 6 && y > a.y - a.size; }); }
  private local(e: PointerEvent) { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; }
  private onDown = (e: PointerEvent) => {
    if (this.down || e.button) return; const [x, y] = this.local(e), t = performance.now(); this.canvas.setPointerCapture(e.pointerId);
    if (this.phase === 'draw') { this.stroke = [{ x, y, t }]; this.down = { x, y, t, id: e.pointerId, mode: 'draw' }; return; }
    const p = this.player(); if (!p?.pieces.length) return;
    const role = this.whoAt(x, y); if (role) { this.down = { x, y, t, id: e.pointerId, mode: 'tap', role }; return; }
    if (!p.playing) return;
    if (this.grabbable(x, y)) { this.down = { x, y, t, id: e.pointerId, mode: 'bend' }; Object.assign(this.pull, { on: true, x, y, from: y, beat: this.now + (x - this.headX) / this.beatPx }); this.canvas.style.cursor = 'grabbing'; return; }
    const d: Down = { x, y, t, id: e.pointerId, mode: 'wait' }; this.down = d; this.stroke = [{ x, y, t }]; setTimeout(() => { if (this.down === d && d.mode === 'wait') { d.mode = 'hold'; this.hooks.hold(true); } }, 260);
  };
  private onMove = (e: PointerEvent) => {
    const [x, y] = this.local(e), d = this.down;
    if (!d) { this.canvas.style.cursor = this.phase === 'draw' ? 'crosshair' : this.whoAt(x, y) ? 'pointer' : this.grabbable(x, y) ? 'grab' : 'default'; return; } if (d.id !== e.pointerId) return;
    if (d.mode === 'bend') { this.pull.x = x; this.pull.y = y; return; }
    if (d.mode === 'wait' && Math.hypot(x - d.x, y - d.y) > 9) d.mode = 'reply';
    if (d.mode === 'draw' || d.mode === 'reply') for (const q of e.getCoalescedEvents?.() ?? [e]) { const [px, py] = this.local(q), l = this.stroke.at(-1)!; if (Math.hypot(px - l.x, py - l.y) >= 1.5) this.stroke.push({ x: px, y: py, t: q.timeStamp || performance.now() }); }
  };
  private onUp = (e: PointerEvent) => {
    const d = this.down; if (!d || d.id !== e.pointerId) return; this.down = null; this.canvas.style.cursor = '';
    if (d.mode === 'tap') { this.hooks.tap(d.role!); return; }
    if (d.mode === 'hold') this.hooks.hold(false);
    if (d.mode === 'bend') { this.pull.on = false; return; }
    if (d.mode !== 'draw' && d.mode !== 'reply') return;
    const s = this.stroke, h0 = d.mode === 'draw' ? 0 : Math.min(...s.map((q) => q.y)), h1 = d.mode === 'draw' ? this.h : Math.max(...s.map((q) => q.y)), room = Math.max(h1 - h0, this.h * 0.3), pts = s.map((q) => ({ x: q.x / this.w, y: 1 - (q.y - h0) / room, t: q.t })), l = read(pts); this.stroke = [];
    if (!l) { this.born = performance.now(); return; } if (d.mode === 'draw') this.hooks.drawn(l, s.map((q) => ({ x: q.x / this.w, y: 1 - q.y / this.h, t: q.t }))); else this.hooks.reply(l);
  };
  /** Bending: the line stays under the finger; the one the music was made from is changed a few times a second. */
  private flex(dt: number) {
    const q = this.pull;
    if (!q.on) { q.vel += (-q.off * 240 - q.vel * 13) * dt; q.off += q.vel * dt; if (Math.abs(q.off) < 0.003 && Math.abs(q.vel) < 0.02) q.off = q.vel = 0; return; }
    const want = clamp((q.from - q.y) / (this.amp * 4), -0.5, 0.5); q.off += (want - q.off) * Math.min(1, dt * 30); q.vel = 0;
    const p = this.player(); if (p && performance.now() - q.sent > 170 && Math.abs(want) > 0.04) { q.sent = performance.now(); q.from = q.y; q.off = 0; this.hooks.bend(this.bent(p, q.beat, want)); }
  }
  /** The drawn line pulled up or down (by a share of its height) at the place a beat stands on it. */
  bent(p: Player, beat: number, by: number): Line { return bend(p.line, mod(beat, 32) / 32, clamp(by, -0.3, 0.3)); }
}
const line2 = (g: CanvasRenderingContext2D, c: string, w: number, x0: number, y0: number, x1: number, y1: number) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
