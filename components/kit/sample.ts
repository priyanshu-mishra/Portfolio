/** Even spreads of sample points. A picture is the average of many renders, and these say how each one differs. */
export const halton = (i: number, b: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
/** The i-th point of an even spread over a disc of radius 1. */
export const disc = (i: number, b = 2, c = 3): [number, number] => { const r = Math.sqrt(halton(i + 1, b)), a = halton(i + 1, c) * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a)]; };
