import { BG, depth, type Backend, type Pointer } from './backend';
import { HUES, KINDS, Sim, type Physics } from './sim';

/** The same rules on the processor, drawn on a 2D canvas with the same soft, fading dots. */
export function createCpu(canvas: HTMLCanvasElement, gw: number, gh: number, capacity: number): Backend {
  const g = canvas.getContext('2d', { alpha: false })!, sim = new Sim(gw, gh, capacity);
  let table: number[] = Array(KINDS * KINDS).fill(0), physics: Physics = { beta: 0.3, halfLife: 0.04, force: 10 };
  // one sprite per kind and depth, drawn once
  const sprite = (colour: string, z: number) => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const s = c.getContext('2d')!, grad = s.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, colour); grad.addColorStop(0.55 - 0.4 * z, colour); grad.addColorStop(1, `${colour}00`);
    s.globalAlpha = 1 / (1 + 2.5 * z); s.fillStyle = grad; s.fillRect(0, 0, 32, 32);
    return c;
  };
  const sprites = HUES.map((h) => [sprite(h, 0), sprite(h, 0.4), sprite(h, 1)]);
  const plane = Uint8Array.from({ length: capacity }, (_, i) => (depth(i) < 0.2 ? 0 : depth(i) < 0.6 ? 1 : 2));
  let dirty = true;

  const draw = (keep: number) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(canvas.clientWidth * dpr)), H = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; dirty = true; }
    g.globalAlpha = dirty ? 1 : 1 - keep; g.fillStyle = BG; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    dirty = false;
    for (let i = 0; i < sim.n; i++) {
      const z = plane[i], r = (2.4 + z * 1.7) * dpr;
      g.drawImage(sprites[sim.kind[i]][z], (sim.x[i] / gw) * W - r, (sim.y[i] / gh) * H - r, r * 2, r * 2);
    }
  };

  return {
    kind: 'cpu',
    load(from: Sim) {
      sim.n = 0;
      for (let i = 0; i < from.n; i++) sim.add(from.x[i], from.y[i], from.kind[i]);
      dirty = true;
    },
    rules(t, p) { table = t; physics = p; },
    drop(list) { for (const d of list) sim.add(d.x, d.y, d.kind); },
    frame(steps, pointer: Pointer, keep) {
      for (let s = 0; s < steps; s++) {
        if (pointer.mode) sim.poke(pointer.mode, pointer.x, pointer.y, pointer.dx, pointer.dy, pointer.radius);
        sim.step(table, physics);
      }
      draw(keep);
    },
    count: () => sim.n,
    dispose() {},
  };
}
