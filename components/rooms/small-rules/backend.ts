import { HUES, type Physics, type Sim } from './sim';

export const BG = '#04070a';
export const RGB = HUES.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
export interface Pointer { mode: number; x: number; y: number; dx: number; dy: number; radius: number }

export interface Backend {
  readonly kind: 'gpu' | 'cpu';
  /** Replace every dot with the ones in `sim` (positions, kinds, stillness). */
  load(sim: Sim): void;
  rules(table: number[], physics: Physics): void;
  drop(dots: { x: number; y: number; kind: number }[]): void;
  /** Advance `steps` steps, then draw. `keep` is how much of the last frame's trail survives (0 clears). */
  frame(steps: number, pointer: Pointer, keep: number): void;
  count(): number;
  dispose(): void;
}

/** A dot's fixed depth under the lens: 0 in the focal plane, 1 well out of it. */
export const depth = (i: number) => { const h = ((i * 2654435761) >>> 0) / 4294967296; return h * h * h; };
