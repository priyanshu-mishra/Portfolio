/**
 * The night as the music sees it. One frame loop reads the audio clock, moves the camera along the score and
 * draws the ribbons, falling marks and chord names. It also reads the hand: drawing, bending, holding.
 */
import { BANDS, type Band } from './bands';
import { ROLES, type Note, type Role } from './compose';
import { at, bend, N, read, READY, traits, type Line, type Pt } from './gesture';
import { Land, type Scene } from './land';
import type { Player } from './player';
import { clamp, mod } from './theory';

type V3 = [number, number, number];
const rgb = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3, css = (c: readonly number[], a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
const TINTS = ['sky', 'low', 'ground', 'hill', 'home', 'away', 'pull', 'lent', 'ribbon', 'second', 'mark', 'disc'] as const;
const LOOKS = new Map(BANDS.map((b) => [b.id, Object.fromEntries(TINTS.map((k) => [k, rgb(b.look[k])])) as Record<(typeof TINTS)[number], V3>]));
const RING = 128, FINE = 8, ease = (x: number) => { const t = clamp(x, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); }, out = (x: number) => 1 - (1 - clamp(x, 0, 1)) ** 3;
const VOICED = ['lead', 'counter', 'answer'] as const;
interface Down { x: number; y: number; t: number; id: number; mode: 'draw' | 'wait' | 'bend' | 'hold' | 'reply' }
export type Phase = 'draw' | 'play';
export interface Hooks { drawn(l: Line, pts: Pt[]): void; reply(l: Line): void; bend(l: Line): void; hold(on: boolean): void; frame(beat: number): void }

export class World {
  phase: Phase = 'draw';
  ghost = 0;
  /** Lines that draw themselves while nobody else is: ours, or the one that came with the link. */
  examples: readonly Line[] = READY;
  private land: Land | null = null; private g: CanvasRenderingContext2D; private raf = 0; private off = new AbortController(); private ro: ResizeObserver;
  private w = 1; private h = 1; private dpr = 1; private last = 0; private clock = 0; private born = performance.now();
  private vp = new Float32Array(16); private eye: V3 = [0, 0, 0]; private turn = 0; private now = -2; private lean = 0;
  private a = new Uint8Array(RING * 4 * 4); private b = new Uint8Array(RING * 4 * 4); private af = new Float32Array(RING * 4 * 4); private at = new Float32Array(RING * 4 * 4); private bf = new Float32Array(RING * 4 * 4); private bt = new Float32Array(RING * 4 * 4);
  private y = VOICED.map(() => new Float32Array(RING * FINE).fill(2.4)); private yt = VOICED.map(() => new Float32Array(RING * FINE).fill(2.4)); private wid = VOICED.map(() => new Float32Array(RING * FINE)); private widt = VOICED.map(() => new Float32Array(RING * FINE));
  private parts: Record<Role, Note[]> = { lead: [], counter: [], bass: [], chords: [], pulse: [], answer: [] };
  private version = -1; private col = structuredClone(LOOKS.get('strings')!); private form: [number, number] = [0, 0]; private mixf = 1; private mid = 74; private lift = 0;
  private ribs = VOICED.map(() => new Float32Array(7 * 1400)); private scene: Scene; private px = new Float32Array(600); private pn = 0;
  private stroke: { x: number; y: number; t: number }[] = []; private down: Down | null = null; private pull = { on: false, x: 0, y: 0, off: 0, vel: 0, beat: 0, sent: 0 }; private left = 0; private hits = 0; private mx = 0.5; private my = 0.5;
  private cloud: Pt[] = []; private hand = 0;

  constructor(private gl: HTMLCanvasElement, private ink: HTMLCanvasElement, private player: () => Player | null, public band: Band, private calm: () => boolean, private font: string, private hooks: Hooks) {
    this.g = ink.getContext('2d')!;
    try { this.land = new Land(gl); } catch { this.land = null; }
    this.scene = { vp: this.vp, eye: this.eye, now: 0, beat: 0, form: this.form, mixf: 1, sky: this.col.sky, low: this.col.low, ground: this.col.ground, hill: this.col.hill, second: this.col.second, disc: this.col.disc, horizon: 0, aspect: 1, moon: [0.5, 0.5, 0.1], phase: 0.25, dawn: 0, road: 1, hills: 1, time: 0, hit: 0, travel: 0, ribbons: this.ribs.map((data, i) => ({ data, count: 0, col: i ? this.col.second : this.col.ribbon, alpha: 1 })) };
    this.paint(band, true);
    const o = { signal: this.off.signal };
    ink.addEventListener('pointerdown', this.onDown, o); ink.addEventListener('pointermove', this.onMove, o); ink.addEventListener('pointerup', this.onUp, o); ink.addEventListener('pointercancel', this.onUp, o); ink.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    document.addEventListener('visibilitychange', () => { cancelAnimationFrame(this.raf); if (!document.hidden) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }, o);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(ink); this.size(); this.raf = requestAnimationFrame(this.frame);
  }
  dispose() { cancelAnimationFrame(this.raf); this.off.abort(); this.ro.disconnect(); this.land?.dispose(); }
  private size() { const r = this.ink.getBoundingClientRect(); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = Math.min(2, devicePixelRatio || 1); for (const c of [this.gl, this.ink]) { c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr); } }

  /** New colours and landform. They arrive over a bar, not at once. */
  paint(band: Band, now = false) { this.band = band; if (now) { const l = LOOKS.get(band.id)!; for (const k of TINTS) for (let i = 0; i < 3; i++) this.col[k][i] = l[k][i]; this.form[0] = this.form[1] = band.look.form; this.mixf = 1; } else if (band.look.form !== this.form[1]) { this.form[0] = this.mixf > 0.5 ? this.form[1] : this.form[0]; this.form[1] = band.look.form; this.mixf = 0; } }
  /** A finished line turns into the road ahead. */
  go(pts: Pt[] | null) { this.cloud = pts ?? this.examples[this.ghost].y.map((y, i) => this.ghostAt(i / (N - 1), y)); this.phase = 'play'; this.left = performance.now(); this.version = -1; this.now = -2; }
  back() { this.phase = 'draw'; this.stroke = []; this.born = performance.now(); this.ghost = (this.ghost + 1) % this.examples.length; this.version = -1; }

  /* Camera: straight on while drawing, then over the shoulder of the music. */
  private camera(dt: number) {
    const tall = this.w / this.h < 0.8, to = this.phase === 'play' ? (this.calm() ? 1 : ease((performance.now() - this.left - 260) / 1700)) : 0; this.turn = this.phase === 'play' ? to : this.calm() ? 0 : Math.max(0, this.turn - dt * 1.4);
    const k = ease(this.turn), m = (a: number, b: number) => a + (b - a) * k, sway = this.calm() ? 0 : 1, sx = (this.mx - 0.5) * sway, sy = (this.my - 0.5) * sway; this.lean += ((this.phase === 'play' ? this.lift : 0) - this.lean) * Math.min(1, dt * 0.8);
    const eye: V3 = [m(0, tall ? -5.5 : -8.6) + sx * m(0.5, 1), m(3.1, tall ? 7.2 : 6.1) + this.lean * 0.6 - sy * 0.7, m(tall ? 20 : 15.5, tall ? 13.5 : 10.4)], look: V3 = [m(0, tall ? 3.7 : 8.6), m(3.1, tall ? 0.6 : 0.5) + this.lean * 0.5, m(0, tall ? -2 : -3.4)], fov = m(tall ? 40 : 38, tall ? 52 : 40) * Math.PI / 360;
    for (let i = 0; i < 3; i++) this.eye[i] = eye[i];
    const f = [look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]], fl = Math.hypot(f[0], f[1], f[2]); f[0] /= fl; f[1] /= fl; f[2] /= fl; const rl = Math.hypot(f[0], f[2]), r = [-f[2] / rl, 0, f[0] / rl], u = [-r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1]];
    const t = 1 / Math.tan(fov), as = this.w / this.h, n = 0.3, z = 160, A = (z + n) / (n - z), B = (2 * z * n) / (n - z), d = (v: number[]) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]), v = this.vp;
    v[0] = (r[0] * t) / as; v[4] = (r[1] * t) / as; v[8] = (r[2] * t) / as; v[12] = (d(r) * t) / as; v[1] = u[0] * t; v[5] = u[1] * t; v[9] = u[2] * t; v[13] = d(u) * t; v[2] = -f[0] * A; v[6] = -f[1] * A; v[10] = -f[2] * A; v[14] = -d(f) * A + B; v[3] = f[0]; v[7] = f[1]; v[11] = f[2]; v[15] = d(f);
  }
  private sx = 0; private sy = 0; private sw = 1;
  /** World to screen pixels; the result is left in sx, sy and sw (pixels for one unit). */
  private put(x: number, y: number, z: number) { const v = this.vp, w = Math.max(0.05, v[3] * x + v[7] * y + v[11] * z + v[15]); this.sx = ((v[0] * x + v[4] * y + v[8] * z + v[12]) / w * 0.5 + 0.5) * this.w; this.sy = (0.5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * 0.5) * this.h; this.sw = (Math.hypot(v[1], v[5], v[9]) * this.h * 0.5) / w; return v[3] * x + v[7] * y + v[11] * z + v[15] > 0.4; }
  private yOf(m: number) { return 2.5 + 2.7 * Math.tanh(((m - this.mid) * 0.17) / 2.7); }

  /* What the music says the land should look like. */
  private read(p: Player) {
    this.version = p.version; const P = this.parts; for (const k in P) P[k as Role].length = 0;
    for (const s of p.pieces) for (const n of s.notes) if (!n.voice || n.p === 'pulse' || n.voice === 'lowstrings') P[n.p].push(n);
    const [bl, bh] = this.band.range.bass, from = Math.floor(Math.max(this.now, 0)) - 26, L = LOOKS.get(this.band.id)!; this.mid = this.band.range.lead;
    const low = P.bass.filter((n) => n.d >= 0.4);
    for (let q = 0; q < RING * 4; q++) {
      const beat = from + q / 4, i = mod(from * 4 + q, RING * 4) * 4, s = p.slotAt(Math.max(0, beat)), c = s?.c, root = low.findLast((n) => n.t <= beat + 0.01)?.m ?? bl, piece = p.pieceAt(Math.max(0, beat)), e = piece?.energy[clamp(Math.floor((beat - piece.t0) / 4), 0, piece.bars - 1)] ?? 0.2;
      this.at[i] = clamp((root - bl) / (bh - bl), 0, 1) * (0.35 + e * 0.65); this.at[i + 1] = c ? { T: 0.15, S: 0.5, D: 0.95 }[c.fn] : 0.2; this.at[i + 2] = e;
      const k = !c ? L.home : c.why === 'borrowed' ? L.lent : c.fn === 'T' ? L.home : c.fn === 'S' ? L.away : L.pull; for (let j = 0; j < 3; j++) this.bt[i + j] = k[j]; this.bt[i + 3] = s ? (piece.slots.indexOf(s) % 2 ? 0.8 : 0.2) : 0.2;
    }
    VOICED.forEach((r, v) => {
      const ns = P[r]; let i = 0;
      for (let q = 0; q < RING * FINE; q++) {
        const beat = from + q / FINE, k = mod(from * FINE + q, RING * FINE); while (i < ns.length - 1 && ns[i + 1].t <= beat + 1e-6) i++;
        const n = ns[i], nx = ns[i + 1]; if (!n) { this.widt[v][k] = 0; continue; }
        const gap = nx ? nx.t - n.t : 9, w = Math.min(0.6, gap * 0.7), f = nx && beat > nx.t - w ? ease((beat - nx.t + w) / w) : 0, y0 = this.yOf(n.m), y1 = nx ? this.yOf(nx.m) : y0;
        this.yt[v][k] = y0 + (y1 - y0) * f; const on = beat >= n.t - 0.4 && beat <= n.t + n.d + 0.1; this.widt[v][k] = on ? 0.55 + n.v * 0.6 : v === 2 || beat < ns[0].t - 0.4 || gap > 6 ? 0 : 0.3;
        if (!v) this.at[mod(Math.floor(beat * 4), RING * 4) * 4 + 3] = clamp((this.yt[0][k] - 0.8) / 5, 0, 1);
      }
    });
  }
  /** While nothing plays, the hills copy whatever is being drawn. */
  private echoLine(u: number, y: number) { const x = (u - 0.5) * this.span(); for (let q = -3; q <= 3; q++) { const i = mod(Math.round(x * 4) + q, RING * 4) * 4; this.at[i + 3] = clamp(y * 1.25 - 0.12, 0, 1); } }
  private span() { return ((15.5 * Math.tan((38 * Math.PI) / 360) * 2 * this.w) / this.h) * 1.35; }
  private ghostAt(u: number, y: number): Pt { const s = this.w < 700 ? 0.08 : 0.14; return { x: s + u * (1 - 2 * s), y: 0.25 + y * 0.38, t: 0 }; }

  private melt(dt: number) {
    const k = this.calm() ? 1 : 1 - Math.exp(-dt * 7), c = this.calm() ? 1 : 1 - Math.exp(-dt * 2.4), l = LOOKS.get(this.band.id)!;
    for (let i = 0; i < this.af.length; i++) { this.af[i] += (this.at[i] - this.af[i]) * k; this.a[i] = this.af[i] * 255; this.bf[i] = i % 4 === 3 ? this.bt[i] : this.bf[i] + (this.bt[i] - this.bf[i]) * k; this.b[i] = this.bf[i] * 255; }
    for (let v = 0; v < 3; v++) { const y = this.y[v], yt = this.yt[v], w = this.wid[v], wt = this.widt[v]; for (let i = 0; i < y.length; i++) { y[i] += (yt[i] - y[i]) * k; w[i] += (wt[i] - w[i]) * k; } }
    for (const t of TINTS) for (let i = 0; i < 3; i++) this.col[t][i] += (l[t][i] - this.col[t][i]) * c;
    this.mixf = Math.min(1, this.mixf + (this.calm() ? 1 : dt / 1.6));
  }

  /** How lit each player is: silenced ones go dark in the land as well as in the sound. */
  private lit: Record<Role, number> = { lead: 1, counter: 1, bass: 1, chords: 1, pulse: 1, answer: 1 };
  private frame = (time: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (time - this.last) / 1000 || 0.016), calm = this.calm(), p = this.player(), beat = p && this.phase === 'play' ? p.beat() : -1; this.last = time; if (!p || p.playing || this.phase === 'draw') this.clock += dt;
    if (this.phase === 'play') { const b = p && p.pieces.length && beat > -50 && (beat !== -1 || this.now > -0.9) ? Math.max(-2, beat) : -2; this.now = calm ? Math.floor(Math.max(0, b) / 4) * 4 : b; if (p && p.pieces.length && p.version !== this.version) this.read(p); } else this.now = 0;
    const real = this.phase === 'play' ? Math.max(-2, beat) : 0, look = p && this.phase === 'play' && p.pieces.length ? p.bandAt(real) : null; if (look && look !== this.band && p) { this.paint(look); this.read(p); }
    // Lift the camera with the music.
    if (p?.pieces.length) { const i = mod(Math.floor(Math.max(0, real) * 4), RING * 4) * 4; this.lift = this.af[i + 2] ?? 0; }
    if (this.phase === 'draw') this.idle(time, calm);
    this.camera(dt); this.melt(dt); this.flex(dt, real);
    const s = this.scene, piece = p?.pieceAt(Math.max(0, real)), round = piece ? clamp(((piece.index % 6) + (real - piece.t0) / (piece.bars * 4)) / 6, 0, 1) : 0.12, tall = this.w / this.h < 0.8;
    this.hits *= Math.exp(-dt * 5);
    s.now = this.now; s.beat = calm ? 0 : this.phase === 'play' ? real : this.clock * 0.7; s.mixf = ease(this.mixf); s.aspect = this.w / this.h; s.time = calm ? 0 : this.clock; s.hit = this.hits; s.travel = ease(this.turn); s.dawn = this.phase === 'play' ? clamp((real - 250) / 420, 0, 1) : 0; s.phase = 0.02 + 0.96 * (round < 0.7 ? round * 0.72 : 0.504 + (round - 0.7) * 1.6);
    this.put(this.eye[0] + (this.vp[3]) * 1000, 0, this.eye[2] + (this.vp[11]) * 1000); s.horizon = 1 - (2 * this.sy) / this.h; const k = ease(this.turn); s.moon = tall ? [0.8, 0.8, 0.055] : [0.62 - k * 0.12, 0.52 + k * 0.24, 0.15];
    for (const r of ROLES) this.lit[r] += ((p && this.phase === 'play' && !p.on(r) ? 0 : 1) - this.lit[r]) * (calm ? 1 : 1 - Math.exp(-dt * 6)); s.road = this.lit.chords; s.hills = this.lit.bass;
    this.weave(real); for (let i = 0; i < 3; i++) s.ribbons[i].alpha = this.phase === 'play' ? out((time - this.left - 1500) / 500) * (0.12 + 0.88 * this.lit[VOICED[i]]) : 0;
    if (calm && this.phase === 'play') for (let i = 0; i < 3; i++) s.ribbons[i].alpha = 0.12 + 0.88 * this.lit[VOICED[i]];
    this.land?.draw(s, this.a, this.b);
    this.sketch(time, real, p); this.hooks.frame(this.phase === 'play' ? beat : -9);
  };

  /** Ribbons as strips of paper with a lit side, rebuilt each frame from the pitch rings. */
  private weave(real: number) {
    const step = 1 / FINE, start = Math.floor((this.now - 12) * FINE) / FINE; this.pn = 0;
    for (let v = 0; v < 3; v++) {
      const d = this.ribs[v], z = [0.2, -2.3, 1.7][v], deep = [0.85, 0.34, 0.4][v], ns = this.parts[VOICED[v]]; let i = 0, c = 0, ni = 0;
      while (ni < ns.length - 1 && ns[ni + 1].t <= real) ni++;
      const n = ns[ni], age = n && real >= n.t ? real - n.t : 9, amp = this.calm() ? 0 : 0.26 * Math.exp(-age * 3.2) * (v ? 0.6 : 1);
      for (let b = start; b < this.now + 60; b += step) {
        const k = mod(Math.round(b * FINE), RING * FINE), k2 = (k + 1) % (RING * FINE), x = b - this.now, dist = Math.abs(b - real); let y = this.y[v][k]; const w = this.wid[v][k];
        if (dist < 5) y += amp * Math.sin(dist * 4.2 - age * 17) * Math.exp(-dist * 0.7);
        if (!v && this.pull.off) y += this.pull.off * Math.exp(-(((b - this.pull.beat) / 1.5) ** 2));
        const slope = (this.y[v][k2] - this.y[v][k]) * FINE, shade = clamp(0.62 + slope * 0.16, 0.1, 1), half = deep * w * 0.5;
        if (!v && x > -3 && x < 40 && this.pn < 598 && (i % 2 === 0)) { this.put(x, y, z); this.px[this.pn++] = this.sx; this.px[this.pn++] = this.sy; } i++;
        for (const e of [half, -half]) { d[c++] = x; d[c++] = y + (e > 0 ? 0 : 0.05 * w); d[c++] = z + e; d[c++] = shade; d[c++] = b - real; d[c++] = e > 0 ? 0 : 1; d[c++] = clamp(w * 5, 0, 1) * (v ? clamp((x + 7) / 4, 0, 1) : 1); }
      }
      this.scene.ribbons[v].count = c / 7;
    }
  }

  /* The flat layer: the stroke, falling marks, beads, chord names, the star map. */
  private sketch(time: number, real: number, p: Player | null) {
    const { g, w, h } = this, calm = this.calm(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    if (!this.land) { g.fillStyle = css(this.col.sky); g.fillRect(0, 0, w, h); }
    if (this.phase === 'play' && p?.pieces.length) {
      const show = calm ? 1 : clamp((time - this.left - 1300) / 700, 0, 1); g.globalAlpha = show;
      this.names(p, real); this.marks(real); this.beads(real); this.stars(p, real); g.globalAlpha = 1;
      if (show < 1) this.becoming(time);
    }
    if (this.down && (this.down.mode === 'draw' || this.down.mode === 'reply') && this.stroke.length > 1) this.brush(this.stroke, this.down.mode === 'reply' ? css(this.col.second) : css(this.col.ribbon), 1);
    if (this.pull.on) { g.strokeStyle = css(this.col.ribbon); g.lineWidth = 2; g.beginPath(); g.arc(this.pull.x, this.pull.y, 17, 0, 7); g.stroke(); }
  }
  /** A tapered stroke: thin where the hand was fast. */
  private brush(pts: { x: number; y: number; t: number }[], colour: string, wide: number, upto = 1) {
    const { g } = this, n = Math.max(2, Math.floor(pts.length * upto)); g.strokeStyle = colour;
    for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i], v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(4, b.t - a.t), t = Math.min(1, i / 8, (n - i + 2) / 5); g.lineWidth = Math.max(1.4, (8.5 - Math.min(5, v * 1.9)) * t) * wide; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
  }
  private idle(time: number, calm: boolean) {
    if (this.down?.mode === 'draw') return;
    // An example draws itself, waits, lets go, and another one starts.
    const l = this.examples[this.ghost], t = (time - this.born - 350) / 1000, secs = 2.1; if (!calm && t > secs + 3.6 && this.examples.length > 1) { this.ghost = (this.ghost + 1) % this.examples.length; this.born = time; return; }
    const u = calm ? 1 : ease(clamp(t / secs, 0, 1)) * 0.6 + clamp(t / secs, 0, 1) * 0.4, n = Math.max(0, Math.round(u * 160)); this.stroke.length = 0;
    for (let i = 0; i <= n; i++) { const k = i / 160, q = this.ghostAt(k, at(l.y, k)); this.stroke.push({ x: q.x * this.w, y: (1 - q.y) * this.h, t: i * 14 }); this.echoLine(q.x, q.y); }
    this.hand = calm ? 1 : clamp(t * 3, 0, 1) * (this.examples.length > 1 ? 1 - clamp((t - secs - 2.9) / 0.6, 0, 1) : 1);
    queueMicrotask(() => { if (this.phase !== 'draw' || this.down || this.stroke.length < 2 || this.hand < 0.03) return; const { g } = this; this.brush(this.stroke, css(this.col.ribbon.map((v, i) => this.col.low[i] + (v - this.col.low[i]) * 0.78 * this.hand)), 0.8); const e = this.stroke.at(-1)!; if (u < 1) { g.fillStyle = css(this.col.second, this.hand); g.beginPath(); g.arc(e.x, e.y, 9, 0, 7); g.fill(); } });
  }
  /** The first moment: the stroke is let go, rings like a string, and lies down along the road. */
  private becoming(time: number) {
    const { g, w, h } = this, t = time - this.left, k = ease((t - 240) / 1350), ring = 20 * Math.exp(-t / 260) * Math.sin(t / 21), pts = this.cloud, fade = 1 - out((t - 1500) / 450); if (fade <= 0) return;
    g.globalAlpha = fade; g.strokeStyle = css(this.col.ribbon); const m = 120; let ox = 0, oy = 0;
    for (let i = 0; i <= m; i++) {
      const u = i / m, f = u * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), a = pts[j], b = pts[j + 1], x0 = (a.x + (b.x - a.x) * (f - j)) * w, y0 = (1 - a.y - (b.y - a.y) * (f - j)) * h, beat = u * 32, q = mod(Math.round(beat * FINE), RING * FINE); this.put(beat - this.now, this.y[0][q], 0.2);
      const x = x0 + (this.sx - x0) * k, y = y0 + (this.sy - y0) * k + ring * Math.sin(u * Math.PI) * Math.cos(u * 22); g.lineWidth = Math.max(0.8, 7 + (clamp(this.sw * 0.12, 1, 16) - 7) * k); if (i) { g.beginPath(); g.moveTo(ox, oy); g.lineTo(x, y); g.stroke(); } ox = x; oy = y;
    }
    // The notes it was heard as.
    const pop = clamp((t - 120) / 500, 0, 1); g.fillStyle = css(this.col.second); for (const n of this.parts.lead) { if (n.t >= 32) break; const u = (n.t + 0.2) / 32; if (u > pop * 1.05) break; const f = u * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), a = pts[j], b = pts[j + 1]; this.put(n.t - this.now, this.yOf(n.m), 0.2); const x0 = (a.x + (b.x - a.x) * (f - j)) * w, y0 = (1 - a.y - (b.y - a.y) * (f - j)) * h, s = Math.min(1, (pop * 1.05 - u) * 9); g.beginPath(); g.arc(x0 + (this.sx - x0) * k, y0 + (this.sy - y0) * k, (7 + 5 * Math.sin(s * Math.PI)) * s * (1 - k * 0.5), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  /** Chord names, painted on the ground where each chord begins. */
  private names(p: Player, real: number) {
    const { g } = this, base = g.globalAlpha; g.globalAlpha = base * (0.15 + 0.85 * this.lit.chords); g.textBaseline = 'alphabetic';
    for (const s of p.pieces) for (const c of s.slots) {
      const x = c.t - this.now; if (x < -7 || x > 34) continue;
      const X = x + 0.18, Z = 2.1, G = -0.5 + { T: 0.075, S: 0.25, D: 0.475 }[c.c.fn]; if (!this.put(X, G, Z)) continue; const ax = this.sx, ay = this.sy; this.put(X + 1, G, Z); const bx = this.sx - ax, by = this.sy - ay; this.put(X, G, Z - 1); const cx = this.sx - ax, cy = this.sy - ay, here = real >= c.t && real < c.t + c.d, k = 1.05 / 100;
      g.save(); g.transform(bx * k, by * k, -cx * k, -cy * k, ax, ay); g.font = `700 100px ${this.font}`; g.fillStyle = here ? css(this.col.ribbon) : css(this.col.sky, real > c.t ? 0.5 : 0.78); g.fillText(c.c.name, 0, 0, c.d * 86); g.restore();
    }
    g.globalAlpha = base;
  }
  /** Percussion falls so that it lands exactly when it sounds, then leaves a mark on the road. */
  private marks(real: number) {
    const { g } = this, calm = this.calm(), form = this.band.look.form, whole = g.globalAlpha, base = whole * this.lit.pulse;
    for (const n of this.parts.pulse) {
      const x = n.t - this.now, a = n.t - real; if (x < -9) continue; if (a > 2.6) break;
      const v = n.voice ?? 'pizz', big = v === 'kick' || v === 'softkick' || v === 'timp' || v === 'taiko' || v === 'ge', tiny = v === 'hat' || v === 'shaker' || v === 'brush' || v === 'te' || v === 'rim', z = big ? 0.9 : tiny ? -1.9 + ((n.t * 4) % 3) * 0.2 : v === 'pizz' ? -1.2 + (n.m % 5) * 0.35 : -0.9, G = -0.42;
      if (v === 'swell' || v === 'riser') continue;
      const fall = a > 0 && !calm ? (a / 2.6) ** 1.35 * 9 : 0, size = (big ? 0.55 : tiny ? 0.15 : 0.32) * (0.5 + n.v * 0.6); if (!this.put(x, G + fall, z)) continue;
      const X = this.sx, Y = this.sy, S = this.sw; g.fillStyle = g.strokeStyle = css(this.col.mark); g.globalAlpha = base * (a > 0 ? 0.25 + 0.75 * (1 - a / 2.6) : Math.max(0.2, 0.85 - Math.max(0, -a) * 0.09));
      if (a > 0 && !calm) {
        const len = size * S * (form === 1 ? 1 : 1.5 + a * 1.6);
        if (form === 1) g.fillRect(X - size * S * 0.5, Y - size * S, size * S, size * S); else { g.lineWidth = Math.max(1, size * S * (form === 3 ? 0.36 : form === 4 ? 0.34 : 0.2)); g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y - len); g.stroke(); }
      } else {
        const age = Math.max(0, -a), r = size * S * (1 + (calm ? 0 : 1.6 * out(age * 1.6))); if (big && age < 0.12) this.hits = Math.max(this.hits, n.v);
        this.put(x + 1, G, z); const tilt = 0.34; g.lineWidth = Math.max(1, size * S * 0.16 * (1 - Math.min(0.8, age * 0.4)));
        if (form === 1) { this.put(x, G, z - size); const ux = this.sx - X, uy = this.sy - Y; this.put(x + size, G, z); g.beginPath(); g.moveTo(X, Y); g.lineTo(this.sx, this.sy); g.lineTo(this.sx + ux, this.sy + uy); g.lineTo(X + ux, Y + uy); g.closePath(); g.fill(); }
        else { g.beginPath(); g.ellipse(X, Y, r, r * tilt, 0, 0, 7); g.stroke(); if (form === 4 && !calm && age < 2) { g.globalAlpha *= 0.5; g.beginPath(); g.ellipse(X, Y, r * (1.3 + age), r * tilt * (1.3 + age), 0, 0, 7); g.stroke(); } }
      }
    }
    g.globalAlpha = whole;
  }
  /** Notes on the ribbon: they jump when they are played. */
  private beads(real: number) {
    const { g } = this, base = g.globalAlpha; for (const [v, r] of [[0, 'lead'], [2, 'answer'], [1, 'counter']] as const) for (const n of this.parts[r]) {
      const x = n.t - this.now; if (x < -8) continue; if (x > 30) break; const age = real - n.t, on = age >= 0 && age < n.d, hop = age >= 0 && !this.calm() ? Math.sin(Math.min(1, age * 1.7) * Math.PI) * (v ? 0.35 : 0.75) * n.v * Math.exp(-age) : 0, k = mod(Math.round(n.t * FINE), RING * FINE);
      let y = this.y[v][k]; if (!v && this.pull.off) y += this.pull.off * Math.exp(-(((n.t - this.pull.beat) / 1.5) ** 2));
      if (!this.put(x, y + 0.16 + hop, [0.2, -2.3, 1.7][v])) continue; const s = this.sw * (v ? 0.09 : 0.13) * (on ? 1.5 : 1); g.globalAlpha = base * (0.1 + 0.9 * this.lit[r]) * clamp((34 - x) / 12, 0, 1) * (v ? clamp((x + 7) / 4, 0, 1) : 1) * (age > n.d ? 0.55 : 1); g.fillStyle = on ? css(v ? this.col.ribbon : this.col.second) : age > 0 ? css(v ? this.col.second : this.col.ribbon) : css(this.col.sky); g.strokeStyle = css(v ? this.col.second : this.col.ribbon); g.lineWidth = Math.max(1, this.sw * 0.025); g.beginPath(); g.arc(this.sx, this.sy, Math.max(1.2, s), 0, 7); g.fill(); if (age <= 0) g.stroke();
    }
    g.globalAlpha = base;
    if (this.calm()) { this.put(real - this.now, 0, 0); g.strokeStyle = css(this.col.second); g.lineWidth = 2; g.beginPath(); g.moveTo(this.sx, this.sy); this.put(real - this.now, 6, 0); g.lineTo(this.sx, this.sy); g.stroke(); }
  }
  /** In the development the stars join up: the two bars being played, as a map. */
  private stars(p: Player, real: number) {
    const s = p.pieceAt(Math.max(0, real)); if (!s?.ops.length || this.w < 700) return; const { g, w, h } = this, base = g.globalAlpha, i = Math.floor((real - s.t0) / 8), t0 = s.t0 + i * 8, ns = this.parts.lead.filter((n) => n.t >= t0 - 0.01 && n.t < t0 + 7.99), u = (real - t0) / 8; if (!ns.length) return;
    const lo = Math.min(...ns.map((n) => n.m)), hi = Math.max(...ns.map((n) => n.m)), X = (t: number) => w * 0.56 + ((t - t0) / 8) * w * 0.3, Y = (m: number) => h * 0.29 - ((m - lo) / Math.max(7, hi - lo)) * h * 0.15; g.globalAlpha = base * Math.min(1, u * 8, (1 - u) * 10); g.strokeStyle = css(this.col.second, 0.75); g.lineWidth = 1.8;
    g.beginPath(); ns.forEach((n, k) => { if (n.t > real) return; const a = ns[k + 1]; g.moveTo(X(n.t), Y(n.m)); if (a) { const f = clamp((real - n.t) / Math.max(0.01, a.t - n.t), 0, 1); g.lineTo(X(n.t) + (X(a.t) - X(n.t)) * f, Y(n.m) + (Y(a.m) - Y(n.m)) * f); } }); g.stroke();
    for (const n of ns) { const on = real >= n.t && real < n.t + n.d; g.fillStyle = css(on ? this.col.second : this.col.ribbon); g.beginPath(); g.arc(X(n.t), Y(n.m), on ? 7 : 3.6, 0, 7); g.fill(); } g.globalAlpha = base;
  }

  /* The hand */
  private grabbable(x: number, y: number) { let d = 1e9; for (let i = 0; i < this.pn; i += 2) d = Math.min(d, Math.hypot(this.px[i] - x, this.px[i + 1] - y)); return d < 40; }
  private onDown = (e: PointerEvent) => {
    if (this.down || e.button) return; const r = this.ink.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; this.ink.setPointerCapture(e.pointerId); const t = performance.now();
    if (this.phase === 'draw') { this.stroke = [{ x, y, t }]; for (let i = 3; i < this.at.length; i += 4) this.at[i] = 0; this.down = { x, y, t, id: e.pointerId, mode: 'draw' }; return; }
    const p = this.player(); if (!p?.pieces.length || !p.playing) return;
    if (this.grabbable(x, y)) { this.down = { x, y, t, id: e.pointerId, mode: 'bend' }; this.pull.on = true; this.pull.x = x; this.pull.y = y; this.ink.style.cursor = 'grabbing'; return; }
    const d: Down = { x, y, t, id: e.pointerId, mode: 'wait' }; this.down = d; this.stroke = [{ x, y, t }]; setTimeout(() => { if (this.down === d && d.mode === 'wait') { d.mode = 'hold'; this.hooks.hold(true); } }, 260);
  };
  private onMove = (e: PointerEvent) => {
    const r = this.ink.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, d = this.down; this.mx += (x / this.w - this.mx) * 0.2; this.my += (y / this.h - this.my) * 0.2;
    if (!d) { this.ink.style.cursor = this.phase === 'draw' ? 'crosshair' : this.grabbable(x, y) ? 'grab' : 'default'; return; } if (d.id !== e.pointerId) return;
    if (d.mode === 'bend') { this.pull.x = x; this.pull.y = y; return; }
    if (d.mode === 'wait' && Math.hypot(x - d.x, y - d.y) > 9) d.mode = 'reply';
    if (d.mode === 'draw' || d.mode === 'reply') for (const q of e.getCoalescedEvents?.() ?? [e]) { const px = q.clientX - r.left, py = q.clientY - r.top, l = this.stroke.at(-1)!; if (Math.hypot(px - l.x, py - l.y) < 1.5) continue; this.stroke.push({ x: px, y: py, t: q.timeStamp || performance.now() }); if (d.mode === 'draw') this.echoLine(px / this.w, 1 - py / this.h); }
  };
  private onUp = (e: PointerEvent) => {
    const d = this.down; if (!d || d.id !== e.pointerId) return; this.down = null; this.ink.style.cursor = '';
    if (d.mode === 'hold') this.hooks.hold(false);
    if (d.mode === 'bend') { this.pull.on = false; return; }
    if (d.mode !== 'draw' && d.mode !== 'reply') return;
    const s = this.stroke, h0 = d.mode === 'draw' ? 0 : Math.min(...s.map((q) => q.y)), h1 = d.mode === 'draw' ? this.h : Math.max(...s.map((q) => q.y)), room = Math.max(h1 - h0, this.h * 0.3), pts = s.map((q) => ({ x: q.x / this.w, y: 1 - (q.y - h0) / room, t: q.t })), l = read(pts); this.stroke = [];
    if (!l) { this.born = performance.now(); return; } if (d.mode === 'draw') this.hooks.drawn(l, s.map((q) => ({ x: q.x / this.w, y: 1 - q.y / this.h, t: q.t }))); else this.hooks.reply(l);
  };
  /** Bending: the ribbon stays under the finger; the line it was made from is changed a few times a second. */
  private flex(dt: number, real: number) {
    const q = this.pull, p = this.player();
    if (!q.on || !p?.pieces.length) { q.vel += (-q.off * 240 - q.vel * 13) * dt; q.off += q.vel * dt; if (Math.abs(q.off) < 0.003 && Math.abs(q.vel) < 0.02) q.off = q.vel = 0; return; }
    let best = 0, low = 1e9; for (let i = 0; i < this.pn; i += 2) { const d = Math.abs(this.px[i] - q.x); if (d < low) { low = d; best = i / 2; } }
    const b = Math.max(real + 0.5, this.now - 3 + best / 4 + 0.125), y = this.y[0][mod(Math.round(b * FINE), RING * FINE)]; this.put(b - this.now, y, 0.2); const want = clamp(y + (this.sy - q.y) / this.sw, 0.4, 7) - y; q.off += (want - q.off) * Math.min(1, dt * 30); q.vel = 0; q.beat = b;
    if (performance.now() - q.sent > 170 && Math.abs(want) > 0.12) { q.sent = performance.now(); this.hooks.bend(this.bent(p, b, want / 0.16)); }
  }
  /** Which part of the drawn line a beat came from, moved by a number of semitones. */
  bent(p: Player, beat: number, semis: number): Line {
    const s = p.pieceAt(beat), whole = (s.kind === 'intro' && !s.variation) || s.kind === 'theme' || s.kind === 'climax', op = s.ops[Math.floor((beat - s.t0) / 8)], tr = traits(p.line), steps = 4 + 7 * clamp(tr.range * 1.15, 0, 1), into = mod(beat - s.t0, 4), u = whole ? (beat - s.t0) / 32 : (op === 'augmentation' ? mod(beat - s.t0, 8) / 2 : op === 'backwards' ? 4 - into : into) / 32, dy = ((semis / 1.72) * Math.max(0.08, tr.range)) / steps * (op === 'inversion' ? -1 : 1);
    return bend(p.line, u, clamp(dy * 0.8, -0.3, 0.3));
  }
}
