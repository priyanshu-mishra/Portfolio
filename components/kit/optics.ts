/** Thin-lens optics for the kit scene. Metres throughout; the sensor is full frame, 36 by 24 mm. */
export interface Lens { f: number; n: number; near: number }
export const LENSES = { prime: { f: 0.05, n: 1.8, near: 0.45 }, zoom: { f: 0.105, n: 4, near: 0.3 } } satisfies Record<string, Lens>;
/** The usual limit for "sharp" on full frame. */
const CIRCLE = 0.00003;

/** The distances between which things look sharp. */
export function sharp({ f, n }: Lens, s: number): [near: number, far: number] {
  const h = (f * f) / (n * CIRCLE) + f;
  return [(s * (h - f)) / (h + s - 2 * f), s >= h ? Infinity : (s * (h - f)) / (h - s)];
}

const SEG = (Math.PI * 2) / 9, POINTS: [number, number][] = [];
const halton = (i: number, b: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
// Points in a square, keeping those inside a nine-bladed opening of radius 1. Bending a square into a disc instead leaves
// each axis uneven, and a blurred straight edge shows that as streaks.
for (let i = 1; POINTS.length < 1024; i++) { const x = halton(i, 2) * 2 - 1, y = halton(i, 3) * 2 - 1, a = (Math.atan2(y, x) + Math.PI * 2) % SEG; if (Math.hypot(x, y) <= Math.cos(SEG / 2) / Math.cos(a - SEG / 2)) POINTS.push([x, y]); }
/** The i-th point of an even spread over the lens opening. */
export const aperture = (i: number) => POINTS[i % POINTS.length];
