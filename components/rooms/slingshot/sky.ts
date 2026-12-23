/** "Your own sky": planets the visitor places, and the link that carries them. */
import type { Chart } from './sim.ts';

export interface Planet { r: number; deg: number; mu: number; dir: 1 | -1 }
export interface Sky { planets: Planet[]; ring: [number, number] }
export const MOST = 6;
export const MU: [number, number] = [4000, 90000];
export const ORBIT: [number, number] = [70, 420];

export const DEFAULT_SKY: Sky = { planets: [{ r: 160, deg: 250, mu: 24000, dir: 1 }, { r: 290, deg: 40, mu: 45000, dir: 1 }], ring: [260, -250] };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));
export const tidy = (p: Planet): Planet => ({ r: clamp(p.r, ...ORBIT), deg: ((Math.round(p.deg) % 360) + 360) % 360, mu: clamp(p.mu, ...MU), dir: p.dir });
export const radiusOf = (mu: number) => Math.round(5 + Math.sqrt(mu) / 18);

export const encode = (s: Sky) => `sky=${s.planets.map((p) => `${p.r}.${p.deg}.${p.mu}.${p.dir > 0 ? 1 : 0}`).join('_')}~${s.ring[0]}.${s.ring[1]}`;

/** Anything that is not a well formed sky gives null; numbers are clamped to what the room can draw. */
export function decode(hash: string): Sky | null {
  const m = /^#?sky=([\d._]{0,200})~(-?\d{1,4})\.(-?\d{1,4})$/.exec(hash);
  if (!m) return null;
  const planets: Planet[] = [];
  for (const part of m[1] ? m[1].split('_') : []) {
    const n = part.split('.').map(Number);
    if (n.length !== 4 || !n.every(Number.isFinite) || planets.length === MOST) return null;
    planets.push(tidy({ r: n[0], deg: n[1], mu: n[2], dir: n[3] ? 1 : -1 }));
  }
  return { planets, ring: [clamp(Number(m[2]), -480, 480), clamp(Number(m[3]), -480, 480)] };
}

export const skyChart = (s: Sky): Chart => ({
  name: 'Your own sky', line: 'Drag planets about. Scroll or pinch to change their mass. Then throw.',
  mu: 720000, R: 30, from: [-320, 0], vmax: 62, view: 460, T: 90, ghost: 5,
  bodies: s.planets.map((p) => ({ r: p.r, ph: (p.deg * Math.PI) / 180, mu: p.mu, R: radiusOf(p.mu), dir: p.dir })),
  rings: [{ x: s.ring[0], y: s.ring[1], r: 28 }],
});
