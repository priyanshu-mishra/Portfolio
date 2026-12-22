/**
 * Opening sequence geometry: where the dots land on the page's own heading.
 */
export interface HeroSamples { /** Screen position of each particle on the heading, in NDC. */ ndc: Float32Array; inkPerParticle: number }

/**
 * Samples the page's own heading (`#about .hero-name`) where it will sit once the page settles: same
 * font, size, letter-spacing and baseline as the DOM text, ancestor translations (entrance tweens)
 * taken out. Handles a heading that wraps, word by word.
 */
export function sampleHero(width: number, height: number, np: number): HeroSamples | null {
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
  let count = 0;
  const ink: number[] = [];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    if (data[(y * bw + x) * 4 + 3] > 110) {
      count++; ink.push(y * bw + x);
    }
  }
  if (count < 50) return null;

  const ndc = new Float32Array(np * 2);
  for (let i = 0; i < np; i++) {
    const hit = ink[(Math.random() * ink.length) | 0], sx = ox + (hit % bw) + Math.random(), sy = oy + Math.floor(hit / bw) + Math.random();
    ndc[i * 2] = (sx / width) * 2 - 1;
    ndc[i * 2 + 1] = 1 - (sy / height) * 2;
  }
  return { ndc, inkPerParticle: count / np };
}
