// Canvas drawing for the stage and the poster.
import { blend, figures, INK, PAPER, BLUE, POSES, type Shape } from './figure';
import { flip, node, type Side } from './graph';
import { account, ROUND, clockText, type Game } from './game';

export interface Frame { pos: string; you: Side }

/** The drawing between two frames; t 0..1. Your figure stays yours, so a sweep really rolls you over. */
export function between(from: Frame, to: Frame, t: number): Shape[] {
  const P = POSES[from.pos], Q = POSES[to.pos], swapped = from.you !== to.you;
  const was = (role: Side) => P[swapped ? flip(role) : role]; // the same person's old joints
  const lift = swapped && P.b[5] > 300 ? 70 : 0; // only roll up and over when it starts on the floor
  const order = t < 0.5 ? (swapped ? P.order.replace(/[AB]/g, (c) => (c === 'A' ? 'B' : 'A')) : P.order) : Q.order;
  return figures(blend(was('a'), Q.a, t, lift), blend(was('b'), Q.b, t, lift), order, to.you);
}

export function paint(ctx: CanvasRenderingContext2D, shapes: Shape[]) {
  ctx.lineJoin = 'round';
  for (const s of shapes) {
    const p = new Path2D(s.d);
    if (s.stroke) { ctx.strokeStyle = s.stroke; ctx.lineWidth = s.w!; ctx.stroke(p); }
    if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(p); }
  }
}

/** The part of the 800x480 sheet that ever holds a figure. */
export const VIEW = { x: 90, y: 90, w: 620, h: 362 };

export function still(ctx: CanvasRenderingContext2D, frame: Frame, x: number, y: number, w: number) {
  const k = w / VIEW.w;
  ctx.save();
  ctx.translate(x - VIEW.x * k, y - VIEW.y * k);
  ctx.scale(k, k);
  ctx.fillStyle = INK; ctx.fillRect(VIEW.x + 20, 441, VIEW.w - 40, 3);
  paint(ctx, between(frame, frame, 1));
  ctx.restore();
}

/** The round as a wall chart: every change of position, in order. */
export function poster(g: Game, font: string): HTMLCanvasElement {
  const steps = [{ pos: 'standing', you: 'a' as Side, label: 'Start' }];
  for (const e of g.log) {
    if (e.pos !== steps[steps.length - 1].pos) steps.push({ pos: e.pos, you: e.you, label: `${e.who ? 'Them' : 'Me'}: ${e.move}` });
  }
  const shown = steps.slice(-12), skipped = steps.length - shown.length;
  const W = 1200, cols = 3, cw = 352, ch = 290, rows = Math.ceil(shown.length / cols), H = 390 + rows * ch + 90;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  x.strokeStyle = INK; x.lineWidth = 6; x.strokeRect(28, 28, W - 56, H - 56); x.lineWidth = 2; x.strokeRect(42, 42, W - 84, H - 84);
  x.fillStyle = INK; x.font = `800 150px ${font}`; x.fillText('Position', 72, 200);
  x.fillStyle = BLUE; x.fillRect(72, 232, 190, 16);
  x.fillStyle = INK; x.font = `600 36px ${font}`;
  let line = '', ly = 305;
  for (const word of account(g).split(' ')) {
    if (x.measureText(`${line} ${word}`).width > W - 150) { x.fillText(line, 72, ly); line = word; ly += 46; }
    else line = line ? `${line} ${word}` : word;
  }
  x.fillText(line, 72, ly);
  shown.forEach((s, i) => {
    const cx = 72 + (i % cols) * cw, cy = 390 + Math.floor(i / cols) * ch;
    still(x, s, cx, cy, 320);
    x.fillStyle = INK; x.font = `800 27px ${font}`; x.fillText(`${i + 1 + skipped}. ${node(s.pos).name}`, cx, cy + 222, 320);
    x.font = `400 21px ${font}`; x.fillText(s.label, cx, cy + 252, 320);
  });
  x.font = `400 22px ${font}`;
  x.fillText(`Solid figure is me. Mat time used ${clockText(ROUND - g.clock)}. Round ${g.seed}.`, 72, H - 72);
  return c;
}
