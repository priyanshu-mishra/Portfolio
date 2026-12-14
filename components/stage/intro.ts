/**
 * Opening sequence geometry. Renders the overlay's name to a 2D canvas with the same font, size and
 * baseline as the SVG <text> in components/chrome/Intro.tsx, samples the ink, and lays one particle
 * per sample on a plane facing the intro camera, so the particles cover the SVG name pixel for pixel.
 */
import { N } from './organism';
import { live } from './bridge';
import { loadDepthAsset, peekDepthAsset, proceduralRelief, sampleDepth } from './depth';

export interface IntroPoseLike { pos: readonly [number, number, number]; look: readonly [number, number, number]; fov: number }
export interface NameSamples {
  name: Float32Array; from: Float32Array;
  /** Each particle's place within the name's ink box, 0..1, so the hero mapping keeps the letters together in flight. */
  uv: Float32Array;
  /** CSS px of ink per particle, for dot size. */
  inkPerParticle: number;
}
export interface HeroSamples { /** Screen position of each particle on the heading, in NDC. */ ndc: Float32Array; inkPerParticle: number }

/** Baseline offset below the vertical centre, in em. Must match `dy` on the SVG text. */
export const NAME_DY = 0.32;

export async function sampleName(width: number, height: number, pose: IntroPoseLike, count = N): Promise<NameSamples | null> {
  const text = document.getElementById('intro-name');
  const svg = text?.closest('svg');
  if (!(text instanceof SVGTextElement) || !svg) return null;
  const cs = getComputedStyle(text);
  const fs = parseFloat(cs.fontSize);
  const label = (text.textContent ?? '').trim();
  if (!label || !(fs > 0)) return null;
  const font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
  try { await document.fonts.load(font, label); await document.fonts.ready; } catch { /* draw with whatever is there */ }

  const box = svg.getBoundingClientRect();
  const cx = box.left + box.width / 2, base = box.top + box.height / 2 + NAME_DY * fs;

  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.font = font;
  const tw = ctx.measureText(label).width;
  const pad = Math.ceil(fs * 0.25);
  const bw = Math.ceil(tw + pad * 2), top = Math.ceil(fs * 1.15), bh = top + Math.ceil(fs * 0.45);
  c.width = bw; c.height = bh;
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#000';
  ctx.fillText(label, bw / 2, top);
  const data = ctx.getImageData(0, 0, bw, bh).data;
  const ink: number[] = [];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (data[(y * bw + x) * 4 + 3] > 110) ink.push(y * bw + x);
  if (ink.length < 50) return null;
  let ix0 = bw, ix1 = 0, iy0 = bh, iy1 = 0;
  for (const k of ink) { const x = k % bw, y = (k / bw) | 0; if (x < ix0) ix0 = x; if (x > ix1) ix1 = x; if (y < iy0) iy0 = y; if (y > iy1) iy1 = y; }
  const iw = Math.max(1, ix1 - ix0 + 1), ih = Math.max(1, iy1 - iy0 + 1);

  // camera basis of the intro pose (looking at `look`, up +Y, no roll)
  const [px, py, pz] = pose.pos, [lx, ly, lz] = pose.look;
  let fx = lx - px, fy = ly - py, fz = lz - pz;
  const D = Math.hypot(fx, fy, fz) || 1;
  fx /= D; fy /= D; fz /= D;
  // right = f x up(0,1,0), normalised; up' = right x f
  let rx = -fz, rz = fx;
  const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const th = Math.tan((pose.fov * Math.PI) / 360), aspect = width / height;
  const ox = cx - bw / 2, oy = base - top;

  const name = new Float32Array(count * 3), from = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  const useRelief = live.shotsMode !== 'legacy';
  let sampled: ReturnType<typeof sampleDepth> | null = null;
  if (useRelief) {
    let real = peekDepthAsset('portrait', false, 128) ?? null;
    if (!real) {
      const waitMs = Math.max(0, Math.min(200, 1950 - performance.now()));
      real = waitMs > 0
        ? await Promise.race([
          loadDepthAsset('portrait', false, 128),
          new Promise<null>((res) => setTimeout(() => res(null), waitMs)),
        ])
        : null;
    }
    if (real) {
      sampled = sampleDepth(null, real.depth, real.width, real.height, count, {
        scaleX: 1.22, scaleY: 1.28, depthScale: 0.95, jitter: 0.65,
        minDepth: 0.22, depthPower: 1.2, preserveAspect: true, uniformForeground: true, seed: 'shot0-portrait-real',
      });
    } else {
      const relief = proceduralRelief('portrait', 'shot0', 96, 96);
      sampled = sampleDepth(null, relief.depth, relief.width, relief.height, count, {
        scaleX: 1.08, scaleY: 1.18, depthScale: 0.75, jitter: 0.8, seed: 'shot0-portrait',
      });
    }
  }
  for (let i = 0; i < count; i++) {
    const k = ink[(Math.random() * ink.length) | 0];
    const jx = (k % bw) + Math.random(), jy = Math.floor(k / bw) + Math.random();
    uv[i * 2] = (jx - ix0) / iw; uv[i * 2 + 1] = (jy - iy0) / ih;
    const sx = ox + jx, sy = oy + jy;
    const nx = (sx / width) * 2 - 1, ny = 1 - (sy / height) * 2;
    const a = nx * D * th * aspect, b = ny * D * th;
    const X = px + fx * D + rx * a + ux * b, Y = py + fy * D + uy * b, Z = pz + fz * D + rz * a + uz * b;
    name[i * 3] = X; name[i * 3 + 1] = Y; name[i * 3 + 2] = Z;
    if (sampled) {
      const rx0 = sampled.positions[i * 3], ry0 = sampled.positions[i * 3 + 1], rz0 = sampled.positions[i * 3 + 2];
      from[i * 3] = px + fx * D + rx * rx0 + ux * ry0 - fx * rz0;
      from[i * 3 + 1] = py + fy * D + uy * ry0 - fy * rz0;
      from[i * 3 + 2] = pz + fz * D + rz * rx0 + uz * ry0 - fz * rz0;
    } else {
      // scattered start: a loose cloud around the letters, in depth as well
      const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 0.35 + 1.5 * Math.pow(Math.random(), 1.3);
      from[i * 3] = X + r * s * Math.cos(t) * 1.3;
      from[i * 3 + 1] = Y + r * u * 0.7;
      from[i * 3 + 2] = Z + Math.max(-1.2, Math.min(0.9, r * s * Math.sin(t)));
    }
  }
  return { name, from, uv, inkPerParticle: ink.length / count };
}

/**
 * Samples the page's own heading (`#about .hero-name`) where it will sit once the page settles: same
 * font, size, letter-spacing and baseline as the DOM text, ancestor translations (entrance tweens)
 * taken out. Each particle goes to the heading pixel matching its place in the intro name (`uv`), so
 * the name travels as one piece. Handles a heading that wraps, word by word.
 */
export function sampleHero(width: number, height: number, uv: Float32Array): HeroSamples | null {
  const el = document.querySelector<HTMLElement>('#about .hero-name');
  const tn = el && [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
  if (!el || !tn || !el.getClientRects().length) return null;
  const cs = getComputedStyle(el);
  const fs = parseFloat(cs.fontSize);
  if (!(fs > 0)) return null;
  const font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;

  // where the text will be with no entrance transform applied
  let dx = 0, dy = 0;
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    const t = getComputedStyle(n).transform;
    if (t && t !== 'none') { const m = new DOMMatrixReadOnly(t); dx += m.m41; dy += m.m42; }
  }
  // baseline: a zero-size inline-block sits on it
  const probe = document.createElement('span');
  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  el.appendChild(probe);
  const baseY = probe.getBoundingClientRect().top;
  probe.remove();

  const text = tn.textContent ?? '';
  const words: { w: string; r: DOMRect }[] = [];
  const range = document.createRange();
  for (const m of text.matchAll(/\S+/g)) {
    range.setStart(tn, m.index); range.setEnd(tn, m.index + m[0].length);
    words.push({ w: m[0], r: range.getBoundingClientRect() });
  }
  if (!words.length) return null;
  const off = baseY - words[words.length - 1].r.top; // baseline below each line box's top
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const { r } of words) { bx0 = Math.min(bx0, r.left); by0 = Math.min(by0, r.top); bx1 = Math.max(bx1, r.right); by1 = Math.max(by1, r.bottom); }
  const pad = Math.ceil(fs * 0.3);
  const ox = Math.floor(bx0 - dx) - pad, oy = Math.floor(by0 - dy) - pad;
  const bw = Math.ceil(bx1 - bx0) + pad * 2, bh = Math.ceil(by1 - by0) + pad * 2;
  if (bw <= 0 || bh <= 0 || bw * bh > 4e6) return null;

  const c = document.createElement('canvas');
  c.width = bw; c.height = bh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.font = font; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#000';
  if (cs.letterSpacing !== 'normal' && 'letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing;
  for (const { w, r } of words) ctx.fillText(w, r.left - dx - ox, r.top + off - dy - oy);
  const data = ctx.getImageData(0, 0, bw, bh).data;
  const mask = new Uint8Array(bw * bh);
  let count = 0, ix0 = bw, ix1 = 0, iy0 = bh, iy1 = 0;
  const ink: number[] = [];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    if (data[(y * bw + x) * 4 + 3] > 110) {
      mask[y * bw + x] = 1; count++; ink.push(y * bw + x);
      if (x < ix0) ix0 = x; if (x > ix1) ix1 = x; if (y < iy0) iy0 = y; if (y > iy1) iy1 = y;
    }
  }
  if (count < 50) return null;
  const iw = ix1 - ix0 + 1, ih = iy1 - iy0 + 1;

  const np = uv.length / 2;
  const ndc = new Float32Array(np * 2);
  for (let i = 0; i < np; i++) {
    const tx = Math.round(ix0 + uv[i * 2] * iw - 0.5), ty = Math.round(iy0 + uv[i * 2 + 1] * ih - 0.5);
    let hit = -1;
    // nearest ink pixel to the matching spot, searched in growing square rings
    for (let r = 0; r <= 10 && hit < 0; r++) {
      for (let yy = ty - r; yy <= ty + r && hit < 0; yy++) {
        if (yy < 0 || yy >= bh) continue;
        const step = yy === ty - r || yy === ty + r ? 1 : 2 * r || 1;
        for (let xx = tx - r; xx <= tx + r; xx += step) {
          if (xx >= 0 && xx < bw && mask[yy * bw + xx]) { hit = yy * bw + xx; break; }
        }
      }
    }
    if (hit < 0) hit = ink[(Math.random() * ink.length) | 0];
    const sx = ox + (hit % bw) + Math.random(), sy = oy + Math.floor(hit / bw) + Math.random();
    ndc[i * 2] = (sx / width) * 2 - 1;
    ndc[i * 2 + 1] = 1 - (sy / height) * 2;
  }
  return { ndc, inkPerParticle: count / np };
}
