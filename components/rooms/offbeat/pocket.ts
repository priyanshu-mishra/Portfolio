/** The pocket display: a dot-matrix screen where each hit sits early or late of its grid mark. */
import { VOICES, has, offsetMs, stepSeconds, type State } from './logic';

export const DRAWN = 2; // offsets are drawn at this multiple of true scale

export function drawPocket(c: HTMLCanvasElement, st: State, pattern: number, voice: number, felt: boolean, head: number | null, font: string) {
  const g = c.getContext('2d')!, w = c.clientWidth, h = c.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  const small = w < 500, left = small ? 44 : 70, right = small ? 8 : 18, top = 18, col = (w - left - right) / 16, row = (h - top - 6) / 5;
  const x = (s: number) => left + col * (s + 0.32);
  // Unlit dots of the matrix.
  g.fillStyle = 'rgba(226,230,205,0.07)';
  for (let yy = 4; yy < h - 2; yy += 7) for (let xx = 5; xx < w - 3; xx += 7) g.fillRect(xx, yy, 2, 2);
  g.font = `600 ${small ? 12 : 14}px ${font}`; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(226,230,205,0.75)';
  for (let s = 0; s < 16; s += small ? 4 : 1) g.fillText(String(s + 1), x(s) - 4, 9);
  g.fillStyle = 'rgba(226,230,205,0.22)';
  for (let s = 0; s < 16; s++) for (let y = top + 3; y < h - 4; y += 5) g.fillRect(x(s) - 0.5, y, 1, s % 4 ? 1 : 3);
  if (head !== null) { g.fillStyle = 'rgba(255,75,31,0.18)'; g.fillRect(left + col * head - 7, top, 14, h - top - 4); g.fillStyle = '#FF4B1F'; g.fillRect(left + col * head - 1, top, 2, h - top - 4); }
  const ms = stepSeconds(st.tempo) * 1000, p = st.patterns[pattern];
  for (let v = 0; v < 5; v++) {
    const cy = top + row * (v + 0.5), on = v === voice;
    if (on) { g.fillStyle = 'rgba(226,230,205,0.1)'; g.fillRect(2, cy - row / 2 + 1, w - 4, row - 2); }
    g.fillStyle = on ? '#E2E6CD' : 'rgba(226,230,205,0.65)';
    g.fillText(VOICES[v], small ? 6 : 14, cy);
    for (let s = 0; s < 16; s++) {
      if (!has(p, v, s)) continue;
      const off = offsetMs(st, pattern, v, s, felt), at = x(s) + (off / ms) * col * DRAWN, r = Math.min(on ? 5.5 : 4, row * 0.24);
      const lit = head !== null && Math.floor(head) === s;
      g.strokeStyle = 'rgba(226,230,205,0.7)'; g.lineWidth = 1;
      g.beginPath(); g.arc(x(s), cy, r, 0, 7); g.stroke();
      g.strokeStyle = g.fillStyle = lit ? '#FFD9C9' : on ? '#FF4B1F' : '#D9835F'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x(s), cy); g.lineTo(at, cy); g.stroke();
      g.beginPath(); g.arc(at, cy, r, 0, 7); g.fill();
      const n = Math.round(off);
      if (on && !small && row > 26) { g.fillStyle = '#E2E6CD'; g.fillText(n > 0 ? `+${n}` : String(n), at + r + 3, cy - 8); }
    }
  }
}
