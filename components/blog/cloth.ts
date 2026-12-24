// Copied from priyanshu-mishra/loose-threads (src/lib/cloth.ts), which leads. Turns a post into cloth: one stitch for every word.
export interface Dye { dye: string; stitch: string; warp: string }
const mix = (a: string, b: string, k: number) => { const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16); return `rgb(${[1, 3, 5].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)).join()})`; };

/** Every thread of a piece as a rectangle. Used by the browser (canvas) and by the build (share pictures). */
export function weave(cloth: string, cols: number, s: number, D: Dye, rect: (color: string, x: number, y: number, w: number, h: number) => void, from = 0, to = cloth.length, rows = Math.ceil(cloth.length / cols)) {
  const shade = Array.from({ length: 13 }, (_, n) => mix(D.dye, n < 6 ? D.warp : '#0B0D22', n < 6 ? (6 - n) * 0.09 : (n - 6) * 0.075)), g = Math.max(1, s * 0.16);
  const line = mix(D.warp, '#0B0D22', 0.2), knot = mix(D.stitch, '#0B0D22', 0.1);
  for (let i = from; i < cols * rows; i++) {
    const x = (i % cols) * s, y = Math.floor(i / cols) * s, c = cloth[i];
    if (!c || i >= to) { rect(line, x + s * 0.34, y, s * 0.32, s); continue; } // bare warp, not woven yet
    if (c < ':') { rect(mix(D.dye, '#0B0D22', 0.62), x, y + g / 2, s, s - g); continue; }
    const cited = c < 'a', n = c.toLowerCase().charCodeAt(0) - 96;
    if (cited) { rect(line, x + s * 0.34, y, s * 0.32, s); rect(knot, x - s * 0.22, y + g / 2, s * 1.44, s - g); continue; }
    if (n % 2) { rect(line, x + s * 0.34, y, s * 0.32, s); rect(shade[n], x, y + g / 2, s, s - g); } // the dyed thread passes over
    else { rect(shade[n], x, y + g, s, s - g * 2); rect(mix(D.warp, D.dye, 0.1), x + g / 2, y, s - g, s); } // it passes under the warp
  }
}

// From its src/lib/topics.ts
export const TOPICS = {
  safety: { label: 'AI safety', dye: '#C3323C', stitch: '#FFD23F' },
  ai: { label: 'AI models and agents', dye: '#3348BD', stitch: '#FF8A3D' },
  risk: { label: 'Risk', dye: '#14785C', stitch: '#FFB9CB' },
  music: { label: 'Music', dye: '#D99400', stitch: '#1C2A78' },
  building: { label: 'Building things', dye: '#87387E', stitch: '#86E8C8' },
} as const;
export type Topic = keyof typeof TOPICS;
export const WARP = '#F4F2FB';
