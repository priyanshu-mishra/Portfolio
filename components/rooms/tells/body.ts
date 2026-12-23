/** The bodies: authored key poses, two-bone IK for arms and legs, and tapered brush limbs. y is up. */
import { CHARGED, HOP_LEN, MOVES, THROW_HIT, THROW_LEN, type Fighter, type MoveId } from './logic';

/* A pose, facing right, from the point on the ground under the fighter:
   hipX hipY lean headTilt | front hand xy | back hand xy | front foot xy | back foot xy */
export type Pose = number[];
export const POSE = 12;
const IDLE: Pose = [-4, 89, 0.15, 0, 40, 141, 17, 133, 31, 0, -34, 0];
const CROUCH: Pose = [-8, 58, 0.34, -0.05, 38, 108, 16, 100, 36, 0, -38, 0];
const GUARD: Pose = [-11, 84, 0.04, 0.16, 27, 166, 21, 148, 30, 0, -38, 0];
const LOWGUARD: Pose = [-12, 52, 0.3, 0.05, 42, 74, 30, 104, 38, 0, -42, 0];
const JAB_W: Pose = [-11, 87, 0.05, 0, 22, 145, 6, 130, 31, 0, -34, 0];
const JAB: Pose = [14, 85, 0.32, -0.08, 100, 150, 8, 132, 45, 0, -33, 0];
const CROSS_W: Pose = [-9, 87, -0.03, 0, 34, 142, -24, 136, 40, 0, -34, 0];
const CROSS: Pose = [20, 82, 0.45, -0.1, 0, 136, 108, 148, 47, 0, -29, 5];
const LAUNCH_W: Pose = [2, 62, 0.55, -0.15, 34, 100, -12, 66, 45, 0, -32, 0];
const LAUNCH: Pose = [18, 99, -0.02, -0.25, 4, 134, 50, 204, 42, 0, -16, 9];
const KICK_W: Pose = [-8, 76, -0.02, 0.05, 36, 138, 2, 134, 8, 34, -30, 0];
const KICK: Pose = [14, 63, -0.34, 0.3, 36, 126, -40, 112, 109, 12, -24, 0];
const HEAVY_W: Pose = [-22, 78, -0.28, 0.15, 14, 138, -42, 186, 30, 0, -46, 0];
const HEAVY_M: Pose = [4, 90, 0.1, 0, 30, 130, 14, 214, 48, 8, -40, 0];
const HEAVY: Pose = [34, 70, 0.72, -0.25, -4, 108, 100, 104, 66, 0, -30, 8];
const THROW_W: Pose = [-11, 84, 0.08, 0, 26, 112, 10, 100, 31, 0, -36, 0];
const GRAB: Pose = [18, 78, 0.44, -0.1, 98, 134, 90, 116, 48, 0, -30, 0];
const LIFT: Pose = [2, 84, -0.3, -0.15, 34, 184, 46, 170, 34, 0, -36, 0];
const SLAM: Pose = [24, 57, 0.82, -0.3, 76, 52, 66, 36, 52, 0, -34, 0];
const HIT: Pose = [-22, 85, -0.32, -0.4, 8, 118, -34, 112, 26, 0, -48, 0];
const HITLOW: Pose = [-10, 76, 0.5, 0.3, 46, 96, -4, 92, 14, 10, -38, 0];
const BLOCKED: Pose = [-20, 80, -0.1, 0.25, 20, 162, 14, 144, 26, 0, -46, 0];
const PARRIED: Pose = [-24, 84, -0.42, -0.25, 34, 190, -56, 150, 40, 13, -32, 0];
const AIR: Pose = [0, 62, -1.05, -0.3, 26, 108, -56, 126, 46, 78, 26, 42];
const DOWN: Pose = [-6, 13, -1.52, 0.12, -40, 6, -86, 7, 42, 1, 68, 5];
const RISE: Pose = [-6, 42, 0.62, -0.2, 40, 52, -22, 6, 32, 0, -34, 0];
const HOP: Pose = [0, 90, 0.2, -0.05, 40, 148, -20, 146, 26, 32, -26, 24];
const DASH_F: Pose = [16, 76, 0.46, -0.2, 34, 128, -30, 118, 58, 0, -40, 9];
const DASH_B: Pose = [-18, 80, -0.14, 0.1, 24, 146, 6, 132, 18, 11, -46, 0];
const WIN: Pose = [0, 95, -0.04, -0.14, 20, 98, 22, 216, 22, 0, -24, 0];
const WALK: Pose = [0, 90, 0.19, 0, 38, 138, 16, 131, 22, 0, -24, 0];

type Key = [number, Pose, ((k: number) => number)?];
const inOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const out = (k: number) => 1 - (1 - k) ** 3;
const snap = (k: number) => k * k * k * k; // hangs back, then fires
const linear = (k: number) => k;

function strike(id: MoveId, wind: Pose, hit: Pose): Key[] {
  const m = MOVES[id], s = m.startup, e = s + m.active, end = e + m.rec;
  // wind up, snap out, sink a little past it, hang, come back
  const over = hit.map((v, i) => v + (v - wind[i]) * 0.06);
  return [[0, IDLE], [s * 0.65, wind, out], [s, hit, snap], [e, over, out], [e + m.rec * 0.35, hit, inOut], [end, IDLE, inOut]];
}
const KEYS: Record<Exclude<MoveId, 'heavy' | 'throw'>, Key[]> = { jab: strike('jab', JAB_W, JAB), cross: strike('cross', CROSS_W, CROSS), launch: strike('launch', LAUNCH_W, LAUNCH), kick: strike('kick', KICK_W, KICK) };
const H = MOVES.heavy, HEAVY_KEYS: Key[] = [[0, HEAVY_W], [H.startup * 0.6, HEAVY_M, inOut], [H.startup, HEAVY, snap], [H.startup + H.active + 7, HEAVY, linear], [H.startup + H.active + H.rec, IDLE, inOut]];
const T = MOVES.throw, TRY_KEYS: Key[] = [[0, IDLE], [T.startup * 0.6, THROW_W, out], [T.startup, GRAB, snap], [T.startup + T.active + 6, GRAB, linear], [T.startup + T.active + T.rec, IDLE, inOut]];
const THROW_KEYS: Key[] = [[0, GRAB], [8, GRAB, linear], [18, LIFT, inOut], [THROW_HIT - 6, LIFT, linear], [THROW_HIT, SLAM, snap], [THROW_HIT + 6, SLAM, linear], [THROW_LEN, IDLE, inOut]];

function sample(keys: Key[], t: number, o: Pose) {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i][0]) i++;
  const [t0, a] = keys[i - 1], [t1, b, ease = inOut] = keys[i], k = ease(Math.max(0, Math.min(1, (t - t0) / Math.max(1e-4, t1 - t0))));
  for (let j = 0; j < POSE; j++) o[j] = a[j] + (b[j] - a[j]) * k;
}
const copy = (p: Pose, o: Pose) => { for (let j = 0; j < POSE; j++) o[j] = p[j]; };
const blend = (a: Pose, b: Pose, k: number, o: Pose) => { for (let j = 0; j < POSE; j++) o[j] = a[j] + (b[j] - a[j]) * k; };

/** The pose the rules ask for this frame. `time` drives breathing only. */
export function poseOf(f: Fighter, time: number, o: Pose, won: boolean) {
  switch (f.state) {
    case 'attack':
      sample(f.move === 'heavy' ? HEAVY_KEYS : f.move === 'throw' ? TRY_KEYS : KEYS[f.move as keyof typeof KEYS], f.t, o);
      return;
    case 'charge':
      blend(IDLE, HEAVY_W, out(Math.min(1, f.charge / 10)), o);
      if (f.charge >= CHARGED) { o[0] += Math.sin(time * 70) * 1.6; o[6] -= 4; }
      return;
    case 'throwing': sample(THROW_KEYS, f.t, o); return;
    case 'thrown': { const k = Math.min(1, f.t / THROW_HIT); blend(HIT, AIR, inOut(k), o); o[2] = -0.4 - 1.9 * inOut(k); return; }
    case 'hop': { const k = f.t / HOP_LEN; blend(CROUCH, HOP, out(Math.min(1, k * 3)), o); if (k > 0.75) blend(HOP, CROUCH, (k - 0.75) * 3, o); return; }
    case 'dash': copy(f.dir === f.face ? DASH_F : DASH_B, o); return;
    case 'stun': blend(f.hitLow ? HITLOW : HIT, IDLE, inOut(Math.max(0, f.t / f.dur - 0.35) / 0.65), o); return;
    case 'block': blend(BLOCKED, f.low ? LOWGUARD : GUARD, out(f.t / f.dur), o); return;
    case 'parried': blend(PARRIED, IDLE, inOut(Math.max(0, f.t / f.dur - 0.6) / 0.4), o); return;
    case 'air': copy(AIR, o); o[2] = -0.5 - Math.min(1.1, f.t / 22); return;
    case 'down': copy(DOWN, o); if (f.t < 8) { o[9] += (8 - f.t) * 3; o[11] += (8 - f.t) * 4; o[1] += Math.sin((f.t / 8) * Math.PI) * 9; } return;
    case 'getup': sample([[0, DOWN], [11, RISE, inOut], [24, IDLE, out]], f.t, o); return;
  }
  if (won) { copy(WIN, o); o[7] += Math.sin(time * 3) * 2; return; }
  copy(f.guard ? (f.low ? LOWGUARD : GUARD) : f.low ? CROUCH : f.walk ? WALK : IDLE, o);
  if (f.walk) { o[1] += Math.abs(Math.sin(f.x * 0.075)) * 4 - 2; o[2] += f.walk * f.face * 0.025; return; }
  const b = Math.sin(time * 2.6 + f.face), c = Math.sin(time * 1.3 + f.face);
  o[1] += b * 1.8; o[5] += b * 2.2; o[7] += c * 2; o[0] += c * 1.5; o[2] += b * 0.012;
}
export const restPose = () => IDLE.slice();

/* ---------- joints ---------- */

export const J = { hip: 0, mid: 1, chest: 2, neck: 3, head: 4, shF: 5, elF: 6, haF: 7, shB: 8, elB: 9, haB: 10, hpF: 11, knF: 12, ftF: 13, hpB: 14, knB: 15, ftB: 16 } as const;
export type Joints = Float32Array;
export const newJoints = () => new Float32Array(34);
const ARM = 35, FOREARM = 34, THIGH = 52, SHIN = 52;

/** Two bones from joint s towards (tx,ty). bend picks the side the middle joint goes. */
function ik(j: Joints, s: number, mid: number, end: number, tx: number, ty: number, a: number, b: number, bend: 1 | -1) {
  const sx = j[s * 2], sy = j[s * 2 + 1], dx = tx - sx, dy = ty - sy;
  const d = Math.max(Math.abs(a - b) + 0.5, Math.min(a + b - 0.3, Math.hypot(dx, dy))), th = Math.atan2(dy, dx);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  j[mid * 2] = sx + a * Math.cos(th + bend * al); j[mid * 2 + 1] = sy + a * Math.sin(th + bend * al);
  j[end * 2] = sx + d * Math.cos(th); j[end * 2 + 1] = sy + d * Math.sin(th);
}
const put = (j: Joints, i: number, x: number, y: number) => { j[i * 2] = x; j[i * 2 + 1] = y; };

/** Builds the skeleton in world space. Facing left mirrors x. */
export function solve(p: Pose, x: number, y: number, face: number, j: Joints) {
  const [hx, hy, lean, tilt] = p;
  put(j, J.hip, hx, hy + y);
  const at = (i: number, from: number, len: number, a: number) => put(j, i, j[from * 2] + Math.sin(a) * len, j[from * 2 + 1] + Math.cos(a) * len);
  at(J.mid, J.hip, 29, lean * 0.7); at(J.chest, J.mid, 28, lean * 1.16); at(J.neck, J.chest, 10, lean * 0.9); at(J.head, J.neck, 17, lean * 0.6 + tilt);
  put(j, J.shF, j[J.chest * 2] + Math.cos(lean) * 7, j[J.chest * 2 + 1] - Math.sin(lean) * 7);
  put(j, J.shB, j[J.chest * 2] - Math.cos(lean) * 9, j[J.chest * 2 + 1] + Math.sin(lean) * 9 - 1);
  ik(j, J.shF, J.elF, J.haF, p[4], p[5] + y, ARM, FOREARM, -1);
  ik(j, J.shB, J.elB, J.haB, p[6], p[7] + y, ARM, FOREARM, -1);
  put(j, J.hpF, j[0] + 5, j[1] - 1); put(j, J.hpB, j[0] - 6, j[1] + 1);
  // the knee bends forward; flat on the back that means it points at the sky
  ik(j, J.hpF, J.knF, J.ftF, p[8], p[9] + y, THIGH, SHIN, 1);
  ik(j, J.hpB, J.knB, J.ftB, p[10], p[11] + y, THIGH, SHIN, 1);
  // nothing goes through the floor
  for (let i = 0; i < 17; i++) { j[i * 2] = x + face * j[i * 2]; if (j[i * 2 + 1] < 3) j[i * 2 + 1] = 3; }
}

/* ---------- drawing ---------- */

export interface Skin { front: string; back: string; rim: string; sash: string; eyes: boolean }

/** A tapered limb: the hull of two circles. */
function taper(c: CanvasRenderingContext2D, ax: number, ay: number, ar: number, bx: number, by: number, br: number) {
  const d = Math.hypot(bx - ax, by - ay);
  if (d > Math.abs(ar - br)) {
    const th = Math.atan2(by - ay, bx - ax), al = Math.acos((ar - br) / d);
    c.moveTo(ax + Math.cos(th + al) * ar, ay + Math.sin(th + al) * ar);
    c.arc(ax, ay, ar, th + al, th - al + Math.PI * 2);
    c.arc(bx, by, br, th - al, th + al);
    c.closePath();
  } else { c.moveTo(ax + ar, ay); c.arc(ax, ay, ar, 0, Math.PI * 2); }
}
const seg = (c: CanvasRenderingContext2D, j: Joints, a: number, ar: number, b: number, br: number) => taper(c, j[a * 2], j[a * 2 + 1], ar, j[b * 2], j[b * 2 + 1], br);
/** A limb with muscle: swells a little after the first joint. */
function swell(c: CanvasRenderingContext2D, j: Joints, a: number, ar: number, b: number, br: number, at: number, mr: number) {
  const mx = j[a * 2] + (j[b * 2] - j[a * 2]) * at, my = j[a * 2 + 1] + (j[b * 2 + 1] - j[a * 2 + 1]) * at;
  taper(c, j[a * 2], j[a * 2 + 1], ar, mx, my, mr); taper(c, mx, my, mr, j[b * 2], j[b * 2 + 1], br);
}

function leg(c: CanvasRenderingContext2D, j: Joints, hp: number, kn: number, ft: number, face: number) {
  swell(c, j, hp, 11, kn, 6.6, 0.35, 11.4);
  swell(c, j, kn, 6.6, ft, 3.8, 0.3, 7.8);
  // the foot follows the shin: flat on the ground, pointed in a kick
  const fx = j[ft * 2], fy = j[ft * 2 + 1], sx = fx - j[kn * 2], sy = fy - j[kn * 2 + 1], l = Math.max(1e-4, Math.hypot(sx, sy));
  let tx = (-sy / l) * face, ty = (sx / l) * face;
  if (fy < 8) { tx = face; ty = 0; }
  taper(c, fx - tx * 2, fy, 4.6, fx + tx * 17, Math.max(3, fy + ty * 17 - 1), 2.8);
}
function arm(c: CanvasRenderingContext2D, j: Joints, sh: number, el: number, ha: number) {
  swell(c, j, sh, 8.6, el, 4.8, 0.3, 8.4);
  swell(c, j, el, 4.8, ha, 3.4, 0.28, 6.2);
  const hx = j[ha * 2], hy = j[ha * 2 + 1], dx = hx - j[el * 2], dy = hy - j[el * 2 + 1], l = Math.max(1e-4, Math.hypot(dx, dy));
  taper(c, hx, hy, 4.2, hx + (dx / l) * 6, hy + (dy / l) * 6, 6);
}
function torso(c: CanvasRenderingContext2D, j: Joints) {
  seg(c, j, J.hip, 12.5, J.mid, 9.5); seg(c, j, J.mid, 9.5, J.chest, 17);
  seg(c, j, J.shF, 8, J.shB, 8); seg(c, j, J.chest, 9, J.neck, 6);
  seg(c, j, J.hip, 12.5, J.hpF, 11); seg(c, j, J.hip, 12.5, J.hpB, 10);
}
function head(c: CanvasRenderingContext2D, j: Joints, face: number) {
  seg(c, j, J.neck, 6, J.head, 8);
  const x = j[J.head * 2], y = j[J.head * 2 + 1];
  c.moveTo(x + 14, y); c.arc(x, y, 14, 0, Math.PI * 2);
  taper(c, x + face * 3, y - 6, 9, x + face * 10, y - 8, 4); // jaw and chin
}

function fill(c: CanvasRenderingContext2D, colour: string, rim: string | null, draw: () => void) {
  if (rim) { c.save(); c.translate(-2.4, 2.4); c.fillStyle = rim; c.beginPath(); draw(); c.fill(); c.restore(); }
  c.fillStyle = colour; c.beginPath(); draw(); c.fill();
}

/** Back limbs, trunk, head, front limbs, each with a thin edge of sun. */
export function drawBody(c: CanvasRenderingContext2D, j: Joints, face: number, s: Skin) {
  fill(c, s.back, s.rim, () => leg(c, j, J.hpB, J.knB, J.ftB, face));
  fill(c, s.back, s.rim, () => arm(c, j, J.shB, J.elB, J.haB));
  fill(c, s.front, s.rim, () => { torso(c, j); head(c, j, face); });
  fill(c, s.front, s.rim, () => leg(c, j, J.hpF, J.knF, J.ftF, face));
  // wraps: bands at waist, brow, wrists and ankles
  c.strokeStyle = s.sash; c.lineCap = 'butt';
  const band = (a: number, b: number, at: number, r: number, w: number) => {
    const ax = j[a * 2], ay = j[a * 2 + 1], dx = j[b * 2] - ax, dy = j[b * 2 + 1] - ay, l = Math.max(1e-4, Math.hypot(dx, dy)), x = ax + dx * at, y = ay + dy * at;
    c.lineWidth = w; c.beginPath(); c.moveTo(x - (dy / l) * r, y + (dx / l) * r); c.lineTo(x + (dy / l) * r, y - (dx / l) * r); c.stroke();
  };
  band(J.hip, J.mid, 0.32, 12, 8);
  band(J.knF, J.ftF, 0.82, 5, 5);
  fill(c, s.front, s.rim, () => arm(c, j, J.shF, J.elF, J.haF));
  band(J.elF, J.haF, 0.7, 5.6, 4); band(J.elF, J.haF, 0.9, 4.8, 4); band(J.elB, J.haB, 0.8, 5, 5);
  const x = j[J.head * 2], y = j[J.head * 2 + 1], ang = Math.atan2(j[J.head * 2] - j[J.neck * 2], j[J.head * 2 + 1] - j[J.neck * 2 + 1]);
  c.save(); c.translate(x, y); c.rotate(-ang); c.fillStyle = s.sash; c.fillRect(-14, 3, 28, 4.5); c.restore();
}

/** One flat colour, for shadows and afterimages. */
export function silhouette(c: CanvasRenderingContext2D, j: Joints, face: number, colour: string) {
  c.fillStyle = colour;
  const each = [() => leg(c, j, J.hpB, J.knB, J.ftB, face), () => leg(c, j, J.hpF, J.knF, J.ftF, face), () => arm(c, j, J.shB, J.elB, J.haB), () => arm(c, j, J.shF, J.elF, J.haF), () => torso(c, j), () => head(c, j, face)];
  for (const d of each) { c.beginPath(); d(); c.fill(); }
}

/** Every move at six frames, to judge the bodies by. */
export const SHEET: [string, (f: Fighter, k: number) => void][] = [
  ['Idle', (f, k) => { f.t = k * 20; }],
  ['Guard', (f, k) => { f.guard = true; f.low = k > 2; }],
  ...(['jab', 'cross', 'launch', 'kick', 'heavy', 'throw'] as MoveId[]).map((m): [string, (f: Fighter, k: number) => void] => [m, (f, k) => {
    const v = MOVES[m]; f.state = 'attack'; f.move = m; f.t = [v.startup * 0.65, v.startup - 0.3, v.startup, v.startup + v.active, v.startup + v.active + v.rec * 0.4, v.startup + v.active + v.rec * 0.8][k];
  }]),
  ['Charge', (f, k) => { f.state = 'charge'; f.charge = k * 8; }],
  ['Throw done', (f, k) => { f.state = 'throwing'; f.t = [0, 12, 20, 28, 33, 42][k]; }],
  ['Thrown', (f, k) => { f.state = 'thrown'; f.t = k * 6; f.y = Math.sin(Math.min(1, k / 5.3) * Math.PI) * 105; }],
  ['Hit', (f, k) => { f.state = 'stun'; f.t = k * 4; f.dur = 22; f.hitLow = false; }],
  ['Hit low', (f, k) => { f.state = 'stun'; f.t = k * 4; f.dur = 22; f.hitLow = true; }],
  ['Parried', (f, k) => { f.state = 'parried'; f.t = k * 9; f.dur = 46; }],
  ['Juggled', (f, k) => { f.state = 'air'; f.t = k * 7; f.y = Math.sin((k / 6) * Math.PI) * 100; }],
  ['Down', (f, k) => { f.state = 'down'; f.t = k * 3; }],
  ['Get up', (f, k) => { f.state = 'getup'; f.t = k * 4.8; }],
  ['Hop', (f, k) => { f.state = 'hop'; f.t = 1 + k * 6; f.dur = HOP_LEN; f.y = Math.sin((Math.PI * f.t) / HOP_LEN) * 92; }],
  ['Dash', (f, k) => { f.state = 'dash'; f.dir = k < 3 ? f.face : -f.face; }],
];
