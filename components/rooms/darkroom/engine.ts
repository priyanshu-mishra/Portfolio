import { BENCH_FRAG, SHEET_FRAG, VERT, WAVE_FRAG } from './bench';
import { APERTURES, SHUTTERS, STD_DEV, stops } from './curve';
import { drop, program, texture, type Prog, type Tex } from './gl';
import { SCENE_FRAG } from './scene';
import { LabSound } from './sound';

export type Phase = 'camera' | 'shooting' | 'enlarge' | 'expose' | 'burn' | 'develop' | 'fix' | 'light';
export interface View { phase: Phase; progress: number; clock: number; exposed: boolean; own: boolean }
export interface Settings { aperture: number; shutter: number; focus: number; seconds: number; grade: number; dodge: boolean }
export const START: Settings = { aperture: 4, shutter: 3, focus: 4.2, seconds: 8, grade: 2, dodge: false };
export const BURN_SECONDS = 4;
const NEG_W = 960, NEG_H = 640, SHOTS = 72;

export class Darkroom {
  private gl: WebGL2RenderingContext;
  private scene!: Prog; private sheetP!: Prog; private waveP!: Prog; private bench!: Prog;
  private view!: Tex; private neg!: Tex; private sheet!: [Tex, Tex]; private wave!: [Tex, Tex];
  private s: Settings = { ...START };
  private cam = { yaw: 0.04, height: 0.95, dist: 4.4 };
  private phase: Phase = 'camera';
  private raf = 0; private last = 0; private time = 0;
  private samples = 0; private clock = 0; private slide = 0; private room = 0; private flash = 0;
  private fixLeft = 0; private exposed = false; private own = false; private energy = 0; private slosh = 0; private lastTick = 0;
  private card = [1.75, 0.15];
  private down: { x: number; y: number; px: number; py: number; moved: number } | null = null;
  private push = [0, 0, 0, 0]; private force = 0;
  private rect = { x: 0, y: 0, w: 1, h: 1 };
  private key = '';
  private dead = false;
  onFocus?: (d: number) => void;
  private cleanup: (() => void)[] = [];
  private sound = new LabSound();

  constructor(private canvas: HTMLCanvasElement, private easel: HTMLElement, private reduced: boolean, private emit: (v: View) => void) {
    const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('no webgl2');
    this.gl = gl;
    this.init();
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      el.addEventListener(k, f, o); this.cleanup.push(() => el.removeEventListener(k, f, o));
    };
    on(easel, 'pointerdown', (e) => this.pointer(e, true));
    on(easel, 'pointermove', (e) => this.pointer(e, false));
    on(easel, 'pointerup', () => this.release());
    on(easel, 'pointercancel', () => { this.down = null; });
    on(easel, 'wheel', (e) => { if (this.phase !== 'camera') return; e.preventDefault(); this.move(0, 0, e.deltaY * 0.004); }, { passive: false });
    on(easel, 'keydown', (e) => this.keys(e));
    on(canvas, 'webglcontextlost' as keyof HTMLElementEventMap, (e) => e.preventDefault());
    on(canvas, 'webglcontextrestored' as keyof HTMLElementEventMap, () => { this.init(); this.retake(); });
    this.raf = requestAnimationFrame(this.frame);
  }

  private init() {
    const gl = this.gl;
    this.scene = program(gl, VERT, SCENE_FRAG); this.sheetP = program(gl, VERT, SHEET_FRAG);
    this.waveP = program(gl, VERT, WAVE_FRAG); this.bench = program(gl, VERT, BENCH_FRAG);
    this.neg = texture(gl, NEG_W, NEG_H);
    this.view = texture(gl, 600, 400);
    // 32-bit: thousands of tiny time steps would round away in half floats
    this.sheet = [texture(gl, 720, 480, gl.RGBA32F), texture(gl, 720, 480, gl.RGBA32F)];
    this.wave = [texture(gl, 180, 128), texture(gl, 180, 128)];
    gl.bindVertexArray(gl.createVertexArray());
    this.samples = 0;
  }

  /* ---- the camera ---- */
  set(next: Partial<Settings>) {
    const s = this.s, lens = next.aperture !== undefined || next.shutter !== undefined || next.focus !== undefined;
    Object.assign(s, next);
    if (lens && this.phase === 'camera') this.samples = 0;
    if (next.dodge !== undefined) this.card = next.dodge ? [1.2, 0.3] : [1.75, 0.15];
  }
  move(dyaw: number, dheight: number, ddist: number) {
    const c = this.cam, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    c.yaw = clamp(c.yaw + dyaw, -0.55, 0.6); c.height = clamp(c.height + dheight, 0.25, 2.4); c.dist = clamp(c.dist + ddist, 2.8, 6.2);
    this.samples = 0;
  }
  shoot() {
    if (this.phase !== 'camera') return;
    this.phase = 'shooting'; this.samples = 0; this.own = false;
    this.flash = this.reduced ? 0 : 0.5; this.sound.tick(true);
  }
  /** The visitor's own picture becomes the negative. It is read here and goes nowhere. */
  async load(file: File) {
    const bmp = await createImageBitmap(file);
    if (this.dead) return;
    const c = document.createElement('canvas'); c.width = NEG_W; c.height = NEG_H;
    const g = c.getContext('2d', { willReadFrequently: true })!, k = Math.max(NEG_W / bmp.width, NEG_H / bmp.height);
    g.drawImage(bmp, (NEG_W - bmp.width * k) / 2, (NEG_H - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    bmp.close();
    const src = g.getImageData(0, 0, NEG_W, NEG_H).data, out = new Float32Array(NEG_W * NEG_H * 4);
    const lin = Float32Array.from({ length: 256 }, (_, i) => ((i / 255 + 0.055) / 1.055) ** 2.4);
    let sum = 0;
    for (let y = 0; y < NEG_H; y++) for (let x = 0; x < NEG_W; x++) {
      const i = ((NEG_H - 1 - y) * NEG_W + x) * 4, j = (y * NEG_W + x) * 4;
      const l = 0.2126 * lin[src[i]] + 0.7152 * lin[src[i + 1]] + 0.0722 * lin[src[i + 2]];
      out[j] = l; out[j + 3] = 1; sum += Math.log(l + 0.01);
    }
    // metered for you: the average of the picture sits on the film's middle
    const gain = 0.11 / Math.exp(sum / (NEG_W * NEG_H));
    for (let j = 0; j < out.length; j += 4) out[j] *= gain;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.neg.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NEG_W, NEG_H, gl.RGBA, gl.FLOAT, out);
    this.own = true; this.newSheet();
  }

  /* ---- the print ---- */
  newSheet() {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    for (const t of [...this.sheet, ...this.wave]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
    this.phase = 'enlarge'; this.exposed = false; this.clock = 0; this.room = 0; this.slide = 0; this.energy = 0;
  }
  retake() { this.phase = 'camera'; this.samples = 0; this.exposed = false; this.own = false; this.clock = 0; this.room = 0; }
  expose() { if (this.phase === 'enlarge' && !this.exposed) { this.phase = 'expose'; this.clock = 0; this.sound.tick(true); } }
  burn() {
    if (this.phase !== 'enlarge' || !this.exposed) return;
    this.phase = 'burn'; this.clock = 0; this.sound.tick(true);
    if (this.card[0] > 1.5) this.card = [0.75, 0.72];
  }
  develop() {
    if (this.phase !== 'enlarge' || !this.exposed) return;
    this.phase = 'develop'; this.clock = 0; this.slide = this.reduced ? 0 : 1.15; this.sound.tick(true);
  }
  /** Reduced motion: development advances only when asked. */
  advance(seconds: number) {
    if (this.phase !== 'develop') return;
    this.step(0, seconds); this.clock += seconds; this.sound.tick();
  }
  rock() { if (this.phase === 'develop' && !this.reduced) { this.slosh = 0.5; this.energy = Math.min(1, this.energy + 0.6); } }
  pull() {
    if (this.phase !== 'develop') return;
    this.phase = 'fix'; this.slide = 0; this.energy *= 0.3; this.fixLeft = this.reduced ? 0 : 3; this.sound.tick(true);
  }
  setSound(on: boolean) { this.sound.set(on); }

  /** The finished print, without the bench: full size for saving. */
  print(width = 1440): HTMLCanvasElement {
    const gl = this.gl, w = width, h = Math.round((width * 2) / 3), t = texture(gl, w, h, gl.RGBA8);
    this.drawBench(t.fb, w, h, true);
    const px = new Uint8ClampedArray(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); drop(gl, t);
    const img = new ImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.putImageData(img, 0, 0);
    return c;
  }

  /* ---- hands ---- */
  private local(e: PointerEvent) {
    const r = this.easel.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  }
  private pointer(e: PointerEvent, press: boolean) {
    const p = this.local(e);
    if (press) { this.easel.setPointerCapture(e.pointerId); this.down = { x: p.x, y: p.y, px: p.x, py: p.y, moved: 0 }; }
    const d = this.down;
    const carding = (this.s.dodge && (this.phase === 'enlarge' || this.phase === 'expose')) || this.phase === 'burn' || (this.phase === 'enlarge' && this.exposed);
    if (carding && (d || e.pointerType === 'mouse')) {
      const lift = e.pointerType === 'touch' ? 0.18 : 0; // the card sits above a finger
      this.card = [(p.x / p.w) * 1.5, 1 - p.y / p.h + lift];
    }
    if (!d) return;
    const dx = p.x - d.px, dy = p.y - d.py;
    d.moved += Math.hypot(dx, dy);
    if (this.phase === 'camera') this.move(-dx * 0.0035, dy * 0.006, 0);
    if (this.phase === 'develop' && !this.reduced) {
      // pointer to wave grid: the tray reaches a little past the paper
      const th = (v: number, half: number) => ((v + half) / (2 * half));
      const u = p.h * 0.075, W = this.wave[0].w, H = this.wave[0].h;
      const to = (x: number, y: number) => [th(x - p.w / 2, p.w / 2 + u) * W, th(p.h / 2 - y, p.h / 2 + u) * H];
      this.push = [...to(d.px, d.py), ...to(p.x, p.y)];
      this.force = Math.min(0.5, this.force + Math.hypot(dx, dy) * 0.012);
      this.energy = Math.min(1, this.energy + Math.hypot(dx, dy) / 400);
    }
    d.px = p.x; d.py = p.y;
  }
  private release() {
    const d = this.down; this.down = null;
    if (!d || d.moved > 6 || this.phase !== 'camera') return;
    this.focusAt(d.x, d.y);
  }
  private focusAt(x: number, y: number) {
    const gl = this.gl, r = this.easel.getBoundingClientRect(), px = new Float32Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.view.fb);
    gl.readPixels(Math.floor((x / r.width) * this.view.w), Math.floor((1 - y / r.height) * this.view.h), 1, 1, gl.RGBA, gl.FLOAT, px);
    if (px[3] > 0) { this.set({ focus: Math.min(12, Math.max(2, px[3])) }); this.onFocus?.(this.s.focus); }
  }
  private keys(e: KeyboardEvent) {
    const x = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, y = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    if (this.phase === 'camera') {
      if (x || y) this.move(x * 0.05, y * 0.08, 0);
      else if (e.key === '+' || e.key === '=') this.move(0, 0, -0.2);
      else if (e.key === '-') this.move(0, 0, 0.2);
      else if (e.key === 'Enter' || e.key === ' ') this.shoot();
      else return;
    } else if ((x || y) && (this.phase === 'enlarge' || this.phase === 'expose' || this.phase === 'burn')) {
      if (this.card[0] > 1.5) this.card = [0.75, 0.5];
      else this.card = [this.card[0] + x * 0.06, this.card[1] + y * 0.06];
    } else if ((x || y) && this.phase === 'develop') this.rock();
    else return;
    e.preventDefault();
  }

  /* ---- drawing ---- */
  private tri() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  private bind(p: Prog, unit: number, name: string, t: Tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(p.u(name), unit);
    gl.activeTexture(gl.TEXTURE0);
  }

  private sample(t: Tex, n: number) {
    const gl = this.gl, p = this.scene, { yaw, height, dist } = this.cam;
    const ro = [0.1 + Math.sin(yaw) * dist, height, -0.55 + Math.cos(yaw) * dist];
    const ta = [0.1, 0.42, -0.55];
    const f = ta.map((v, i) => v - ro[i]), fl = Math.hypot(...f); f.forEach((v, i) => (f[i] = v / fl));
    const rl = Math.max(Math.hypot(f[2], f[0]), 1e-4), r = [-f[2] / rl, 0, f[0] / rl];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const N = APERTURES[this.s.aperture], T = SHUTTERS[this.s.shutter];
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h);
    gl.uniform3f(p.u('uRo'), ro[0], ro[1], ro[2]);
    gl.uniformMatrix3fv(p.u('uCam'), false, [...r, ...u, ...f]);
    gl.uniform2f(p.u('uRes'), t.w, t.h);
    gl.uniform1f(p.u('uSeed'), (n * 0.7548776662 + 0.13) % 1);
    gl.uniform1f(p.u('uLens'), 0.11 / N);
    gl.uniform1f(p.u('uFocus'), this.s.focus);
    gl.uniform1f(p.u('uShutter'), T);
    gl.uniform1f(p.u('uGain'), 2 ** stops(N, T));
    gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (n + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    this.tri();
    gl.disable(gl.BLEND);
  }

  /** One ping-pong step of the sheet: light on it, or development in it. */
  private step(expose: number, dev: number) {
    const gl = this.gl, p = this.sheetP, [a, b] = this.sheet;
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h);
    this.bind(p, 0, 'uPrev', a); this.bind(p, 1, 'uWave', this.wave[0]);
    gl.uniform2f(p.u('uRes'), b.w, b.h);
    gl.uniform1f(p.u('uExpose'), expose); gl.uniform1f(p.u('uDev'), dev);
    this.cardUniforms(p);
    this.tri();
    this.sheet = [b, a];
  }
  private cardUniforms(p: Prog) {
    const gl = this.gl, burning = this.phase === 'burn' || (this.phase === 'enlarge' && this.exposed);
    gl.uniform2f(p.u('uCard'), this.card[0], this.card[1]);
    gl.uniform1i(p.u('uTool'), burning ? 2 : this.s.dodge && (this.phase === 'enlarge' || this.phase === 'expose') ? 1 : 0);
    gl.uniform1f(p.u('uSize'), 0.2);
  }
  /** Fixed 100 Hz, so the liquid moves the same on every screen. */
  private waveTime = 0;
  private waves(dt: number) {
    for (this.waveTime += dt; this.waveTime >= 0.01; this.waveTime -= 0.01) this.ripple();
  }
  private ripple() {
    const gl = this.gl, p = this.waveP, [a, b] = this.wave;
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h);
    this.bind(p, 0, 'uPrev', a);
    gl.uniform4f(p.u('uPush'), this.push[0], this.push[1], this.push[2], this.push[3]);
    gl.uniform1f(p.u('uForce'), this.force);
    // a rocked tray sends a wave in from one side
    gl.uniform1f(p.u('uSlosh'), this.slosh > 0 ? Math.sin((0.5 - this.slosh) * 12.566) * 0.09 : 0);
    this.tri();
    this.wave = [b, a]; this.force = 0;
  }

  private drawBench(fb: WebGLFramebuffer | null, w: number, h: number, final: boolean) {
    const gl = this.gl, p = this.bench, r = this.rect;
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
    const camera = this.phase === 'camera' || this.phase === 'shooting';
    this.bind(p, 0, 'uNeg', camera ? (this.phase === 'shooting' && this.samples > 8 ? this.neg : this.view) : this.neg);
    this.bind(p, 1, 'uSheet', this.sheet[0]); this.bind(p, 2, 'uWave', this.wave[0]);
    gl.uniform2f(p.u('uRes'), w, h);
    gl.uniform4f(p.u('uRect'), r.x, r.y, r.w, r.h);
    const lamp = this.phase === 'expose' || this.phase === 'burn' ? 1 : 0;
    gl.uniform1f(p.u('uTime'), this.reduced ? 0 : this.time);
    gl.uniform1f(p.u('uRoom'), final ? 1 : this.room);
    gl.uniform1f(p.u('uLamp'), lamp);
    gl.uniform1f(p.u('uRed'), this.phase === 'enlarge' ? 1 : 0);
    gl.uniform1f(p.u('uTray'), this.phase === 'develop' || this.phase === 'fix' ? 1 : 0);
    gl.uniform1f(p.u('uSlide'), this.slide);
    gl.uniform1f(p.u('uFinder'), Math.min(1, this.samples / 16));
    gl.uniform1f(p.u('uFlash'), this.flash);
    gl.uniform1f(p.u('uBath'), this.phase === 'fix' ? 1 : 0);
    gl.uniform1i(p.u('uGrade'), this.s.grade);
    gl.uniform1i(p.u('uStage'), camera ? 0 : this.phase === 'light' ? 2 : this.phase === 'develop' || this.phase === 'fix' ? 3 : 1);
    gl.uniform1i(p.u('uFinal'), final ? 1 : 0);
    this.cardUniforms(p);
    this.tri();
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now;
    if (document.hidden || this.gl.isContextLost()) return;
    this.time += dt;
    const { canvas, easel } = this, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cr = canvas.getBoundingClientRect(), er = easel.getBoundingClientRect();
    const W = Math.round(cr.width * dpr), H = Math.round(cr.height * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    this.rect = { x: (er.left - cr.left) * dpr, y: (cr.bottom - er.bottom) * dpr, w: er.width * dpr, h: er.height * dpr };
    if (this.phase === 'camera') {
      // the finder settles over a few dozen passes, then rests
      const vw = Math.min(600, Math.round(this.rect.w)), vh = Math.round((vw * 2) / 3);
      if (vw > 0 && this.view.w !== vw) { drop(this.gl, this.view); this.view = texture(this.gl, vw, vh); this.samples = 0; }
      for (let i = 0; i < (this.down ? 1 : 2) && this.samples < 40; i++) this.sample(this.view, this.samples++);
    } else if (this.phase === 'shooting') {
      for (let i = 0; i < 3 && this.samples < SHOTS; i++) this.sample(this.neg, this.samples++);
      if (this.samples >= SHOTS) this.newSheet();
    } else if (this.phase === 'expose' || this.phase === 'burn') {
      const total = this.phase === 'burn' ? BURN_SECONDS : this.s.seconds, d = Math.min(dt, total - this.clock);
      this.clock += d; this.step(d, 0);
      if (this.clock >= total - 1e-6) { this.phase = 'enlarge'; this.exposed = true; this.sound.tick(true); if (this.card[0] <= 1.5) this.card = [0.75, 0.72]; }
    } else if (this.phase === 'develop') {
      if (this.slide > 0) this.slide = Math.max(0, this.slide - dt * (0.3 + this.slide * 3));
      else if (!this.reduced) { this.clock += dt; this.step(0, dt); }
      if (!this.reduced) this.waves(dt);
      this.energy *= Math.exp(-dt * 1.4); this.slosh = Math.max(0, this.slosh - dt);
    } else if (this.phase === 'fix') {
      this.waves(dt);
      this.fixLeft -= dt;
      if (this.fixLeft <= 0) { this.phase = 'light'; this.sound.tick(true); }
    } else if (this.phase === 'light') this.room = this.reduced ? 1 : Math.min(1, this.room + dt * 1.1);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.sound.slosh(this.phase === 'develop' ? this.energy : 0);
    const sec = Math.floor(this.clock);
    if (sec !== this.lastTick && (this.phase === 'expose' || this.phase === 'burn' || (this.phase === 'develop' && !this.reduced))) this.sound.tick(sec === STD_DEV);
    this.lastTick = sec;
    this.drawBench(null, W, H, false);
    const progress = this.phase === 'shooting' ? this.samples / SHOTS : 0;
    const clock = Math.floor(this.clock * 10) / 10;
    const key = `${this.phase}|${clock}|${Math.round(progress * 20)}|${this.exposed}|${this.own}`;
    if (key !== this.key) { this.key = key; this.emit({ phase: this.phase, progress, clock, exposed: this.exposed, own: this.own }); }
  };

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((f) => f());
    this.sound.dispose();
    const gl = this.gl;
    for (const t of [this.neg, this.view, ...this.sheet, ...this.wave]) drop(gl, t);
    for (const p of [this.scene, this.sheetP, this.waveP, this.bench]) gl.deleteProgram(p.p);
  }
}
