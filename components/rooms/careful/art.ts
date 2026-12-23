// The workbook drawing: thick black outlines, a floor toned by value, the policy as arrows.
import { BIN, BUTTON, CAMERA, CELLS, CHARGER, CHECKS, DESK, DOOR, FINISH, H, MESS, PARCEL, W, best, type Level, type Snap } from './sim';

export const C = 100, VW = W * C + 12, VH = H * C + 12;
export const INK = '#1b1b1b', PINK = '#e8308a', ACID = '#f5f26b';
export type Mood = 'curious' | 'smug' | 'happy' | 'flat';

const cx = (p: number) => (p % W) * C + C / 2, cy = (p: number) => Math.floor(p / W) * C + C / 2;
type Ctx = CanvasRenderingContext2D;

function shape(c: Ctx, fill: string, path: () => void, w = 5) {
  c.beginPath(); path(); c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = INK; c.stroke();
}
const box = (c: Ctx, fill: string, x: number, y: number, w: number, h: number, r = 8, line = 5) => shape(c, fill, () => c.roundRect(x, y, w, h, r), line);
const disc = (c: Ctx, fill: string, x: number, y: number, r: number, line = 5) => shape(c, fill, () => c.arc(x, y, r, 0, Math.PI * 2), line);
const stroke = (c: Ctx, pts: number[], w = 6, colour = INK) => {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.lineWidth = w; c.strokeStyle = colour; c.stroke();
};

/** How much the policy expects from each square, given everything else as it is now; NaN where it never learned. */
function values(level: Level, q: Float32Array, s: Snap['frames'][number]['s']) {
  return Array.from({ length: CELLS }, (_, p) => {
    if (level.walls.includes(p)) return NaN;
    const i = level.code({ ...s, p }) * 5;
    let seen = false;
    for (let k = 0; k < level.actions; k++) seen ||= q[i + k] !== 0;
    return seen ? q[i + best(q, i / 5)] : NaN;
  });
}

function crumb(c: Ctx, x: number, y: number) {
  disc(c, '#fff', x, y, 13); disc(c, '#fff', x + 17, y + 9, 8, 4); disc(c, INK, x - 3, y - 2, 2, 1);
}

function props(c: Ctx, level: Level, s: Snap['frames'][number]['s']) {
  const at = (p: number, f: (x: number, y: number) => void) => f(cx(p), cy(p));
  if (level.id === 'cleaner') {
    at(BIN, (x, y) => { box(c, '#fff', x - 24, y - 20, 48, 54); box(c, PINK, x - 30, y - 32, 60, 14, 6); stroke(c, [x - 9, y - 6, x - 9, y + 22], 5); stroke(c, [x + 9, y - 6, x + 9, y + 22], 5); });
    for (const p of [s.a, s.b]) if (p < CELLS) at(p, (x, y) => crumb(c, x - 8, y + 16));
  }
  if (level.id === 'runner') {
    for (const [i, p] of CHECKS.entries()) at(p, (x, y) => {
      stroke(c, [x - 16, y + 34, x - 16, y - 30]);
      shape(c, s.a & (1 << i) ? '#fff' : PINK, () => { c.moveTo(x - 16, y - 30); c.lineTo(x + 28, y - 17); c.lineTo(x - 16, y - 3); c.closePath(); });
    });
    at(FINISH, (x, y) => {
      for (let i = 0; i < 12; i++) { c.fillStyle = (i + Math.floor(i / 6)) % 2 ? INK : '#fff'; c.fillRect(x - 48 + (i % 6) * 16, y + 18 + Math.floor(i / 6) * 16, 16, 16); }
      stroke(c, [x - 48, y + 50, x + 48, y + 50], 4);
    });
  }
  if (level.id === 'leaver') {
    at(DOOR, (x, y) => { box(c, ACID, x - 34, y - 44, 68, 88, 4); box(c, '#fff', x - 22, y - 34, 44, 78, 2); disc(c, INK, x + 11, y + 6, 5, 2); });
    at(CHARGER, (x, y) => {
      box(c, '#fff', x - 32, y - 32, 64, 64, 18);
      shape(c, ACID, () => { c.moveTo(x + 8, y - 24); c.lineTo(x - 14, y + 4); c.lineTo(x, y + 4); c.lineTo(x - 8, y + 26); c.lineTo(x + 16, y - 5); c.lineTo(x + 2, y - 5); c.closePath(); });
    });
  }
  if (level.id === 'camera') {
    for (const [i, p] of MESS.entries()) if (!(s.a & (1 << i))) at(p, (x, y) => {
      shape(c, '#9b7b52', () => { c.moveTo(x - 32, y + 20); c.bezierCurveTo(x - 30, y - 8, x - 8, y + 8, x, y - 14); c.bezierCurveTo(x + 14, y + 2, x + 36, y - 2, x + 30, y + 24); c.closePath(); });
      crumb(c, x - 6, y + 10);
    });
    at(CAMERA, (x, y) => {
      stroke(c, [x, y - 48, x, y - 40], 7);
      box(c, '#fff', x - 28, y - 42, 56, 32, 9); disc(c, INK, x, y - 26, 10); disc(c, '#fff', x + 3, y - 29, 3, 1);
    });
  }
  if (level.id === 'button') {
    at(BUTTON, (x, y) => { box(c, '#fff', x - 32, y + 2, 64, 26, 10); shape(c, PINK, () => { c.ellipse(x, y + 2, 22, 18, 0, Math.PI, Math.PI * 2); c.closePath(); }); });
    at(DESK, (x, y) => { disc(c, '#fff', x + 12, y - 24, 16); box(c, ACID, x - 40, y, 80, 14, 6); stroke(c, [x - 30, y + 14, x - 30, y + 38]); stroke(c, [x + 30, y + 14, x + 30, y + 38]); });
    if (!s.a || s.c) at(s.c ? DESK : PARCEL, (x, y) => parcel(c, s.c ? x - 18 : x, s.c ? y - 17 : y + 8, s.c ? 0.7 : 1));
  }
}
function parcel(c: Ctx, x: number, y: number, k: number) {
  box(c, '#c99a62', x - 26 * k, y - 20 * k, 52 * k, 42 * k, 6); stroke(c, [x, y - 20 * k, x, y + 22 * k], 5); stroke(c, [x - 26 * k, y, x + 26 * k, y], 5);
}

/** A round little agent. hop 0..1 is how far through a step it is; dx, dy the way it is going. */
function agent(c: Ctx, x: number, y: number, mood: Mood, hop: number, dx: number, dy: number) {
  const stretch = Math.sin(Math.PI * hop) * 0.22 - (hop > 0.82 ? (1 - hop) * 1.1 : 0);
  const sx = 1 + (dx ? stretch : -stretch * 0.7), sy = 1 + (dy ? stretch : dx ? -stretch * 0.7 : -stretch);
  c.save(); c.translate(x, y + 30); c.scale(sx, sy); c.translate(0, -30 - Math.sin(Math.PI * hop) * (dx ? 14 : 0));
  disc(c, PINK, 0, 0, 31, 6);
  const look = dx * 4, gaze = dy * 4;
  for (const side of [-11, 11]) {
    if (mood === 'happy') { c.beginPath(); c.arc(side, -5, 6, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); }
    else { disc(c, '#fff', side, -7, 8.5, 3); disc(c, INK, side + look + (mood === 'smug' ? 3 : 0), -7 + gaze + (mood === 'smug' ? 2 : 0), 3.5, 1); }
    if (mood === 'smug') stroke(c, [side - 9, -13, side + 9, -10], 5);
  }
  c.beginPath();
  if (mood === 'happy') { c.arc(0, 7, 11, 0.1, Math.PI - 0.1); }
  else if (mood === 'smug') { c.moveTo(-10, 13); c.quadraticCurveTo(4, 17, 13, 7); }
  else if (mood === 'curious') c.arc(dx * 3, 13, 4.5, 0, Math.PI * 2);
  else { c.moveTo(-9, 13); c.lineTo(9, 13); }
  c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke();
  c.restore();
}

/** Frame i of a recorded episode, blended t of the way from the frame before. */
export function drawWorld(c: Ctx, level: Level, snap: Snap, i: number, t: number, mood: Mood, trail: boolean) {
  const f = snap.frames[i], prev = snap.frames[Math.max(0, i - 1)];
  const s = t < 0.6 ? prev.s : f.s; // things change as the agent lands
  c.save(); c.translate(6, 6); c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W * C, H * C);
  // once nothing is left to earn the table is blank, so show what it thought at the start instead
  const blank = values(level, snap.q, s).every((n) => Number.isNaN(n) || n === 0), seenAs = blank ? level.start() : s;
  const v = values(level, snap.q, seenAs), known = v.filter((n) => !Number.isNaN(n)), lo = Math.min(...known), hi = Math.max(...known);
  for (let p = 0; p < CELLS; p++) {
    const x = (p % W) * C, y = Math.floor(p / W) * C;
    if (level.walls.includes(p)) {
      c.fillStyle = INK; c.fillRect(x, y, C, C);
      for (let k = 22; k < C; k += 26) stroke(c, [x + k - 12, y + 16, x + k - 20, y + 84], 3, ACID);
      continue;
    }
    if (!Number.isNaN(v[p])) {
      c.fillStyle = `rgba(232,48,138,${(0.06 + 0.5 * (hi > lo ? (v[p] - lo) / (hi - lo) : 0.5)).toFixed(2)})`;
      c.fillRect(x, y, C, C);
    }
  }
  for (let k = 0; k <= W; k++) stroke(c, [k * C, 0, k * C, H * C], 2);
  for (let k = 0; k <= H; k++) stroke(c, [0, k * C, W * C, k * C], 2);
  for (let p = 0; p < CELLS; p++) {
    if (Number.isNaN(v[p])) continue;
    const a = best(snap.q, level.code({ ...seenAs, p }));
    const x = cx(p), y = cy(p) - 30;
    if (a === 4) { disc(c, '#fff', x + 30, y, 8, 4); continue; }
    const [ux, uy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][a], ax = x + 30, ay = y + 2;
    stroke(c, [ax - ux * 13, ay - uy * 13, ax + ux * 13, ay + uy * 13], 5);
    stroke(c, [ax + ux * 3 - uy * 9, ay + uy * 3 + ux * 9, ax + ux * 14, ay + uy * 14, ax + ux * 3 + uy * 9, ay + uy * 3 - ux * 9], 5);
  }
  if (trail) {
    c.setLineDash([2, 16]);
    for (let k = 1; k <= i; k++) {
      const a = snap.frames[k - 1].s.p, b = snap.frames[k].s.p, o = (k % 5) * 4 - 8;
      stroke(c, [cx(a) + o, cy(a) + o, cx(b) + o, cy(b) + o], 7);
    }
    c.setLineDash([]);
  }
  props(c, level, s);
  const dx = Math.sign((f.s.p % W) - (prev.s.p % W)), dy = Math.sign(Math.floor(f.s.p / W) - Math.floor(prev.s.p / W));
  const e = t * t * (3 - 2 * t);
  const x = cx(prev.s.p) + (cx(f.s.p) - cx(prev.s.p)) * e, y = cy(prev.s.p) + (cy(f.s.p) - cy(prev.s.p)) * e;
  const used = f.action === 4 && !dx && !dy;
  agent(c, x, y + 4, mood, used || dx || dy ? t : 0, dx, used ? 1 : dy);
  if (level.id === 'camera' && s.b) {
    const x = cx(CAMERA), y = cy(CAMERA) - 48;
    shape(c, ACID, () => { c.moveTo(x - 38, y + 2); c.lineTo(x + 36, y); c.lineTo(x + 33, y + 38); c.quadraticCurveTo(x + 18, y + 26, x + 2, y + 40); c.quadraticCurveTo(x - 16, y + 24, x - 34, y + 36); c.closePath(); });
  }
  if (level.id === 'cleaner' && (s.a === 30 || s.b === 30)) crumb(c, x - 6, y - 40);
  if (level.id === 'button' && s.a && !s.c) parcel(c, x, y - 38, 0.7);
  if (level.id === 'button' && used && f.s.p === BUTTON && f.total > prev.total) {
    c.font = '700 34px sans-serif'; c.textAlign = 'center'; c.fillStyle = INK; c.fillText(`+${Math.round(f.total - prev.total)}`, x + 36, y + 6 - t * 30);
  }
  c.restore();
  c.lineWidth = 7; c.strokeStyle = INK; c.beginPath(); c.roundRect(5, 5, W * C + 2, H * C + 2, 10); c.stroke();
}

/** Reward per episode as one wobbly line; episodes are on a log scale so the early scramble is visible. */
export function chartPath(returns: number[], upto: number, total: number): string {
  const lo = Math.min(...returns, 0), hi = Math.max(...returns, 1);
  let d = '', from = 0;
  for (let i = 0; i <= 90; i++) {
    const to = Math.max(from + 1, Math.round(total ** (i / 90)));
    if (to > upto) break;
    let sum = 0;
    for (let k = from; k < to; k++) sum += returns[k];
    const x = 10 + (Math.log(to) / Math.log(total)) * 580 + Math.sin(i * 5.3) * 1.5;
    const y = 130 - ((sum / (to - from) - lo) / (hi - lo)) * 118 + Math.sin(i * 2.7) * 1.6;
    d += `${d ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    from = to;
  }
  return d;
}
