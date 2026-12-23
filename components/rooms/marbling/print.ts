import { MAX_OPS, OpList, type Job, type Renderer } from './gl';
import type { Op } from './logic';

/** One pull: the operations on the bath and the half-size of the sheet, in bath units. */
export interface Layer { ops: Op[]; w: number; h: number }

const PAPER = '#F2ECDD';

function grain() {
  const c = document.createElement('canvas'), x = (c.width = c.height = 256, c.getContext('2d')!), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = 214 + Math.random() * 41; d.data.set([v, v - 2, v - 7, 255], i); }
  x.putImageData(d, 0, 0);
  // a few long fibres
  x.lineWidth = 0.7;
  for (let i = 0; i < 90; i++) {
    const px = Math.random() * 256, py = Math.random() * 256, a = Math.random() * 7;
    x.strokeStyle = i % 2 ? 'rgba(150,128,96,.35)' : 'rgba(255,255,250,.7)';
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * 7, py + Math.sin(a) * 7, px + Math.cos(a + 0.5) * 15, py + Math.sin(a + 0.5) * 15); x.stroke();
  }
  return c;
}

/** The ragged edge of hand-made paper. */
function deckle(x: CanvasRenderingContext2D, W: number, H: number) {
  const m = Math.min(W, H) * 0.011, step = m * 0.8;
  const j = (i: number) => m * (0.35 + 0.65 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1));
  x.beginPath();
  let i = 0;
  for (let px = 0; px < W; px += step) x.lineTo(px, j(i++));
  for (let py = 0; py < H; py += step) x.lineTo(W - j(i++), py);
  for (let px = W; px > 0; px -= step) x.lineTo(px, H - j(i++));
  for (let py = H; py > 0; py -= step) x.lineTo(j(i++), py);
  x.closePath();
}

/**
 * Re-runs the operations at any size. `turned` gives the sheet as you see it in your hand (mirrored, deckled);
 * without it, the same ink as it lies on the water, for the sheet that is being peeled.
 */
export async function renderPrint(r: Renderer, layers: Layer[], long: number, turned: boolean, alive: () => boolean): Promise<HTMLCanvasElement | null> {
  const top = layers[layers.length - 1], size = Math.min(long, r.maxSize);
  const W = Math.round(top.w >= top.h ? size : (size * top.w) / top.h), H = Math.round(top.h >= top.w ? size : (size * top.h) / top.w);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const x = out.getContext('2d')!;
  if (turned) { deckle(x, W, H); x.clip(); }
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  const gl = r.gl, list = new OpList(gl);
  const to = r.target(W, H), tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
  const tx = tmp.getContext('2d')!;
  try {
    for (const layer of layers) {
      const count = Math.min(layer.ops.length, MAX_OPS);
      for (let i = 0; i < count; i++) list.set(i, layer.ops[i]);
      list.flush();
      const job: Job = { list, count, to, min: [-layer.w, -layer.h], px: (2 * layer.w) / W, next: 0 };
      // row 0 of the target is the top of the sheet, which is also row 0 of the image: no flip needed
      while (!r.work(job, 4e7)) { await new Promise(requestAnimationFrame); if (!alive()) return null; }
      const img = tx.createImageData(W, H), d = img.data;
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer));
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a && a < 255) { d[i] = (d[i] * 255) / a; d[i + 1] = (d[i + 1] * 255) / a; d[i + 2] = (d[i + 2] * 255) / a; }
        d[i + 3] = a * 0.965;
      }
      tx.putImageData(img, 0, 0);
      x.save();
      if (turned) { x.translate(W, 0); x.scale(-1, 1); }
      x.drawImage(tmp, 0, 0);
      x.restore();
    }
  } finally { r.free(to); gl.deleteTexture(list.tex); }
  x.globalCompositeOperation = 'multiply';
  const tile = document.createElement('canvas'), g = grain(), k = Math.max(0.7, size / 1800);
  tile.width = tile.height = Math.round(256 * k); tile.getContext('2d')!.drawImage(g, 0, 0, tile.width, tile.height);
  x.fillStyle = x.createPattern(tile, 'repeat')!;
  x.fillRect(0, 0, W, H);
  return out;
}
