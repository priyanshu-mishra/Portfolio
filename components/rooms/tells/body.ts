/** The bodies: key poses, two-bone IK, a small ragdoll, and clothed, shaded figures. y is up. */
import type { MoveId, StyleId } from './data';
import { MOVES } from './data';
import { DASH, GETUP, ROLL, SIDESTEP, SLAM_AT, SLIP, THROW_LEN, tuned, type Fighter } from './logic';

/* A pose, facing right, from the point on the ground under the fighter:
   hipX hipY lean headTilt | lead hand | rear hand | lead foot | rear foot | shoulder turn, hip turn */
export type Pose = number[];
export const POSE = 14;
const p = (...v: number[]): Pose => { while (v.length < POSE) v.push(0); return v; };

const STANCE: Record<StyleId, Pose> = {
  boxer: p(-2, 93, 0.2, 0.02, 34, 148, 14, 140, 28, 0, -30, 0),
  kickboxer: p(-4, 97, 0.05, 0, 36, 156, 16, 146, 24, 0, -30, 2),
  judoka: p(-4, 89, 0.18, 0, 50, 128, 30, 112, 36, 0, -36, 0),
  wrestler: p(-6, 76, 0.52, -0.25, 56, 100, 40, 88, 36, 0, -40, 0),
};
const CROUCH = p(-8, 56, 0.5, -0.2, 36, 112, 16, 104, 38, 0, -40, 0);
const GUARD = p(-10, 86, 0.08, 0.18, 24, 164, 17, 152, 30, 0, -36, 0);
const LOWGUARD = p(-12, 52, 0.36, 0.06, 40, 80, 28, 104, 40, 0, -44, 0);

//             wind-up                                                      contact
const STRIKES: Record<string, [Pose, Pose]> = {
  jab: [p(-9, 88, 0.08, 0, 24, 148, 10, 138, 30, 0, -32, 0, -0.1), p(14, 85, 0.3, -0.06, 98, 152, 12, 142, 46, 0, -30, 0, -0.25, 0)],
  cross: [p(-10, 87, 0, 0, 36, 146, -16, 138, 38, 0, -32, 0, -0.4, -0.3), p(20, 82, 0.42, -0.1, 14, 140, 106, 150, 46, 0, -26, 6, 1, 0.9)],
  hook: [p(-4, 82, 0.1, 0, 4, 138, 12, 142, 34, 0, -34, 0, -0.9, -0.6), p(10, 84, 0.18, 0, 68, 154, 10, 146, 38, 0, -32, 0, 0.8, 0.7)],
  uppercut: [p(2, 64, 0.55, -0.15, 34, 112, -8, 78, 42, 0, -34, 0, -0.3, -0.3), p(20, 94, 0.02, -0.2, 16, 138, 54, 182, 44, 0, -22, 8, 0.9, 0.8)],
  overhand: [p(-14, 84, -0.1, 0.1, 34, 142, -40, 172, 34, 0, -40, 0, -0.8, -0.5), p(30, 74, 0.68, -0.3, 6, 118, 96, 142, 62, 0, -26, 10, 1, 1)],
  bodyJab: [p(-6, 70, 0.3, -0.05, 26, 118, 12, 128, 34, 0, -36, 0), p(14, 58, 0.62, -0.35, 92, 112, 12, 122, 52, 0, -34, 0, -0.2)],
  bodyHook: [p(-6, 66, 0.3, 0, 36, 132, -16, 90, 36, 0, -36, 0, -0.7, -0.5), p(18, 66, 0.44, -0.15, 16, 138, 66, 108, 46, 0, -30, 4, 0.9, 0.7)],
  backfist: [p(0, 84, -0.1, 0.1, -20, 138, 14, 146, 24, 0, -30, 0, 1.6, 1.4), p(18, 86, 0.18, 0, 100, 160, -8, 136, 44, 0, -24, 0, -0.6, -0.4)],
  elbow: [p(-4, 85, 0.12, 0, 30, 146, -6, 162, 32, 0, -32, 0, -0.5, -0.4), p(20, 82, 0.34, -0.05, 14, 140, 44, 158, 46, 0, -26, 6, 1, 0.8)],
  upElbow: [p(2, 66, 0.45, -0.1, 34, 122, 4, 94, 38, 0, -34, 0, -0.3), p(18, 94, 0.04, -0.2, 12, 132, 30, 186, 42, 0, -24, 8, 0.8, 0.7)],
  lowKick: [p(-6, 84, -0.02, 0, 36, 148, 6, 142, 26, 0, -26, 22, -0.4, -0.3), p(10, 76, -0.18, 0.14, 30, 144, -34, 118, 22, 0, 96, 30, 0.6, 1.2)],
  calfKick: [p(-4, 84, 0, 0, 34, 150, 10, 142, 26, 0, -22, 16, -0.2), p(8, 78, -0.12, 0.1, 30, 148, -26, 122, 20, 0, 100, 18, 0.5, 1)],
  bodyKick: [p(-6, 88, -0.04, 0.02, 36, 150, 2, 144, 22, 0, -6, 46, -0.4, -0.2), p(12, 86, -0.42, 0.3, 40, 138, -46, 110, 18, 0, 108, 112, 0.7, 1.3)],
  highKick: [p(-2, 90, -0.1, 0.05, 34, 150, 4, 144, 20, 0, 4, 66, -0.3, -0.2), p(12, 88, -0.72, 0.5, 34, 132, -56, 106, 14, 0, 98, 168, 0.8, 1.4)],
  teep: [p(-10, 88, -0.05, 0.05, 36, 148, 6, 140, 30, 66, -30, 0), p(2, 88, -0.36, 0.28, 40, 142, -30, 122, 116, 108, -26, 0, -0.2, -0.2)],
  spinKick: [p(-2, 80, 0.45, -0.2, 0, 136, 24, 140, 18, 0, -20, 14, 1.7, 1.6), p(14, 76, 0.95, -0.6, 46, 104, 26, 118, 20, 0, -108, 104, 1.8, 1.6)],
  sweep: [p(-4, 60, 0.4, -0.15, 44, 104, -20, 112, 32, 0, -30, 0, -0.4), p(0, 34, 0.1, 0.05, 30, 90, -44, 30, 16, 0, 106, 10, 0.7, 1.2)],
  axeKick: [p(-4, 90, -0.3, 0.2, 34, 148, -20, 140, 14, 0, 64, 176, -0.2, 0.4), p(12, 86, -0.1, 0.1, 34, 138, -30, 116, 18, 0, 96, 104, 0.6, 1)],
  knee: [p(-6, 90, 0, 0, 46, 154, 26, 150, 30, 0, -28, 8), p(20, 94, -0.3, 0.2, 40, 142, 30, 136, 18, 0, 54, 88, 0.6, 1)],
  flyingKnee: [p(-4, 66, 0.3, -0.1, 30, 112, -10, 96, 36, 0, -32, 0), p(22, 138, -0.22, 0.15, 58, 184, -24, 150, 18, 56, 56, 118, 0.6, 0.9)],
  clinch: [p(-4, 85, 0.16, 0, 50, 140, 30, 130, 32, 0, -34, 0), p(18, 84, 0.3, -0.1, 76, 168, 66, 160, 44, 0, -28, 0, 0.3)],
  hipThrow: [p(-4, 84, 0.2, 0, 52, 134, 30, 112, 34, 0, -36, 0), p(20, 78, 0.4, -0.1, 80, 142, 68, 108, 46, 0, -28, 0, 0.5, 0.3)],
  trip: [p(-6, 86, 0.1, 0, 50, 140, 30, 120, 30, 0, -34, 0), p(16, 84, 0.34, -0.1, 76, 152, 60, 116, 48, 0, -24, 6, 0.3)],
  takedown: [p(-4, 60, 0.7, -0.4, 40, 92, 20, 80, 36, 0, -40, 0), p(36, 42, 1.22, -0.9, 104, 56, 88, 40, 54, 0, -46, 4)],
};
const HIT_HEAD = p(-18, 86, -0.3, -0.55, 6, 122, -30, 114, 26, 0, -48, 0, -0.5, -0.2);
const HIT_BODY = p(-20, 78, 0.55, 0.25, 34, 100, 6, 92, 24, 0, -46, 0, 0.2);
const HIT_LEG = p(-12, 72, 0.3, 0.2, 40, 108, -20, 100, 8, 12, -38, 0);
const BLOCKED = p(-20, 82, -0.08, 0.24, 18, 164, 12, 150, 24, 0, -46, 0);
const PARRIED = p(-22, 86, -0.4, -0.25, 30, 190, -54, 150, 38, 12, -34, 0, -0.6);
const STAGGER_A = p(-22, 80, -0.34, -0.3, 14, 96, -40, 118, 6, 0, -54, 0, -0.4);
const STAGGER_B = p(-10, 76, 0.3, 0.3, 44, 90, -10, 94, 34, 8, -40, 0, 0.3);
const SLIPPED = p(-20, 82, -0.5, 0.22, 20, 148, 4, 138, 28, 0, -40, 0, 0.6, 0.2);
const WEAVE = p(6, 66, 0.72, -0.4, 40, 122, 20, 116, 34, 0, -36, 0, -0.6);
const STEPPED = p(4, 76, 0.34, 0.05, 30, 140, 10, 132, 14, 6, -14, 0, 1.3, 1.2);
const DASH_F = p(16, 76, 0.46, -0.2, 34, 134, -10, 126, 58, 0, -40, 9);
const DASH_B = p(-18, 82, -0.14, 0.1, 24, 150, 6, 138, 16, 11, -48, 0);
const WIN = p(0, 95, -0.04, -0.16, 16, 96, 24, 218, 20, 0, -24, 0, 0.3);
const WALK = p(0, 90, 0.18, 0, 34, 146, 16, 138, 20, 0, -24, 0);
const FLAT = p(-6, 13, -1.52, 0.12, -30, 10, -80, 8, 46, 2, 70, 5);
const RISE = p(-6, 44, 0.62, -0.2, 40, 52, -22, 8, 32, 0, -34, 0);
const TUCK = p(0, 58, 0.9, 0.4, 24, 70, 8, 60, 22, 28, -8, 24);
const CL_HOLD = p(8, 84, 0.2, -0.05, 62, 164, 52, 156, 34, 0, -34, 0);
const CL_HELD = p(8, 80, 0.46, 0.1, 50, 110, 30, 120, 30, 0, -36, 0);
const CL_KNEE = p(12, 90, -0.16, 0.1, 58, 150, 50, 140, 20, 0, 58, 86, 0.6, 1);
const CL_KNEE_W = p(-2, 86, 0.1, 0, 62, 160, 52, 152, 26, 0, -34, 10, -0.3);
const CL_ELBOW = p(14, 84, 0.3, 0, 58, 160, 46, 170, 40, 0, -28, 0, 1);
const TOP = p(-6, 40, 0.5, -0.3, 40, 74, 18, 66, 36, 2, -44, 6);
const TOP_W = p(-12, 46, 0.2, -0.2, 36, 80, -8, 124, 36, 2, -44, 6, -0.6);
const TOP_HIT = p(6, 36, 0.8, -0.5, 36, 70, 54, 34, 36, 2, -44, 6, 0.9);
const UNDER = p(-2, 14, -1.42, 0.5, -16, 54, -34, 46, 46, 30, 58, 4);
const UPKICK = p(-6, 20, -1.45, 0.55, -18, 40, -40, 20, 44, 26, 62, 92);

const inOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const out = (k: number) => 1 - (1 - k) ** 3;
const snap = (k: number) => k * k * k; // hangs back, then fires
const clamp = (k: number) => Math.max(0, Math.min(1, k));
const copy = (a: Pose, o: Pose) => { for (let j = 0; j < POSE; j++) o[j] = a[j]; };
const blend = (a: Pose, b: Pose, k: number, o: Pose) => { for (let j = 0; j < POSE; j++) o[j] = a[j] + (b[j] - a[j]) * k; };

/** stance → wind-up → contact → a little past → back. */
function strike(id: MoveId, stance: Pose, t: number, su: number, ac: number, rc: number, o: Pose) {
  const [wind, hit] = STRIKES[id];
  const spin = id === 'spinKick' || id === 'backfist';
  if (t < su * 0.62) blend(stance, wind, out(clamp(t / (su * 0.62))), o);
  else if (t < su) blend(wind, hit, (spin ? inOut : snap)(clamp((t - su * 0.62) / (su * 0.38))), o);
  else if (t < su + ac + 2) { const k = clamp((t - su) / (ac + 2)); for (let j = 0; j < POSE; j++) o[j] = hit[j] + (hit[j] - wind[j]) * 0.07 * Math.sin(k * Math.PI); }
  else blend(hit, stance, inOut(clamp((t - su - ac - 2 - rc * 0.2) / Math.max(1, rc * 0.8 - 2))), o);
}
const lead: Pose = p();

/** The pose the rules ask for this frame. `time` drives breathing only. */
export function poseOf(f: Fighter, time: number, o: Pose, won: boolean) {
  const stance = STANCE[f.style];
  switch (f.state) {
    case 'attack': {
      const m = MOVES[f.move!], t = tuned(f, m);
      strike(f.move!, stance, f.t, t.startup, m.active, m.rec, o);
      // hips go first, shoulders and hands follow
      strike(f.move!, stance, f.t + 2.5, t.startup, m.active, m.rec, lead);
      o[0] = lead[0]; o[2] = lead[2]; o[13] = lead[13];
      return;
    }
    case 'throwing': {
      const id = f.move!, grab = STRIKES[id][1];
      const mid = id === 'hipThrow' ? p(2, 66, 0.9, -0.2, 46, 120, 30, 90, 30, 0, -34, 0, 1.4, 1.3) : id === 'trip' ? p(12, 82, 0.5, 0, 70, 130, 40, 96, 20, 0, 66, 26, 0.8, 0.6) : p(30, 40, 1.3, -0.9, 90, 40, 70, 30, 52, 0, -46, 6);
      if (f.t < SLAM_AT - 8) blend(grab, mid, inOut(clamp(f.t / 18)), o);
      else blend(mid, id === 'takedown' ? TOP : p(18, 58, 0.82, -0.3, 76, 56, 62, 40, 50, 0, -36, 0, 0.6), inOut(clamp((f.t - SLAM_AT + 8) / 10)), o);
      if (f.t > SLAM_AT + 6 && id !== 'takedown') blend(o, stance, inOut(clamp((f.t - SLAM_AT - 6) / (THROW_LEN - SLAM_AT - 6))), o);
      return;
    }
    case 'thrown': blend(HIT_BODY, f.move === 'hipThrow' ? TUCK : HIT_HEAD, inOut(clamp(f.t / 14)), o); if (f.move === 'takedown') blend(o, UNDER, inOut(clamp((f.t - 12) / 18)), o); return;
    case 'slip': { const k = f.t / SLIP; if (f.t < 6) blend(stance, SLIPPED, out(f.t / 6), o); else if (k < 0.66) blend(SLIPPED, WEAVE, inOut((f.t - 6) / (SLIP * 0.66 - 6)), o); else blend(WEAVE, stance, inOut((k - 0.66) * 3), o); return; }
    case 'sidestep': { const k = f.t / SIDESTEP; blend(stance, STEPPED, Math.sin(Math.PI * clamp(k)) ** 0.6, o); return; }
    case 'dash': { const k = f.t / DASH; blend(stance, f.dir === f.face ? DASH_F : DASH_B, Math.sin(Math.PI * clamp(k * 0.85 + 0.15)), o); return; }
    case 'stun': { const hit = f.hitLow ? (f.hitPower > 0.55 ? HIT_BODY : HIT_LEG) : HIT_HEAD; blend(stance, hit, f.t < 3 ? f.t / 3 : 1 - inOut(clamp((f.t / f.dur - 0.35) / 0.65)), o); o[3] *= 1 + f.hitPower * 0.5; o[0] -= f.hitPower * 6 * clamp(1 - f.t / f.dur); return; }
    case 'block': blend(BLOCKED, f.low ? LOWGUARD : GUARD, out(clamp(f.t / f.dur)), o); return;
    case 'parried': blend(PARRIED, stance, inOut(clamp((f.t / f.dur - 0.55) / 0.45)), o); return;
    case 'stagger': { blend(STAGGER_A, STAGGER_B, 0.5 - 0.5 * Math.cos(f.t / 7), o); blend(o, stance, inOut(clamp((f.t / f.dur - 0.75) * 4)), o); return; }
    case 'down': copy(FLAT, o); return;
    case 'getup': { const k = f.t / GETUP; if (k < 0.5) blend(FLAT, RISE, inOut(k * 2), o); else blend(RISE, stance, out(clamp((k - 0.5) * 2)), o); return; }
    case 'roll': { const k = f.t / ROLL; if (k < 0.7) blend(TUCK, FLAT, 0.15, o); else blend(TUCK, stance, out((k - 0.7) / 0.3), o); return; }
    case 'clinch':
      if (!f.move) { copy(CL_HOLD, o); o[0] += Math.sin(time * 5) * 2; return; }
      { const m = MOVES[f.move], k = f.t - f.dur, hit = f.move === 'clinchKnee' ? CL_KNEE : CL_ELBOW; if (k < m.startup) { blend(CL_HOLD, CL_KNEE_W, out(clamp(k / (m.startup * 0.7))), o); if (k > m.startup * 0.6) blend(CL_KNEE_W, hit, snap(clamp((k - m.startup * 0.6) / (m.startup * 0.4))), o); } else blend(hit, CL_HOLD, inOut(clamp((k - m.startup - 3) / m.rec)), o); return; }
    case 'held': copy(CL_HELD, o); o[0] += Math.sin(time * 5 + 1) * 2; if (f.guard) { o[4] = 34; o[5] = 120; } return;
    case 'top': {
      copy(TOP, o);
      if (f.move) { const m = MOVES[f.move], k = f.t - f.dur; if (k < m.startup) blend(TOP, TOP_W, out(clamp(k / m.startup)), o); else blend(TOP_HIT, TOP, inOut(clamp((k - m.startup - 2) / m.rec)), o); }
      return;
    }
    case 'under': {
      copy(UNDER, o); o[0] += Math.sin(time * 4) * 1.5;
      if (f.move) { const m = MOVES[f.move], k = f.t - f.dur; blend(UNDER, UPKICK, k < m.startup ? snap(clamp(k / m.startup)) : 1 - inOut(clamp((k - m.startup - 3) / m.rec)), o); }
      if (f.guard) { o[4] = 4; o[5] = 52; o[6] = -12; o[7] = 50; }
      return;
    }
  }
  if (won) { copy(WIN, o); o[7] += Math.sin(time * 3) * 2; return; }
  copy(f.guard ? (f.low ? LOWGUARD : GUARD) : f.low ? CROUCH : f.walk ? WALK : stance, o);
  if (f.walk) { o[1] += Math.abs(Math.sin(f.x * 0.075)) * 4 - 3; o[2] += f.walk * f.face * 0.022; return; }
  // breathing: heavier when the tank is low
  const tired = 1 - f.stam / 100, rate = 2.4 + tired * 3.2;
  const b = Math.sin(time * rate + f.face), c = Math.sin(time * 1.3 + f.face);
  o[1] += b * (1.6 + tired * 2); o[5] += b * 2.2 - tired * 14; o[7] += c * 2 - tired * 12; o[0] += c * 1.6; o[2] += b * 0.012 + tired * 0.12;
}
export const restPose = (s: StyleId = 'boxer') => STANCE[s].slice();

/* ---------- joints ---------- */

export const J = { hip: 0, mid: 1, chest: 2, neck: 3, head: 4, shF: 5, elF: 6, haF: 7, shB: 8, elB: 9, haB: 10, hpF: 11, knF: 12, ftF: 13, hpB: 14, knB: 15, ftB: 16 } as const;
export type Joints = Float32Array;
export const newJoints = () => new Float32Array(34);
const ARM = 34, FOREARM = 33, THIGH = 51, SHIN = 52;

/** Two bones from joint s towards (tx,ty). bend picks the side the middle joint goes. */
function ik(j: Joints, s: number, mid: number, end: number, tx: number, ty: number, a: number, b: number, bend: 1 | -1) {
  const sx = j[s * 2], sy = j[s * 2 + 1], dx = tx - sx, dy = ty - sy;
  const d = Math.max(Math.abs(a - b) + 0.5, Math.min(a + b - 0.3, Math.hypot(dx, dy))), th = Math.atan2(dy, dx);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  j[mid * 2] = sx + a * Math.cos(th + bend * al); j[mid * 2 + 1] = sy + a * Math.sin(th + bend * al);
  j[end * 2] = sx + d * Math.cos(th); j[end * 2 + 1] = sy + d * Math.sin(th);
}
const put = (j: Joints, i: number, x: number, y: number) => { j[i * 2] = x; j[i * 2 + 1] = y; };

/** Builds the skeleton in world space. Facing left mirrors x. `whip` throws the head back after a hit. */
export function solve(ps: Pose, x: number, y: number, face: number, j: Joints, scale = 1, whip = 0) {
  const hx = ps[0], hy = ps[1], lean = ps[2], tilt = ps[3], tw = ps[12], hw = ps[13];
  put(j, J.hip, hx, hy + y);
  const at = (i: number, from: number, len: number, a: number) => put(j, i, j[from * 2] + Math.sin(a) * len, j[from * 2 + 1] + Math.cos(a) * len);
  at(J.mid, J.hip, 28, lean * 0.7); at(J.chest, J.mid, 29, lean * 1.14 - whip * 0.12); at(J.neck, J.chest, 10, lean * 0.9 - whip * 0.4); at(J.head, J.neck, 16, lean * 0.6 + tilt - whip * 0.8);
  // turning the shoulders brings the rear one forward and draws the lead one back
  const c = Math.cos(lean), s = Math.sin(lean), cx = j[J.chest * 2], cy = j[J.chest * 2 + 1];
  const front = 8 - tw * 10, back = -11 + tw * 17;
  put(j, J.shF, cx + c * front, cy - s * front - 1);
  put(j, J.shB, cx + c * back, cy - s * back - 1);
  ik(j, J.shF, J.elF, J.haF, ps[4], ps[5] + y, ARM, FOREARM, -1);
  ik(j, J.shB, J.elB, J.haB, ps[6], ps[7] + y, ARM, FOREARM, -1);
  put(j, J.hpF, j[0] + 6 - hw * 6, j[1] - 1); put(j, J.hpB, j[0] - 7 + hw * 10, j[1]);
  ik(j, J.hpF, J.knF, J.ftF, ps[8], ps[9] + y, THIGH, SHIN, 1);
  ik(j, J.hpB, J.knB, J.ftB, ps[10], ps[11] + y, THIGH, SHIN, 1);
  for (let i = 0; i < 17; i++) { j[i * 2] = x + face * j[i * 2] * scale; j[i * 2 + 1] = Math.max(3, j[i * 2 + 1] * scale); }
}

/** Turns a whole body about its hips (for being thrown or rolling). */
export function spin(j: Joints, angle: number) {
  const x = j[0], y = j[1], c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 1; i < 17; i++) { const dx = j[i * 2] - x, dy = j[i * 2 + 1] - y; j[i * 2] = x + dx * c - dy * s; j[i * 2 + 1] = Math.max(3, y + dx * s + dy * c); }
}

/* ---------- ragdoll ---------- */

const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [2, 4], [1, 3], [0, 2], [2, 5], [2, 8], [5, 8], [1, 5], [1, 8],
  [5, 6], [6, 7], [8, 9], [9, 10], [0, 11], [0, 14], [11, 14], [1, 11], [1, 14], [11, 12], [12, 13], [14, 15], [15, 16],
];
export class Ragdoll {
  j = newJoints();
  private q = newJoints();
  private len = new Float32Array(BONES.length);
  start(from: Joints, prev: Joints, pushX: number, pushY: number) {
    this.j.set(from);
    for (let i = 0; i < 17; i++) {
      const high = Math.min(1.4, from[i * 2 + 1] / 130); // the top of the body is thrown hardest
      this.q[i * 2] = from[i * 2] - Math.max(-9, Math.min(9, (from[i * 2] - prev[i * 2]) * 0.4)) - pushX * high;
      this.q[i * 2 + 1] = from[i * 2 + 1] - pushY * high;
    }
    BONES.forEach(([a, b], n) => { this.len[n] = Math.hypot(from[a * 2] - from[b * 2], from[a * 2 + 1] - from[b * 2 + 1]); });
  }
  step() {
    const { j, q, len } = this;
    for (let i = 0; i < 34; i += 2) {
      const vx = (j[i] - q[i]) * 0.975, vy = (j[i + 1] - q[i + 1]) * 0.975;
      q[i] = j[i]; q[i + 1] = j[i + 1];
      j[i] += vx; j[i + 1] += vy - 0.75;
    }
    for (let it = 0; it < 4; it++) {
      for (let n = 0; n < BONES.length; n++) {
        const a = BONES[n][0] * 2, b = BONES[n][1] * 2, dx = j[b] - j[a], dy = j[b + 1] - j[a + 1], d = Math.max(1e-4, Math.hypot(dx, dy)), k = (d - len[n]) / d / 2;
        j[a] += dx * k; j[a + 1] += dy * k; j[b] -= dx * k; j[b + 1] -= dy * k;
      }
      for (let i = 0; i < 34; i += 2) {
        const floor = i === J.head * 2 ? 13 : 7;
        if (j[i + 1] < floor) { j[i + 1] = floor; j[i] += (q[i] - j[i]) * 0.55; }
      }
    }
  }
}

/* ---------- drawing ---------- */

interface Kit { skin: [string, string]; hair: string; glove: [string, string] | null; top: [string, string] | null; bottom: [string, string]; legLen: number; sleeve: number; trim: string; wraps: string | null; boots: [string, string] | null; headgear: string | null; belt: string | null }
/** side 0 wears cream trim, side 1 wears red, whatever the discipline. */
export function kit(style: StyleId, side: number): Kit {
  const trim = side ? '#C42A1A' : '#FFF1DC', cloth: [string, string] = side ? ['#A52214', '#64100A'] : ['#F4E3C6', '#B9996F'], dark: [string, string] = ['#2B1C22', '#170D12'];
  const base = { trim, wraps: null, boots: null, headgear: null, belt: null, top: null, glove: null, sleeve: 0 } as const;
  if (style === 'boxer') return { ...base, skin: ['#8A4B2E', '#522716'], hair: '#160C09', glove: cloth, bottom: cloth, legLen: 0.72, trim: side ? '#FFF1DC' : '#C42A1A', boots: dark };
  if (style === 'kickboxer') return { ...base, skin: ['#D9986A', '#995631'], hair: '#3A170C', glove: side ? cloth : dark, bottom: cloth, legLen: 0.62, trim: side ? '#FFF1DC' : '#2B1C22', wraps: trim };
  if (style === 'judoka') return { ...base, skin: ['#B9744A', '#74401F'], hair: '#0E0A0C', top: cloth, bottom: cloth, legLen: 1.7, sleeve: 1.6, belt: side ? '#F4E3C6' : '#2B1C22', trim: cloth[1] };
  return { ...base, skin: ['#E6B084', '#A96D45'], hair: '#5A2C12', top: cloth, bottom: cloth, legLen: 0.7, headgear: dark[0], boots: dark, wraps: dark[0], trim: side ? '#FFF1DC' : '#C42A1A' };
}

type C = CanvasRenderingContext2D;
/** A tapered limb: the hull of two circles. */
function taper(c: C, ax: number, ay: number, ar: number, bx: number, by: number, br: number) {
  const d = Math.hypot(bx - ax, by - ay);
  if (d > Math.abs(ar - br) + 1e-3) {
    const th = Math.atan2(by - ay, bx - ax), al = Math.acos((ar - br) / d);
    c.moveTo(ax + Math.cos(th + al) * ar, ay + Math.sin(th + al) * ar);
    c.arc(ax, ay, ar, th + al, th - al + Math.PI * 2);
    c.arc(bx, by, br, th - al, th + al);
    c.closePath();
  } else { c.moveTo(ax + ar, ay); c.arc(ax, ay, ar, 0, Math.PI * 2); }
}
/** A stretch of a bone, from fraction u to v, swelling at its middle like muscle. */
function seg(c: C, j: Joints, a: number, b: number, ar: number, mr: number, br: number, u = 0, v = 1, at = 0.35) {
  const x = j[a * 2], y = j[a * 2 + 1], dx = j[b * 2] - x, dy = j[b * 2 + 1] - y;
  const r = (t: number) => (t < at ? ar + (mr - ar) * (t / at) : mr + (br - mr) * ((t - at) / (1 - at)));
  const m = Math.max(u, Math.min(v, at));
  if (m > u) taper(c, x + dx * u, y + dy * u, r(u), x + dx * m, y + dy * m, r(m));
  if (v > m) taper(c, x + dx * m, y + dy * m, r(m), x + dx * v, y + dy * v, r(v));
}

/** Rim of low sun, the shadowed colour, then the lit colour clipped inside it. */
function solid(c: C, colours: [string, string], rim: string, draw: () => void) {
  c.save(); c.translate(-2, 2); c.fillStyle = rim; c.beginPath(); draw(); c.fill(); c.restore();
  c.beginPath(); draw(); c.fillStyle = colours[1]; c.fill();
  c.save(); c.clip(); c.translate(-4.5, 3.5); c.fillStyle = colours[0]; c.beginPath(); draw(); c.fill(); c.restore();
}
function band(c: C, j: Joints, a: number, b: number, at: number, r: number, w: number, colour: string) {
  const ax = j[a * 2], ay = j[a * 2 + 1], dx = j[b * 2] - ax, dy = j[b * 2 + 1] - ay, l = Math.max(1e-4, Math.hypot(dx, dy)), x = ax + dx * at, y = ay + dy * at;
  c.strokeStyle = colour; c.lineWidth = w; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(x - (dy / l) * r, y + (dx / l) * r); c.lineTo(x + (dy / l) * r, y - (dx / l) * r); c.stroke();
}

function foot(c: C, j: Joints, kn: number, ft: number, face: number) {
  const fx = j[ft * 2], fy = j[ft * 2 + 1], sx = fx - j[kn * 2], sy = fy - j[kn * 2 + 1], l = Math.max(1e-4, Math.hypot(sx, sy));
  let tx = (-sy / l) * face, ty = (sx / l) * face;
  if (fy < 9) { tx = face; ty = 0; }
  taper(c, fx - tx * 3, fy, 5.4, fx + tx * 17, Math.max(3, fy + ty * 17 - 1), 3.2);
}
function leg(c: C, j: Joints, hp: number, kn: number, ft: number, face: number, k: Kit, rim: string) {
  solid(c, k.skin, rim, () => { seg(c, j, hp, kn, 12, 12.6, 7.4); seg(c, j, kn, ft, 7.2, 8.6, 4.2, 0, 1, 0.3); });
  solid(c, k.boots ?? k.skin, rim, () => { foot(c, j, kn, ft, face); if (k.boots) seg(c, j, kn, ft, 7.2, 8.8, 5.4, 0.62, 1, 0.3); });
  // cloth over the leg: legLen counts thigh then shin
  solid(c, k.bottom, rim, () => { seg(c, j, hp, kn, 13, 12.6, 9, 0, Math.min(1, k.legLen)); if (k.legLen > 1) seg(c, j, kn, ft, 9.6, 9.8, 7, 0, k.legLen - 1, 0.3); });
  if (k.legLen <= 1) band(c, j, hp, kn, k.legLen - 0.05, 10.6, 3.5, k.trim);
  if (k.wraps) { band(c, j, kn, ft, 0.82, 6, 8, k.wraps); if (k.headgear) band(c, j, kn, ft, 0.04, 9, 10, k.wraps); }
}
function arm(c: C, j: Joints, sh: number, el: number, ha: number, k: Kit, rim: string) {
  solid(c, k.skin, rim, () => { seg(c, j, sh, el, 9.4, 9, 5.4, 0, 1, 0.3); seg(c, j, el, ha, 5.6, 6.8, 3.8, 0, 1, 0.26); });
  if (k.sleeve) solid(c, k.top!, rim, () => { seg(c, j, sh, el, 11, 10.4, 8, 0, 1, 0.3); if (k.sleeve > 1) seg(c, j, el, ha, 8.2, 8, 6.4, 0, k.sleeve - 1); });
  const hx = j[ha * 2], hy = j[ha * 2 + 1], dx = hx - j[el * 2], dy = hy - j[el * 2 + 1], l = Math.max(1e-4, Math.hypot(dx, dy)), ux = dx / l, uy = dy / l;
  if (k.glove) {
    solid(c, k.glove, rim, () => { taper(c, hx - ux * 2, hy - uy * 2, 8, hx + ux * 8, hy + uy * 8, 9.6); });
    band(c, j, el, ha, 0.88, 6.4, 5, k.trim);
  } else solid(c, k.skin, rim, () => { taper(c, hx, hy, 4.6, hx + ux * 7, hy + uy * 7, 5.4); });
}
function torso(c: C, j: Joints, fat: number) {
  seg(c, j, J.hip, J.mid, 13, 11.2, 11 * fat);
  seg(c, j, J.mid, J.chest, 11 * fat, 17.5 * fat, 14 * fat, 0, 1, 0.75);
  taper(c, j[J.shF * 2], j[J.shF * 2 + 1], 9, j[J.chest * 2], j[J.chest * 2 + 1] - 6, 14 * fat);
  taper(c, j[J.shB * 2], j[J.shB * 2 + 1], 9, j[J.chest * 2], j[J.chest * 2 + 1] - 6, 14 * fat);
  seg(c, j, J.chest, J.neck, 10, 8.5, 6.2);
}
function hips(c: C, j: Joints) {
  taper(c, j[J.hip * 2], j[J.hip * 2 + 1], 12.6, j[J.hpF * 2], j[J.hpF * 2 + 1], 11.4);
  taper(c, j[J.hip * 2], j[J.hip * 2 + 1], 12.6, j[J.hpB * 2], j[J.hpB * 2 + 1], 11);
  seg(c, j, J.hip, J.mid, 13.4, 12.4, 11.8, 0, 0.5);
}
function head(c: C, j: Joints, face: number, k: Kit, rim: string, strain: number) {
  const x = j[J.head * 2], y = j[J.head * 2 + 1];
  const tilt = Math.atan2(x - j[J.neck * 2], y - j[J.neck * 2 + 1]);
  solid(c, k.skin, rim, () => seg(c, j, J.neck, J.head, 7, 6.4, 7.4));
  c.save(); c.translate(x, y); c.rotate(-tilt); c.scale(face, 1);
  solid(c, k.skin, rim, () => { c.moveTo(12.5, 1); c.arc(0, 1, 12.5, 0, Math.PI * 2); taper(c, 2, -5, 8.6, 8.5, -9, 4.4); taper(c, 11, 0, 2.6, 14.4, -3, 2); });
  c.fillStyle = k.hair; c.beginPath(); c.arc(-1, 2.5, 13, -0.05 * Math.PI, 1.18 * Math.PI); c.quadraticCurveTo(-2, 7, 6, 8); c.quadraticCurveTo(11, 8, 12, 3); c.fill();
  c.strokeStyle = k.hair; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(5.5, 2.6 - strain); c.lineTo(11.5, 1.6 + strain); c.moveTo(8, -7.5); c.lineTo(12, -7.5 - strain); c.stroke();
  c.fillStyle = k.hair; c.beginPath(); c.arc(8.6, -0.6, 1.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = k.skin[1]; c.beginPath(); c.ellipse(-3, -1.5, 2.8, 4, 0, 0, Math.PI * 2); c.fill();
  if (k.headgear) { c.strokeStyle = k.headgear; c.lineWidth = 3.2; c.beginPath(); c.arc(-3, -1.5, 5.4, 0, Math.PI * 2); c.moveTo(-3, 4); c.quadraticCurveTo(2, 15, 11, 8); c.moveTo(-1, -6); c.quadraticCurveTo(4, -14, 10, -11); c.stroke(); }
  c.restore();
}

/** Far limbs, hips, trunk, head, near leg, near arm. */
export function drawBody(c: C, j: Joints, face: number, style: StyleId, k: Kit, rim: string, strain = 0) {
  const fat = style === 'wrestler' ? 1.1 : style === 'kickboxer' ? 0.94 : 1;
  const far: Kit = { ...k, skin: [k.skin[1], k.skin[1]], bottom: [k.bottom[1], k.bottom[1]], top: k.top && [k.top[1], k.top[1]] };
  leg(c, j, J.hpB, J.knB, J.ftB, face, far, rim);
  arm(c, j, J.shB, J.elB, J.haB, far, rim);
  solid(c, k.skin, rim, () => torso(c, j, fat));
  if (style === 'judoka') {
    solid(c, k.top!, rim, () => { torso(c, j, 1.1); });
    // the crossed collar
    c.strokeStyle = k.trim; c.lineWidth = 4; c.lineCap = 'round';
    const nx = j[J.neck * 2], ny = j[J.neck * 2 + 1], mx = j[J.mid * 2] + face * 6, my = j[J.mid * 2 + 1];
    c.beginPath(); c.moveTo(nx - face * 5, ny); c.quadraticCurveTo(nx + face * 8, (ny + my) / 2, mx, my); c.moveTo(nx + face * 6, ny - 2); c.lineTo((nx + mx) / 2 + face * 5, (ny + my) / 2); c.stroke();
  } else if (style === 'wrestler') {
    solid(c, k.top!, rim, () => { seg(c, j, J.hip, J.mid, 13.4, 11.6, 11.8 * fat); seg(c, j, J.mid, J.chest, 11.8 * fat, 16 * fat, 9, 0, 1, 0.55); });
    band(c, j, J.mid, J.chest, 0.1, 13, 5, k.trim);
  }
  solid(c, k.bottom, rim, () => hips(c, j));
  if (k.belt) band(c, j, J.hip, J.mid, 0.34, 13.6, 7, k.belt); else band(c, j, J.hip, J.mid, 0.44, 12.6, 6, k.trim);
  head(c, j, face, k, rim, strain);
  leg(c, j, J.hpF, J.knF, J.ftF, face, k, rim);
  arm(c, j, J.shF, J.elF, J.haF, k, rim);
}

/** One flat colour, for shadows. */
export function silhouette(c: C, j: Joints, colour: string) {
  c.fillStyle = colour; c.beginPath();
  seg(c, j, J.hpB, J.knB, 12, 13, 8); seg(c, j, J.knB, J.ftB, 8, 9, 5);
  seg(c, j, J.hpF, J.knF, 12, 13, 8); seg(c, j, J.knF, J.ftF, 8, 9, 5);
  seg(c, j, J.shB, J.elB, 9, 9, 6); seg(c, j, J.elB, J.haB, 6, 8, 7);
  seg(c, j, J.shF, J.elF, 9, 9, 6); seg(c, j, J.elF, J.haF, 6, 8, 7);
  torso(c, j, 1);
  seg(c, j, J.neck, J.head, 6, 7, 9);
  c.moveTo(j[J.head * 2] + 13, j[J.head * 2 + 1]); c.arc(j[J.head * 2], j[J.head * 2 + 1], 13, 0, Math.PI * 2);
  c.fill();
}
