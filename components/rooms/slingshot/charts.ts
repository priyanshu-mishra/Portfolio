import type { Aim, Burn, Chart } from './sim.ts';

export interface Plate extends Chart { solve: Aim & { burn?: Burn }; needs?: boolean }
const SUN = 720000;
const d = (deg: number) => (deg * Math.PI) / 180;

export const CHARTS: Plate[] = [
  { name: 'First push', line: 'The sun bends everything. Aim wide of the ring and let it pull you in.',
    mu: SUN, R: 30, from: [-290, 0], vmax: 62, view: 370, T: 30, ghost: 14,
    bodies: [{ r: 165, ph: d(150), mu: 6000, R: 10 }],
    rings: [{ x: 90, y: -250, r: 24 }], solve: { a: 0, p: 0 } },
  { name: 'Borrowed speed', line: 'Your push cannot reach that far. Cross just behind the planet and take some of its speed.',
    mu: SUN, R: 30, from: [-200, 0], vmax: 58, view: 450, T: 36, ghost: 8, needs: true,
    bodies: [{ r: 265, ph: 2.2, mu: 42000, R: 15 }],
    rings: [{ x: -352, y: 235, r: 24 }], solve: { a: 0, p: 0 } },
];
