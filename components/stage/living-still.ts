/** The classic engine has no simulation: a still of each living hero form, made from its seeds, once. */
import { LENS, POOL } from './form-data';
import { SIM_H, SIM_W, TAPE_ROW, createFlock, createMarket, descend, loss } from './living-sim';

export const STILLS = new Set(['ai', 'safety', 'marbles', 'tides', 'lens', 'chimes']);
const TAU = Math.PI * 2, flat = { x: 0, z: 0, depth: 0 };

export function still(id: string, seeds: Float32Array) {
  const out = new Float32Array(seeds.length), atlas = new Float32Array(SIM_W * SIM_H * 4), F = createFlock();
  if (id === 'ai') descend(atlas, flat);
  if (id === 'safety') { for (let i = 0; i < 200; i++) F.step(1 / 60, 0.2, 0); for (let i = 0; i < 75; i++) F.step(1 / 60, 1.3, 0.45); }
  if (id === 'tides') createMarket().write(atlas);
  for (let o = 0; o < seeds.length; o += 4) {
    const x = seeds[o], y = seeds[o + 1], z = seeds[o + 2], w = seeds[o + 3];
    const put = (a: number, b: number, c: number, t: number) => { out[o] = a; out[o + 1] = b; out[o + 2] = c; out[o + 3] = t; };
    if (id === 'marbles') put(x, y, z, w === 1 ? -1 : w === 2 ? -0.35 : 0) /* the glass gate is solid enough without its dots */;
    else if (id === 'chimes') put(x, POOL, z, -0.42);
    else if (id === 'lens') {
      const k = LENS.small;
      if (w < 0.5) put(LENS.city, y * k * 1.15, x * k, z);
      else if (w < 1.5) put(LENS.sensor, -y * k * 1.15 * LENS.up, -x * k * LENS.up, z);
      else { const a = ((z + 0.5) / 12) * TAU, sy = 0.09 * Math.sin(x * 2.4), sz = (x - 3) * 0.15, A = [0.2 * Math.cos(a), 0.2 * Math.sin(a)], u = y < 0.52 ? y / 0.52 : (y - 0.52) / 0.48; if (y < 0.52) put(LENS.city * (1 - u), sy + (A[0] - sy) * u, sz + (A[1] - sz) * u, 0.7); else put(LENS.sensor * u, A[0] + (-sy * LENS.up - A[0]) * u, A[1] + (-sz * LENS.up - A[1]) * u, 0.7); }
    } else if (id === 'ai') {
      let px = x, pz = z, t = -0.3;
      if (w < 0.5) {
        const level = Math.round(loss(px, pz, flat)[0] / 0.13) * 0.13;
        for (let j = 0; j < 4; j++) { const g = loss(px, pz, flat), m = (g[0] - level) / Math.max(0.12, g[1] * g[1] + g[2] * g[2]); px -= g[1] * m; pz -= g[2] * m; }
        if (Math.abs(loss(px, pz, flat)[0] - level) > 0.025) t = -1;
      } else {
        const k = (x * SIM_W + Math.floor(Math.max(0, ((y / 3 + x * 0.618) % 1) * 190 - z * 16)) % SIM_W) * 4;
        px = atlas[k]; pz = atlas[k + 1]; t = 1 - 0.45 * z;
      }
      put(px, loss(px, pz, flat)[0] * 0.9 - (w < 0.5 ? 0.35 : 0.31), pz, t);
    } else if (id === 'safety') {
      if (w > 1.5) { const a = x * TAU, r = z < 3 ? 0.085 * Math.sqrt(y) : 0.135 + 0.12 * y; put(1.3 + r * Math.cos(a), 0.45 + r * Math.sin(a), 0.08, 0); }
      else if (w > 0.5) put(1.08 * Math.cos(x * TAU), 1.08 * Math.sin(x * TAU), 0, 0);
      else {
        const px = F.p[x * 2], py = F.p[x * 2 + 1], s = Math.max(1e-3, Math.hypot(F.v[x * 2], F.v[x * 2 + 1])), dx = F.v[x * 2] / s, dy = F.v[x * 2 + 1] / s, along = 0.075 - y * 0.15, side = z * y * 0.042;
        put(px + dx * along - dy * side, py + dy * along + dx * side, 0, Math.hypot(px, py) > 1.08 ? 1 : 0);
      }
    } else if (w > 2.5) put(0, -0.5, 0, -1);
    else if (w > 1.5) put(atlas[(TAPE_ROW * SIM_W + Math.floor(x * 127)) * 4] + y * 0.008, 0.52 + x * 1.12, 0, 0.5);
    else { const d = 0.03 + Math.pow(x, 1.6) * 2.05; put(atlas[TAPE_ROW * SIM_W * 4] + (w > 0.5 ? d : -d), -1.42 + 1.84 * y, 0, w > 0.5 ? 1 : 0); }
  }
  return out;
}
