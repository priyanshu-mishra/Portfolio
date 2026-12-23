/** The object itself: canvas drawing and hands. Strings run along u, are spaced along v; portrait swaps the axes. */
import { Modes, PARTIALS, PLAYED, STRINGS, SYMP, frequencies, noteName, pluck, ratioName, type TuningId } from './model';
import { Sound } from './audio';

export interface Answer { name: string; ratio: string; level: number }
export interface StringPlace { x: number; y: number }

const SAMPLES = 72;
const SHAPE = Array.from({ length: PARTIALS }, (_, n) => Float32Array.from({ length: SAMPLES + 1 }, (_, k) => Math.sin(((n + 1) * Math.PI * k) / SAMPLES)));
const rand = (seed: number) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;

export class Instrument {
  private ctx: CanvasRenderingContext2D;
  private art = document.createElement('canvas');
  private sound = new Sound();
  private modes = new Modes();
  private freqs: number[];
  private driver = new Int8Array(STRINGS).fill(-1);
  private peg = new Float32Array(STRINGS); private pegTo = new Float32Array(STRINGS);
  private hands = new Map<number, { u: number; v: number; t: number; held: number; slipped: number }>();
  private held = new Float32Array(PLAYED); private heldAt = new Float32Array(PLAYED);
  private w = 0; private h = 0; private len = 0; private portrait = false; private dpr = 1;
  private nut = 0; private bridge = 0; private gap = 0;
  private vPlayed = new Float32Array(PLAYED); private vSymp = new Float32Array(SYMP);
  private raf = 0; private last = 0; private clock = 0; private told = 0; private lastAnswers = '';
  private env = new Float32Array(SAMPLES + 1); private line = new Float32Array(SAMPLES + 1);
  private off = new AbortController();
  private ro: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    tuning: TuningId,
    public sympathy: number,
    private still: () => boolean,
    private onAnswers: (a: Answer[]) => void,
    private onPlaces: (p: StringPlace[]) => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.freqs = frequencies(tuning);
    const o = { signal: this.off.signal };
    canvas.addEventListener('pointerdown', this.down, o);
    canvas.addEventListener('pointermove', this.move, o);
    canvas.addEventListener('pointerup', this.up, o);
    canvas.addEventListener('pointercancel', this.up, o);
    document.addEventListener('visibilitychange', () => { this.sound.hush(document.hidden); this.wake(); }, o);
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(canvas);
  }

  dispose() { this.off.abort(); this.ro.disconnect(); cancelAnimationFrame(this.raf); this.sound.dispose(); }

  tune(id: TuningId) {
    const next = frequencies(id);
    next.forEach((f, s) => {
      const turn = 1200 * Math.log2(f / this.freqs[s]);
      if (Math.abs(turn) > 1) this.pegTo[s] += turn / 90;
    });
    this.freqs = next;
    // Old vibrations belong to the old pitches; let them die quickly in picture and sound.
    const stop = [];
    for (let i = 0; i < this.modes.e.length; i++) if (this.modes.level(i) > 1e-4) {
      stop.push({ i, f: next[Math.floor(i / PARTIALS)] * ((i % PARTIALS) + 1), a: 0, tau: 0.1, rise: 0.08, pan: 0, add: false });
    }
    if (stop.length) { stop.forEach((x) => this.modes.excite(x)); void this.sound.play(stop); }
    this.wake();
  }

  pluck(s: number, pos = 0.82, amp = 0.6) {
    const list = pluck(this.freqs, s, pos, amp, this.sympathy);
    for (const x of list) {
      this.modes.excite(x);
      if (x.add) this.driver[Math.floor(x.i / PARTIALS)] = s;
    }
    void this.sound.play(list);
    this.wake();
  }

  private layout() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = r.width; this.h = r.height; this.portrait = r.height > r.width;
    this.canvas.width = Math.round(r.width * this.dpr); this.canvas.height = Math.round(r.height * this.dpr);
    const P = this.portrait, len = (this.len = P ? this.h : this.w), cross = P ? this.w : this.h;
    this.nut = P ? 196 : Math.max(200, len * 0.17);
    this.bridge = P ? len - 290 : len * 0.855;
    const top = P ? 26 : 96, bottom = P ? cross - 26 : cross - (cross < 700 ? 170 : 196);
    this.gap = (bottom - top) / PLAYED;
    for (let i = 0; i < PLAYED; i++) this.vPlayed[i] = top + this.gap * (i + 0.5);
    for (let i = 0; i < SYMP; i++) this.vSymp[i] = top + 4 + ((bottom - top - 8) * i) / (SYMP - 1);
    this.onPlaces(Array.from({ length: PLAYED }, (_, i) => this.toScreen(this.nut - 30, this.vPlayed[i])));
    this.paintBody();
    this.wake();
  }

  private toScreen(u: number, v: number) { return this.portrait ? { x: v, y: u } : { x: u, y: v }; }

  private pegPlace(s: number): { u: number; v: number; r: number } {
    const P = this.portrait;
    if (s < PLAYED) return { u: this.nut - (P ? (s % 2 ? 122 : 84) : s % 2 ? 130 : 82), v: this.vPlayed[s], r: Math.min(P ? 18 : 23, this.gap * 0.36) };
    const i = s - PLAYED;
    return { u: this.bridge + (P ? (i % 2 ? 62 : 36) : (this.len - this.bridge) * (i % 2 ? 0.72 : 0.45)), v: this.vSymp[i], r: P ? 8 : 9 };
  }

  private frame = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); // a rAF timestamp can predate wake()
    this.last = now; this.clock += dt;
    this.modes.decay(dt);
    let busy = this.hands.size > 0;
    for (let s = 0; s < STRINGS; s++) {
      const d = this.pegTo[s] - this.peg[s];
      if (Math.abs(d) > 0.002) { this.peg[s] = this.still() ? this.pegTo[s] : this.peg[s] + d * Math.min(1, dt * 7); busy = true; }
    }
    this.draw();
    busy ||= this.modes.ringing();
    if (now - this.told > 200 || !busy) { this.told = now; this.report(); }
    if (busy && !document.hidden) this.raf = requestAnimationFrame(this.frame);
  };
  private wake() { if (!this.raf && !document.hidden) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }

  private report() {
    const out: Answer[] = [];
    for (let j = PLAYED; j < STRINGS; j++) {
      let level = 0;
      for (let m = 0; m < PARTIALS; m++) level += Math.max(0, this.modes.level(j * PARTIALS + m));
      const d = this.driver[j];
      if (level < 0.025 || d < 0) continue;
      const ratio = ratioName(this.freqs[j], this.freqs[d]);
      if (ratio) out.push({ name: noteName(j), ratio, level });
    }
    out.sort((a, b) => b.level - a.level).length = Math.min(out.length, 4);
    const key = out.map((a) => a.name + a.ratio).join();
    if (key !== this.lastAnswers) { this.lastAnswers = key; this.onAnswers(out); }
  }

  /* ---------- hands ---------- */
  private local(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return this.portrait ? { u: y, v: x } : { u: x, v: y };
  }
  private position(u: number) { return Math.min(0.97, Math.max(0.03, (u - this.nut) / (this.bridge - this.nut))); }
  private down = (e: PointerEvent) => {
    const p = this.local(e);
    if (p.u < this.nut - 6 || p.u > this.bridge + 6) return;
    e.preventDefault(); this.canvas.setPointerCapture(e.pointerId);
    let held = -1;
    for (let s = 0; s < PLAYED; s++) if (Math.abs(p.v - this.vPlayed[s]) < Math.min(20, this.gap * 0.4)) held = s;
    if (held >= 0) { this.heldAt[held] = this.position(p.u); this.held[held] = 0.01; }
    this.hands.set(e.pointerId, { ...p, t: e.timeStamp, held, slipped: -1 });
    this.wake();
  };
  private move = (e: PointerEvent) => {
    const hand = this.hands.get(e.pointerId); if (!hand) return;
    const p = this.local(e), speed = Math.abs(p.v - hand.v) / Math.max(8, e.timeStamp - hand.t);
    if (hand.held >= 0) {
      const s = hand.held, pull = p.v - this.vPlayed[s], max = this.gap * 0.62;
      this.heldAt[s] = this.position(p.u); this.held[s] = Math.max(-max, Math.min(max, pull)) || 0.01;
      if (Math.abs(pull) > max) { this.pluck(s, this.heldAt[s], 0.95); this.held[s] = 0; hand.held = -1; hand.slipped = s; }
    } else {
      for (let s = 0; s < PLAYED; s++) {
        const v = this.vPlayed[s];
        if (s !== hand.slipped && (hand.v - v) * (p.v - v) <= 0 && hand.v !== p.v) { this.pluck(s, this.position(p.u), Math.min(0.85, 0.28 + speed * 0.3)); hand.slipped = s; }
      }
    }
    hand.u = p.u; hand.v = p.v; hand.t = e.timeStamp;
    this.wake();
  };
  private up = (e: PointerEvent) => {
    const hand = this.hands.get(e.pointerId); if (!hand) return;
    this.hands.delete(e.pointerId);
    const s = hand.held;
    if (s >= 0) {
      if (e.type === 'pointerup') this.pluck(s, this.heldAt[s], 0.3 + 0.65 * Math.min(1, Math.abs(this.held[s]) / (this.gap * 0.62)));
      this.held[s] = 0;
    }
    this.wake();
  };

  /* ---------- drawing ---------- */
  private orient(c: CanvasRenderingContext2D) {
    const d = this.dpr;
    if (this.portrait) c.setTransform(0, d, d, 0, 0, 0); else c.setTransform(d, 0, 0, d, 0, 0);
  }

  private paintBody() {
    const art = this.art; art.width = this.canvas.width; art.height = this.canvas.height;
    const c = art.getContext('2d')!, len = this.len, cross = this.portrait ? this.w : this.h, rnd = rand(11);
    this.orient(c);
    c.fillStyle = '#2a120c'; c.fillRect(0, 0, len, cross);
    // Grain: long wandering fibres, a few dark, a few catching the light, with a swell around two knots.
    const knots = [[len * 0.38, cross * 0.22], [len * 0.72, cross * 0.81]];
    for (let i = 0; i < cross * 1.5; i++) {
      const v0 = rnd() * (cross + 80) - 40, phase = rnd() * 6, light = rnd() < 0.3;
      c.strokeStyle = light ? `rgba(208,122,68,${0.04 + rnd() * 0.13})` : `rgba(8,2,1,${0.1 + rnd() * 0.3})`;
      c.lineWidth = 0.4 + rnd() ** 3 * 3.4;
      c.beginPath();
      for (let u = -10; u <= len + 20; u += 14) {
        let v = v0 + Math.sin(u / 290 + phase * 0.25 + v0 / 90) * 9 + Math.sin(u / 83 + v0 / 31) * 2.2;
        for (const [ku, kv] of knots) { const d = v - kv; v += Math.sign(d || 1) * 30 * Math.exp(-(((u - ku) / 120) ** 2) - (d / 60) ** 2); }
        if (u < 0) c.moveTo(u, v); else c.lineTo(u, v);
      }
      c.stroke();
    }
    // Pores: tiny dashes along the grain.
    c.fillStyle = 'rgba(6,1,0,0.35)';
    for (let i = 0; i < (len * cross) / 420; i++) c.fillRect(rnd() * len, rnd() * cross, 2 + rnd() * 5, 0.8);
    // Lacquer: warm raking light from one corner, a broad soft reflection, dark edges.
    let g = c.createLinearGradient(0, 0, len * 0.55, cross * 1.3);
    g.addColorStop(0, 'rgba(255,170,90,0.20)'); g.addColorStop(0.45, 'rgba(120,30,16,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0.62)');
    c.fillStyle = g; c.fillRect(0, 0, len, cross);
    g = c.createLinearGradient(len * 0.18, -cross * 0.2, len * 0.62, cross * 1.1);
    for (const [at, a] of [[0.3, 0], [0.42, 0.1], [0.47, 0.035], [0.5, 0.08], [0.62, 0]]) g.addColorStop(at, `rgba(255,214,170,${a})`);
    c.fillStyle = g; c.fillRect(0, 0, len, cross);
    // Bone binding with a fine black and brass purfling along both edges of the board.
    const edge = this.portrait ? 9 : 62, far = this.portrait ? cross - 9 : cross - (cross < 700 ? 146 : 168);
    for (const [v, dir] of [[edge, 1], [far, -1]]) {
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, v + (dir > 0 ? 6 : -4), len, 4);
      c.fillStyle = '#d9c3a0'; c.fillRect(0, v - 3, len, 6);
      c.fillStyle = '#160a07'; c.fillRect(0, v + dir * 6, len, 2);
      c.fillStyle = '#9b6722'; c.fillRect(0, v + dir * 10, len, 1.2);
      c.fillStyle = 'rgba(40,18,8,0.55)'; for (let u = 7; u < len; u += 11) c.fillRect(u, v - 3, 1, 6);
    }
    this.rose(c, this.nut + (this.bridge - this.nut) * 0.7, (edge + far) / 2, Math.min((far - edge) * 0.23, this.portrait ? 82 : 112));
    this.bar(c, this.nut, this.vPlayed[0] - this.gap * 0.45, this.vPlayed[PLAYED - 1] + this.gap * 0.45, 9);
    this.bar(c, this.bridge, this.vPlayed[0] - this.gap * 0.48, this.vPlayed[PLAYED - 1] + this.gap * 0.48, this.portrait ? 16 : 22);
    // String ends: behind the nut to the pegs, behind the bridge to ivory hitch pins.
    c.lineCap = 'round';
    for (let s = 0; s < PLAYED; s++) {
      const p = this.pegPlace(s), v = this.vPlayed[s];
      c.strokeStyle = 'rgba(233,205,160,0.75)'; c.lineWidth = this.thick(s) * 0.8;
      c.beginPath(); c.moveTo(p.u, v - p.r * 0.2); c.lineTo(this.nut, v); c.stroke();
      const tail = this.bridge + (this.portrait ? 16 : 30);
      c.beginPath(); c.moveTo(this.bridge, v); c.lineTo(tail, v); c.stroke();
      this.pin(c, tail, v, 4.5);
    }
    for (let i = 0; i < SYMP; i++) {
      const p = this.pegPlace(PLAYED + i), v = this.vSymp[i];
      c.strokeStyle = 'rgba(196,140,62,0.5)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(this.nut + 22, v); c.lineTo(p.u, v); c.stroke();
      this.pin(c, this.nut + 22, v, 2.6);
    }
  }

  /** A pierced bone rosette set into the soundboard: the holes are cut, so each shows the dark inside and a lit lower lip. */
  private rose(c: CanvasRenderingContext2D, u: number, v: number, R: number) {
    c.save(); c.translate(u, v);
    const disc = (r: number, fill: string | CanvasGradient, x = 0, y = 0) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    disc(R + 10, 'rgba(0,0,0,0.45)', 3, 4); disc(R + 8, '#9b6722'); disc(R + 6, '#1c0b06');
    const g = c.createLinearGradient(-R, -R, R, R);
    g.addColorStop(0, '#b89a70'); g.addColorStop(0.55, '#86694a'); g.addColorStop(1, '#4e3926');
    disc(R, g);
    const hole = (path: () => void) => {
      c.save(); c.beginPath(); path(); c.fillStyle = '#c9ab7d'; c.translate(0.8, 1.6); c.fill(); c.restore();
      c.beginPath(); path(); c.fillStyle = '#170804'; c.fill();
    };
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, at = (r: number, t: number) => [Math.cos(a + t) * R * r, Math.sin(a + t) * R * r] as const;
      // A petal opening towards the rim, and a drop between two petals.
      hole(() => { c.moveTo(...at(0.24, 0)); c.quadraticCurveTo(...at(0.62, -0.42), ...at(0.8, 0)); c.quadraticCurveTo(...at(0.62, 0.42), ...at(0.24, 0)); });
      hole(() => c.arc(...at(0.64, Math.PI / 8), R * 0.085, 0, 7));
    }
    for (let k = 0; k < 40; k++) hole(() => c.arc(Math.cos((k * Math.PI) / 20) * R * 0.91, Math.sin((k * Math.PI) / 20) * R * 0.91, R * 0.028, 0, 7));
    hole(() => c.arc(0, 0, R * 0.1, 0, 7));
    c.restore();
  }
  private bar(c: CanvasRenderingContext2D, u: number, v0: number, v1: number, w: number) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 16 * this.dpr; c.shadowOffsetX = c.shadowOffsetY = 8 * this.dpr;
    const g = c.createLinearGradient(u - w / 2, 0, u + w / 2, 0);
    g.addColorStop(0, '#fff3dc'); g.addColorStop(0.35, '#e9d2a9'); g.addColorStop(1, '#8a6a45');
    c.fillStyle = g; c.beginPath(); c.roundRect(u - w / 2, v0, w, v1 - v0, w / 2); c.fill();
    c.restore();
  }
  private pin(c: CanvasRenderingContext2D, u: number, v: number, r: number) {
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(u + 2, v + 2, r, 0, 7); c.fill();
    const g = c.createRadialGradient(u - r * 0.4, v - r * 0.4, 0, u, v, r);
    g.addColorStop(0, '#fff6e2'); g.addColorStop(1, '#a98658');
    c.fillStyle = g; c.beginPath(); c.arc(u, v, r, 0, 7); c.fill();
  }
  private pegDraw(c: CanvasRenderingContext2D, s: number) {
    const { u, v, r } = this.pegPlace(s), a = this.peg[s] + (s < PLAYED ? 0.5 : -0.4);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(u + r * 0.3, v + r * 0.35, r * 1.04, 0, 7); c.fill();
    const g = c.createRadialGradient(u - r * 0.5, v - r * 0.5, r * 0.05, u, v, r * 1.15);
    g.addColorStop(0, '#ffe7b0'); g.addColorStop(0.35, '#d9902f'); g.addColorStop(1, '#5a3308');
    c.fillStyle = g; c.beginPath(); c.arc(u, v, r, 0, 7); c.fill();
    c.save(); c.translate(u, v); c.rotate(a);
    // The thumb grip, which is what you see turn.
    c.fillStyle = '#3a1f08'; c.beginPath(); c.roundRect(-r * 0.86, -r * 0.2, r * 1.72, r * 0.4, r * 0.2); c.fill();
    c.fillStyle = '#f3c978'; c.fillRect(-r * 0.74, -r * 0.2, r * 1.48, 1);
    c.restore();
  }
  private thick(s: number) { return 2.8 - s * 0.27; }

  private string(c: CanvasRenderingContext2D, s: number) {
    const played = s < PLAYED, v = played ? this.vPlayed[s] : this.vSymp[s - PLAYED];
    const u0 = played ? this.nut : this.nut + 22, u1 = this.bridge, du = (u1 - u0) / SAMPLES;
    const scale = played ? this.gap * 0.62 : Math.min(this.gap * 0.9, 56), { env, line } = this;
    const still = this.still();
    let peak = 0;
    env.fill(0); line.fill(0);
    for (let n = 0; n < PARTIALS; n++) {
      const a = Math.max(0, this.modes.level(s * PARTIALS + n)) * scale;
      if (a < 0.05) continue;
      peak = Math.max(peak, a);
      const sh = SHAPE[n], beat = Math.cos(this.clock * (n + 1) * (46 + s));
      for (let k = 0; k <= SAMPLES; k++) { env[k] += (a * sh[k]) ** 2; line[k] += a * sh[k] * beat; }
    }
    const trace = (offset: number, shape: Float32Array | null, sign: number, root = false) => {
      for (let k = 0; k <= SAMPLES; k++) {
        const y = v + offset + (shape ? sign * (root ? Math.sqrt(shape[k]) * 1.25 : shape[k]) : 0);
        if (k) c.lineTo(u0 + du * k, y); else c.moveTo(u0, y);
      }
    };
    const held = played ? this.held[s] : 0;
    const path = (offset: number) => {
      c.beginPath();
      if (held) { const at = u0 + (u1 - u0) * this.heldAt[s]; c.moveTo(u0, v + offset); c.lineTo(at, v + held + offset); c.lineTo(u1, v + offset); }
      else trace(offset, still ? null : line, 1);
    };
    const w = played ? this.thick(s) : 0.9;
    if (peak > 0.4 && !held) {
      c.beginPath(); trace(0, env, 1, true);
      for (let k = SAMPLES; k >= 0; k--) c.lineTo(u0 + du * k, v - Math.sqrt(env[k]) * 1.25);
      c.closePath();
      c.fillStyle = `rgba(255,214,150,${played ? 0.17 : 0.2})`; c.fill();
      c.strokeStyle = `rgba(255,224,170,${Math.min(0.6, peak / 9)})`; c.lineWidth = 0.8; c.stroke();
    }
    // Shadow on the board, then the string, then its lit edge.
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = w; path(played ? 13 : 5); c.stroke();
    const hot = Math.min(1, peak / 8);
    c.strokeStyle = played ? `rgba(226,196,148,${1 - (held || still ? 0 : hot * 0.45)})` : `rgb(${166 + hot * 89},${112 + hot * 108},${48 + hot * 110})`;
    path(0); c.stroke();
    if (played) {
      c.strokeStyle = 'rgba(255,248,230,0.75)'; c.lineWidth = Math.max(0.5, w * 0.3); path(-w * 0.3); c.stroke();
      // Winding on the three lowest.
      if (s < 3 && !held && peak < 0.4) { c.strokeStyle = 'rgba(70,40,12,0.6)'; c.lineWidth = w; c.setLineDash([1, 2.4]); path(0); c.stroke(); c.setLineDash([]); }
    }
  }

  private draw() {
    const c = this.ctx;
    if (!this.w) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.art, 0, 0);
    this.orient(c);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let s = PLAYED; s < STRINGS; s++) this.string(c, s);
    // Saddles for the sympathetic set sit under the played strings.
    for (let i = 0; i < SYMP; i++) this.pin(c, this.bridge, this.vSymp[i], 2.4);
    for (let s = 0; s < PLAYED; s++) this.string(c, s);
    for (let s = 0; s < STRINGS; s++) this.pegDraw(c, s);
  }
}
