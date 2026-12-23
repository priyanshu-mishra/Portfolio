/** Gets real outlines out of a web font: draw a letter large on a canvas, walk the edge of what was painted. */
import { FACES } from './logic';
import { contours, hash, tidy, type Poly } from './geo';
import type { Glyph } from './fx';

export interface Traced extends Glyph { nodes: Poly[]; values: [string, number][] }
export interface Metrics { x: number; cap: number; asc: number; desc: number }

export class Press {
  families: string[];
  private el = document.createElement('canvas');
  private cache = new Map<string, Traced>();
  private kern = new Map<string, number>();

  constructor(host: HTMLElement, families: string[]) {
    this.families = families;
    // the canvas has to be in the document: that is what lets it take font-variation-settings
    this.el.setAttribute('aria-hidden', 'true');
    this.el.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    host.append(this.el);
  }
  load(face: number, text = 'loud') { return document.fonts.load(`${FACES[face].weight} 100px ${this.families[face]}`, text); }
  dispose() { this.el.remove(); this.cache.clear(); }
  has(face: number, ch: string, a: number, b: number, res: number) { return this.cache.has(`${face}|${res}|${a}|${b}|${ch}`); }

  private ctx(face: number, a: number, b: number, res: number) {
    const f = FACES[face], [A, B] = f.axes;
    const vary = [f.fixed, ...[[A.tag, a], [B.tag, b]].filter(([t]) => t !== 'wght').map(([t, v]) => `"${t}" ${v}`)].filter(Boolean).join(', ');
    this.el.style.fontVariationSettings = vary || 'normal';
    const ctx = this.el.getContext('2d', { willReadFrequently: true })!;
    // the same font string twice is ignored, so change it first or the old axes stick
    ctx.font = '1px serif';
    ctx.font = `${A.tag === 'wght' ? a : f.weight} ${res}px ${this.families[face]}`;
    return ctx;
  }

  /** `a` and `b` are values on the face's two axes. `res` is the size in pixels the letter is traced at. */
  glyph(face: number, ch: string, a: number, b: number, res: number): Traced {
    const key = `${face}|${res}|${a}|${b}|${ch}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    let ctx = this.ctx(face, a, b, res);
    const t = ctx.measureText(ch), pad = 3;
    const left = Math.ceil(t.actualBoundingBoxLeft) + pad, top = Math.ceil(t.actualBoundingBoxAscent) + pad;
    const w = Math.max(1, left + Math.ceil(t.actualBoundingBoxRight) + pad), h = Math.max(1, top + Math.ceil(t.actualBoundingBoxDescent) + pad);
    this.el.width = w; this.el.height = h;
    ctx = this.ctx(face, a, b, res);
    ctx.fillText(ch, left, top);
    const data = ctx.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];

    const nodes: Poly[] = [], loops: Poly[] = [];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const raw of contours(alpha, w, h)) {
      for (let i = 0; i < raw.length; i += 2) {
        raw[i] = (raw[i] + 0.5 - left) / res; raw[i + 1] = (raw[i + 1] + 0.5 - top) / res;
        x0 = Math.min(x0, raw[i]); x1 = Math.max(x1, raw[i]); y0 = Math.min(y0, raw[i + 1]); y1 = Math.max(y1, raw[i + 1]);
      }
      const node = tidy(raw, 0.22 / res, 9);
      nodes.push(tidy(node, 2.2 / res, 9));
      loops.push(tidy(node, 0, 1 / 30));
    }
    if (!loops.length) x0 = y0 = x1 = y1 = 0;

    // a small copy of the ink, to ask later whether a point falls inside the letter
    const D = Math.max(1, Math.round(res / 110)), mw = Math.ceil(w / D), mh = Math.ceil(h / D), mask = new Uint8Array(mw * mh);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) mask[y * mw + x] = alpha[Math.min(h - 1, y * D + (D >> 1)) * w + Math.min(w - 1, x * D + (D >> 1))] > 127 ? 1 : 0;
    const inside = (x: number, y: number) => {
      const i = Math.floor((x * res + left) / D), j = Math.floor((y * res + top) / D);
      return i >= 0 && j >= 0 && i < mw && j < mh && mask[j * mw + i] === 1;
    };
    const fill: number[] = [], step = 0.028;
    for (let y = y0, n = 0; y < y1; y += step) for (let x = x0; x < x1; x += step, n++) {
      const px = x + (hash(n) - 0.5) * step, py = y + (hash(n + 7919) - 0.5) * step;
      if (inside(px, py)) fill.push(px, py);
    }
    const out: Traced = {
      loops, nodes, adv: t.width / res, box: [x0, y0, x1, y1], inside, fill: Float32Array.from(fill), seed: ch.codePointAt(0)!, cache: {},
      values: FACES[face].axes[0].tag === FACES[face].axes[1].tag ? [[FACES[face].axes[0].tag, a]] : [[FACES[face].axes[0].tag, a], [FACES[face].axes[1].tag, b]],
    };
    if (this.cache.size > 1400) this.cache.clear();
    this.cache.set(key, out);
    return out;
  }

  /** Pair kerning in em, taken at the resting axes. */
  pair(face: number, l: string, r: string): number {
    const key = `${face}|${l}${r}`;
    let k = this.kern.get(key);
    if (k === undefined) {
      const [A, B] = FACES[face].axes, c = this.ctx(face, A.rest, B.rest, 200);
      k = (c.measureText(l + r).width - c.measureText(l).width - c.measureText(r).width) / 200;
      this.kern.set(key, k);
    }
    return k;
  }

  metrics(face: number): Metrics {
    const [A, B] = FACES[face].axes, c = this.ctx(face, A.rest, B.rest, 200);
    const up = (s: string) => c.measureText(s).actualBoundingBoxAscent / 200;
    return { x: up('x'), cap: up('H'), asc: up('h'), desc: c.measureText('p').actualBoundingBoxDescent / 200 };
  }
}
