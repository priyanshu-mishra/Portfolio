import type { Backend, Pointer } from './backend';
import { createCpu } from './cpu';
import { createGpu } from './gpu';
import { KINDS, PRESETS, rng, Sim, worldFor, type State } from './sim';

export type Tool = 'push' | 'stir' | 'drop';
export interface Info { kind: 'gpu' | 'cpu'; dots: number }

export class Specimen {
  private backend: Backend | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private raf = 0; private last = 0; private owed = 0;
  private gw = 3; private gh = 3; private n = 0;
  private pointer: Pointer = { mode: 0, x: 0, y: 0, dx: 0, dy: 0, radius: 2.2 };
  private held = false; private dropAt = 0; private drops = 0;
  private physics = PRESETS[0].physics;
  private table = PRESETS[0].table;
  private seed = 1;
  private pending = 0; private saving = false; private told = 0;
  private dead = false;
  private cleanup: (() => void)[] = [];
  tool: Tool = 'stir';
  playing: boolean;

  constructor(private host: HTMLElement, private reduced: boolean, private onInfo: (i: Info) => void) {
    this.playing = !reduced;
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      host.addEventListener(k, f); this.cleanup.push(() => host.removeEventListener(k, f));
    };
    on('pointerdown', (e) => { this.held = true; host.setPointerCapture(e.pointerId); this.aim(e, true); });
    on('pointermove', (e) => this.aim(e, false));
    on('pointerup', () => { this.held = false; });
    on('pointercancel', () => { this.held = false; });
    on('keydown', (e) => this.key(e));
  }

  async start(state: State) {
    const box = this.host.getBoundingClientRect(), area = box.width * box.height;
    const fresh = () => {
      this.canvas?.remove();
      const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
      this.host.append(c); return (this.canvas = c);
    };
    // as many dots as the screen can show and the machine can carry
    const size = (n: number, near: number) => { const w = worldFor(n, box.width / box.height, near); this.n = n; this.gw = w.gw; this.gh = w.gh; };
    let backend: Backend | null = null;
    if ('gpu' in navigator) {
      // the same dots per square pixel on every screen, so creatures are as far apart on a phone
      const n = Math.min(42000, Math.round(area / 23.5));
      size((navigator.hardwareConcurrency || 8) < 6 ? Math.min(n, 16000) : n, 45);
      try { backend = await createGpu(fresh(), this.gw, this.gh, Math.ceil(this.n * 1.15)); }
      catch (e) { console.warn('WebGPU did not start, using the processor instead.', e); }
    }
    if (this.dead) { backend?.dispose(); return; }
    if (!backend) {
      size(Math.min(3200, Math.max(700, Math.round(area / 310))), 30);
      backend = createCpu(fresh(), this.gw, this.gh, Math.ceil(this.n * 1.25));
    }
    this.backend = backend;
    this.apply(state, true);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** New rules. `scatter` also lays the dots out again from the seed. */
  apply(state: State, scatter: boolean) {
    this.table = state.table; this.seed = state.seed; this.physics = PRESETS[state.physics].physics;
    const b = this.backend; if (!b) return;
    b.rules(this.table, this.physics);
    if (!scatter) return;
    const r = rng(this.seed), sim = new Sim(this.gw, this.gh, this.n);
    for (let i = 0; i < this.n; i++) sim.add(r() * this.gw, r() * this.gh, i % KINDS);
    b.load(sim);
    this.drops = 0;
    // with reduced motion the first thing shown is a settled frame, not the scatter
    if (this.reduced && !this.playing) this.pending = 160;
    this.info();
  }
  step() { this.pending += 8; }
  save() { this.saving = true; }
  private info() { if (this.backend) this.onInfo({ kind: this.backend.kind, dots: this.backend.count() }); }

  private aim(e: PointerEvent, first: boolean) {
    const r = this.host.getBoundingClientRect(), p = this.pointer;
    const x = ((e.clientX - r.left) / r.width) * this.gw, y = ((e.clientY - r.top) / r.height) * this.gh;
    p.dx = first ? 0 : Math.max(-3, Math.min(3, (x - p.x) * 3)); p.dy = first ? 0 : Math.max(-3, Math.min(3, (y - p.y) * 3));
    p.x = x; p.y = y;
  }
  private key(e: KeyboardEvent) {
    const p = this.pointer, x = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, y = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (x || y) { p.x = (p.x + x + this.gw) % this.gw; p.y = (p.y + y + this.gh) % this.gh; }
    else if (e.key === 'Enter' || e.key === ' ') {
      if (!p.x && !p.y) { p.x = this.gw / 2; p.y = this.gh / 2; }
      this.held = true; setTimeout(() => { this.held = false; }, 250);
    } else return;
    e.preventDefault();
  }
  private scoop(now: number) {
    if (now - this.dropAt < 90) return;
    this.dropAt = now;
    const p = this.pointer, kind = this.drops++ % (KINDS * 4) >> 2;
    this.backend!.drop(Array.from({ length: this.n > 8000 ? 160 : 24 }, () => {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 0.9;
      return { x: (p.x + Math.cos(a) * d + this.gw) % this.gw, y: (p.y + Math.sin(a) * d + this.gh) % this.gh, kind };
    }));
    this.info();
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const b = this.backend!, dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now;
    if (document.hidden) return;
    if (this.held && this.tool === 'drop') this.scoop(now);
    const p = this.pointer;
    p.mode = this.held && this.tool !== 'drop' ? (this.tool === 'push' ? 1 : 2) : 0;
    let steps = 0, keep = 0;
    if (this.pending > 0) {
      steps = Math.min(this.pending, b.kind === 'gpu' ? 8 : 4); this.pending -= steps;
    } else if (this.playing) {
      // sixty steps a second on any screen
      this.owed = Math.min(2, this.owed + dt * 60); steps = Math.floor(this.owed); this.owed -= steps;
      if (!steps) return;
      keep = 0.8 ** steps;
    } else {
      // paused: poking and dropping still happen one step at a time
      if (this.held) steps = 1;
      else if (now - this.told < 300 && !this.saving) return;
    }
    this.told = now;
    b.frame(steps, p, this.reduced ? 0 : keep);
    p.dx *= 0.8; p.dy *= 0.8;
    if (this.saving) {
      this.saving = false;
      // same task as the draw, so the picture is still there
      this.canvas!.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'small-rules.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      });
    }
  };

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((f) => f());
    this.backend?.dispose();
    this.canvas?.remove();
  }
}
