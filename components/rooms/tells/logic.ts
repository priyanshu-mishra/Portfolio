/** The fight: a pure, seeded-friendly simulation stepped at 60 Hz. No DOM. */
import { A, CANCEL, CHAIN, MOVES, STYLES, type Move, type MoveId, type StyleId } from './data';

export type Outcome = 'none' | 'landed' | 'blocked' | 'missed' | 'hurt' | 'held';
export interface Ctx { near: 0 | 1 | 2; a: number; b: number; last: MoveId | ''; out: Outcome; adv: -1 | 0 | 1 }

export type State =
  | 'free' | 'attack' | 'slip' | 'sidestep' | 'dash' | 'stun' | 'block' | 'parried' | 'stagger'
  | 'down' | 'getup' | 'roll' | 'throwing' | 'thrown' | 'clinch' | 'held' | 'top' | 'under';
export type Press = 'punch' | 'kick' | 'grab' | 'slip' | 'step' | 'dashF' | 'dashB';
/** x is -1, 0 or 1 in world space. press is an edge; the rest are held. `move` lets the opponent name a move outright. */
export interface Input { x: number; up: boolean; down: boolean; guard: boolean; power: boolean; press: Press | null; move: MoveId | null }
export const idleInput = (): Input => ({ x: 0, up: false, down: false, guard: false, power: false, press: null, move: null });

export interface Fighter {
  style: StyleId; x: number; face: 1 | -1; hp: number; max: number; stam: number; guardHp: number; poise: number;
  state: State; t: number; dur: number; move: MoveId | null; done: boolean; touched: boolean; tired: boolean; dir: number;
  buf: Press | null; bufMove: MoveId | null; bufX: number; bufUp: boolean; bufDown: boolean; bufPower: boolean; bufT: number;
  guard: boolean; low: boolean; guardT: number; openT: number; parry: boolean; walk: number;
  used: MoveId[]; combo: number; comboDmg: number;
  a: number; b: number; last: MoveId | ''; out: Outcome; hitLow: boolean; hitPower: number; backT: number;
}
export type EvType = 'act' | 'swing' | 'hit' | 'block' | 'parry' | 'break' | 'grab' | 'slam' | 'escape' | 'evade' | 'ko' | 'step';
export interface Ev { type: EvType; who: number; x: number; y: number; power: number; move: MoveId | null; act: number; ctx: Ctx | null; note: string; dmg: number }
export interface World { f: [Fighter, Fighter]; stop: number; time: number; frame: number; ev: Ev[]; over: boolean; winner: -1 | 0 | 1; training: boolean }

export const ROUND = 60 * 60, WALL = 430, BUFFER = 8, COMBO_CAP = 34, DOWN_MIN = 34, DOWN_MAX = 62, GETUP = 24, ROLL = 30, SLIP = 22, SIDESTEP = 24, DASH = 16, CLINCH_MAX = 150, GROUND_MAX = 220, SLAM_AT = 32, THROW_LEN = 48;
/** every hit's damage, so one number sets how long a round lasts */
export const HURT = 0.8;

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function fighter(style: StyleId, x: number, face: 1 | -1): Fighter {
  const s = STYLES[style];
  return {
    style, x, face, hp: s.hp, max: s.hp, stam: 100, guardHp: 100, poise: 0, state: 'free', t: 0, dur: 0, move: null, done: false, touched: false, tired: false, dir: 0,
    buf: null, bufMove: null, bufX: 0, bufUp: false, bufDown: false, bufPower: false, bufT: 0, guard: false, low: false, guardT: 0, openT: 99, parry: false, walk: 0,
    used: [], combo: 0, comboDmg: 0, a: -1, b: -1, last: '', out: 'none', hitLow: false, hitPower: 0, backT: 0,
  };
}
export const newWorld = (a: StyleId = 'boxer', b: StyleId = 'kickboxer'): World => ({ f: [fighter(a, -110, 1), fighter(b, 110, -1)], stop: 0, time: ROUND, frame: 0, ev: [], over: false, winner: -1, training: false });

/** A move as this fighter performs it. Startup rises when they are tired. */
export function tuned(f: Fighter, m: Move) {
  const t = STYLES[f.style][m.fam];
  return { startup: Math.max(4, m.startup + t.startup + (f.tired ? 3 : 0)), active: m.active, rec: m.rec, reach: m.reach + t.reach, dmg: m.dmg * t.dmg * (f.tired ? 0.75 : 1) };
}

const BUSY: ReadonlySet<State> = new Set(['stun', 'block', 'parried', 'stagger', 'down', 'getup', 'roll', 'thrown', 'held', 'under']);
export const busy = (s: State) => BUSY.has(s);
export function context(w: World, i: number): Ctx {
  const me = w.f[i], it = w.f[1 - i], d = Math.abs(it.x - me.x);
  return { near: d < 100 ? 0 : d < 165 ? 1 : 2, a: me.a, b: me.b, last: me.last, out: me.out, adv: busy(it.state) && !busy(me.state) ? 1 : busy(me.state) && !busy(it.state) ? -1 : 0 };
}

function set(f: Fighter, state: State, dur = 0, move: MoveId | null = null) {
  f.state = state; f.t = 0; f.dur = dur; f.move = move; f.done = false; f.touched = false;
}
const emit = (w: World, type: EvType, who: number, x: number, y: number, power = 0, move: MoveId | null = null, note = '', dmg = 0, act = -1, ctx: Ctx | null = null) => w.ev.push({ type, who, x, y, power, move, act, ctx, note, dmg });
function record(w: World, i: number, act: number, move: MoveId | null) {
  const f = w.f[i];
  emit(w, 'act', i, f.x, 0, 0, move, '', 0, act, context(w, i));
  f.b = f.a; f.a = act; f.last = move ?? '';
}

/** Which move a button means, given what is held. `fwd` is +1 towards the opponent. */
export function pick(press: 'punch' | 'kick' | 'grab', fwd: number, up: boolean, down: boolean, power: boolean): MoveId {
  if (press === 'grab') return down ? 'takedown' : fwd > 0 ? 'hipThrow' : fwd < 0 ? 'trip' : 'clinch';
  if (press === 'punch') {
    if (power) return down ? 'upElbow' : fwd > 0 ? 'overhand' : fwd < 0 ? 'backfist' : 'elbow';
    if (down) return fwd > 0 ? 'uppercut' : fwd < 0 ? 'bodyHook' : 'bodyJab';
    return fwd > 0 ? 'cross' : fwd < 0 ? 'hook' : 'jab';
  }
  if (power) return fwd > 0 ? 'flyingKnee' : fwd < 0 ? 'axeKick' : 'knee';
  if (up) return 'highKick';
  if (down) return fwd > 0 ? 'calfKick' : fwd < 0 ? 'sweep' : 'lowKick';
  return fwd > 0 ? 'teep' : fwd < 0 ? 'spinKick' : 'bodyKick';
}

function wanted(f: Fighter): MoveId | null {
  if (f.bufMove) return f.bufMove;
  const p = f.buf;
  return p === 'punch' || p === 'kick' || p === 'grab' ? pick(p, f.bufX * f.face, f.bufUp, f.bufDown, f.bufPower) : null;
}

function attack(w: World, i: number, id: MoveId) {
  const f = w.f[i], m = MOVES[id];
  f.tired = f.stam < 22;
  f.stam = Math.max(0, f.stam - m.stam);
  const t = tuned(f, m);
  record(w, i, m.act, id);
  set(f, 'attack', t.startup + t.active + t.rec, id);
  emit(w, 'swing', i, f.x, 120, m.dmg / 13, id);
}

const clear = (f: Fighter) => { f.buf = null; f.bufMove = null; f.bufT = 0; };

/** Starts whatever is buffered, if the fighter is allowed to. */
function start(w: World, i: number) {
  const f = w.f[i], it = w.f[1 - i];
  if (!f.buf && !f.bufMove) return;
  // a string: cancel a strike that has touched into its next one
  if (f.state === 'attack' && f.touched) {
    const m = MOVES[f.move!], t = tuned(f, m);
    if (f.t > t.startup && f.t <= t.startup + t.active + 9) {
      let next = wanted(f);
      const chain = CHAIN[f.move!];
      if (next && f.used.includes(next)) next = null;
      if (!next || !CANCEL[f.move!]?.includes(next)) next = (f.buf === 'punch' ? chain?.punch : f.buf === 'kick' ? chain?.kick : null) ?? null;
      if (next && !f.used.includes(next)) { clear(f); f.used.push(next); attack(w, i, next); }
    }
    return;
  }
  // head movement flows straight into a strike
  // ...and up + kick pressed a few frames apart still comes out as the high kick
  const flowing = ((f.state === 'slip' || f.state === 'sidestep') && f.t >= 12) || (f.state === 'slip' && f.t <= 6 && f.buf === 'kick' && f.bufUp);
  if (f.state !== 'free' && !flowing) return;
  const p = f.buf;
  f.face = it.x >= f.x ? 1 : -1;
  const id = wanted(f);
  if (id) { clear(f); f.used.length = 0; f.used.push(id); attack(w, i, id); return; }
  clear(f);
  if (p === 'slip') { record(w, i, A.evade, null); f.stam = Math.max(0, f.stam - 4); set(f, 'slip', SLIP); }
  else if (p === 'step') { record(w, i, A.evade, null); f.stam = Math.max(0, f.stam - 6); set(f, 'sidestep', SIDESTEP); emit(w, 'step', i, f.x, 0, 0.5); }
  else if (p === 'dashF' || p === 'dashB') { record(w, i, A.evade, null); f.stam = Math.max(0, f.stam - 3); set(f, 'dash', DASH); f.dir = p === 'dashF' ? f.face : -f.face; emit(w, 'step', i, f.x, 0, 0.3); }
}

function control(w: World, i: number, inp: Input) {
  const f = w.f[i], it = w.f[1 - i];
  if (inp.press || inp.move) {
    f.buf = inp.press; f.bufMove = inp.move; f.bufX = inp.x; f.bufUp = inp.up; f.bufDown = inp.down; f.bufPower = inp.power; f.bufT = BUFFER + 1;
  }
  const canGuard = f.state === 'free' || f.state === 'block';
  // a feint: guard in the first half of the startup takes the strike back
  if (inp.guard && f.state === 'attack' && !f.touched && f.openT > 2 && f.t < tuned(f, MOVES[f.move!]).startup / 2 && MOVES[f.move!].fam !== 'grab') { set(f, 'free'); f.stam = Math.max(0, f.stam - 2); }
  const want = inp.guard && canGuard;
  if (want && !f.guard) { f.parry = f.openT >= 16; f.guardT = 0; record(w, i, A.guard, null); }
  f.guard = want || (inp.guard && f.state === 'under');
  f.low = inp.down && canGuard;
  if (inp.guard) { if (f.guard) f.guardT++; f.openT = 0; } else f.openT++;
  if (w.over) clear(f);

  if (f.state === 'down' && f.t >= DOWN_MIN && f.hp > 0) {
    if (f.buf || f.bufMove) { clear(f); set(f, 'getup', GETUP); }
    else if (inp.x * f.face < 0) set(f, 'roll', ROLL);
    else if (f.t >= (inp.guard ? DOWN_MAX : DOWN_MIN + 12)) set(f, 'getup', GETUP);
  } else if (f.state === 'clinch') clinchHold(w, i);
  else if (f.state === 'held') clinchHeld(w, i, inp);
  else if (f.state === 'top') onTop(w, i);
  else if (f.state === 'under') underneath(w, i);
  else start(w, i);

  if (f.state === 'free') {
    f.face = it.x >= f.x ? 1 : -1;
    const v = f.guard || f.low || w.over ? 0 : inp.x * STYLES[f.style].walk * (inp.x === f.face ? 1 : 0.8) * (f.stam < 15 ? 0.6 : 1);
    f.walk = v; f.x += v;
  } else f.walk = 0;
}

/* ---------- clinch and ground ---------- */

function breakApart(w: World, holder: number) {
  const f = w.f[holder], d = w.f[1 - holder];
  set(f, 'free'); set(d, 'free'); f.x -= f.face * 22; d.x += f.face * 22;
  emit(w, 'step', holder, d.x, 0, 0.5);
}
function clinchHold(w: World, i: number) {
  const f = w.f[i], d = w.f[1 - i];
  if (f.move) return; // a knee or elbow is under way
  const p = f.buf;
  if (p === 'kick' || p === 'punch' || f.bufMove === 'clinchKnee' || f.bufMove === 'clinchElbow') {
    const id: MoveId = f.bufMove === 'clinchElbow' || p === 'punch' ? 'clinchElbow' : 'clinchKnee';
    clear(f); f.tired = f.stam < 22; f.stam = Math.max(0, f.stam - MOVES[id].stam); record(w, i, A.knee, id);
    f.move = id; f.done = false; f.dur = f.t; // dur marks where the strike began
  } else if (p === 'grab' || f.bufMove === 'trip' || f.bufMove === 'hipThrow') {
    const id: MoveId = f.bufMove === 'hipThrow' || f.bufX * f.face > 0 ? 'hipThrow' : 'trip';
    clear(f); record(w, i, A.grab, id); throwNow(w, i, id);
  } else if (p === 'dashB' || p === 'step' || p === 'slip') { clear(f); breakApart(w, i); }
  if (f.state === 'clinch' && (f.t >= CLINCH_MAX || d.state !== 'held')) breakApart(w, i);
}
function clinchHeld(w: World, i: number, inp: Input) {
  const f = w.f[i], h = w.f[1 - i];
  if (h.state !== 'clinch') return;
  f.backT = inp.x * f.face < 0 ? f.backT + 1 : 0;
  if (f.buf === 'grab') {
    // the grip is loosest just after they have struck
    const m = h.move ? MOVES[h.move] : null, open = m && h.t - h.dur > m.startup + m.active;
    clear(f); record(w, i, A.grab, null);
    if (open && f.stam >= 8) {
      f.stam -= 8; set(f, 'clinch'); set(h, 'held'); emit(w, 'escape', i, (f.x + h.x) / 2, 140, 0.6, null, 'Reversal'); return;
    }
    f.stam = Math.max(0, f.stam - 10);
  } else if (f.buf === 'punch') { clear(f); if (f.stam >= 6) { f.stam -= 6; record(w, i, A.power, null); hurt(w, i === 0 ? 1 : 0, 1.5); emit(w, 'hit', i, h.x, 130, 0.25, null, '', 1.5); } }
  else clear(f);
  if (f.backT > 24 && f.stam > 10) { f.stam -= 10; f.backT = 0; breakApart(w, 1 - i); emit(w, 'escape', i, f.x, 130, 0.4, null, 'Broke free'); }
}
function throwNow(w: World, i: number, id: MoveId) {
  const f = w.f[i], d = w.f[1 - i];
  set(f, 'throwing', THROW_LEN, id); set(d, 'thrown', THROW_LEN, id);
  d.guard = false; f.out = 'landed'; d.out = 'hurt'; clear(d);
  emit(w, 'grab', i, (f.x + d.x) / 2, 130, 0.6, id);
}
function stand(w: World, top: number) {
  const f = w.f[top], d = w.f[1 - top];
  set(f, 'free'); f.x -= f.face * 40; set(d, 'getup', GETUP);
}
function onTop(w: World, i: number) {
  const f = w.f[i];
  if (f.move) return;
  const p = f.buf, m = f.bufMove;
  if (p === 'punch' || p === 'grab' || m === 'groundShot' || m === 'groundHold') {
    const id: MoveId = p === 'grab' || m === 'groundHold' ? 'groundHold' : 'groundShot';
    clear(f); f.tired = f.stam < 22; f.stam = Math.max(0, f.stam - MOVES[id].stam); record(w, i, MOVES[id].act, id);
    f.move = id; f.done = false; f.dur = f.t;
  } else if (p === 'kick' || p === 'slip' || p === 'step' || p === 'dashB') { clear(f); stand(w, i); return; }
  if (f.t >= GROUND_MAX) stand(w, i);
}
function underneath(w: World, i: number) {
  const f = w.f[i], h = w.f[1 - i];
  if (h.state !== 'top') { set(f, 'getup', GETUP); return; }
  if (f.move) return;
  if (f.buf === 'grab') {
    clear(f); record(w, i, A.grab, null);
    // bridge while their weight is committed
    if (h.move && f.stam >= 10) { f.stam -= 10; set(h, 'getup', GETUP); set(f, 'getup', GETUP); h.x -= h.face * 70; emit(w, 'escape', i, f.x, 60, 0.6, null, 'Escaped'); }
    else f.stam = Math.max(0, f.stam - 12);
  } else if (f.buf === 'kick' || f.bufMove === 'upKick') { clear(f); if (f.stam >= 9) { f.stam -= 9; record(w, i, A.high, 'upKick'); f.move = 'upKick'; f.done = false; f.dur = f.t; } }
  else clear(f);
}
/** The strikes thrown inside a clinch or on the ground. */
function inside(w: World, i: number) {
  const f = w.f[i], d = w.f[1 - i];
  if (!f.move || (f.state !== 'clinch' && f.state !== 'top' && f.state !== 'under')) return;
  const m = MOVES[f.move], t = tuned(f, m), k = f.t - f.dur;
  if (!f.done && k >= t.startup) {
    f.done = true;
    const covered = d.guard && m.id !== 'groundHold';
    const dmg = t.dmg * (covered ? 0.25 : 1);
    if (m.id === 'groundHold') d.stam = Math.max(0, d.stam - 26);
    emit(w, covered ? 'block' : 'hit', i, (f.x + d.x) / 2, f.state === 'clinch' ? 115 : 40, 0.45, m.id, '', dmg * HURT);
    f.out = covered ? 'blocked' : 'landed'; d.out = covered ? 'held' : 'hurt';
    hurt(w, 1 - i, dmg);
    w.stop = 3;
    if (m.id === 'upKick' && d.state === 'top' && !d.move) stand(w, 1 - i);
  }
  if (k >= t.startup + t.active + t.rec) f.move = null;
}

/* ---------- time passing ---------- */

function advance(w: World, i: number) {
  const f = w.f[i], s = STYLES[f.style];
  f.t++;
  if (f.bufT > 0 && --f.bufT === 0) clear(f);
  const rest = f.state === 'free' ? (f.guard ? 0.1 : 0.34) : f.state === 'down' || f.state === 'getup' ? 0.2 : f.state === 'attack' ? 0.03 : 0.12;
  f.stam = Math.min(100, f.stam + rest * s.regen);
  if (!f.guard) f.guardHp = Math.min(100, f.guardHp + 0.22);
  f.poise = Math.max(0, f.poise - 0.14);
  if (f.state === 'free' || f.state === 'getup' || f.state === 'down') { f.combo = 0; f.comboDmg = 0; }
  if (f.state === 'attack') {
    const m = MOVES[f.move!], t = tuned(f, m);
    if (f.t < t.startup + t.active) {
      const lunge = m.id === 'takedown' ? 4.2 : m.id === 'flyingKnee' ? 4.4 : m.id === 'spinKick' || m.id === 'overhand' ? 1.6 : m.id === 'teep' ? 0.3 : 0.9;
      if (Math.abs(w.f[1 - i].x - f.x) > 56) f.x += f.face * lunge * (f.t > t.startup * 0.4 ? 1 : 0.2);
    }
    if (f.t >= f.dur) { if (!f.touched) f.out = 'missed'; set(f, 'free'); }
  } else if (f.state === 'dash') {
    f.x += f.dir * 9 * (1 - f.t / f.dur) * 1.5;
    if (f.t >= f.dur) set(f, 'free');
  } else if (f.state === 'slip' || f.state === 'sidestep') { if (f.t >= f.dur) set(f, 'free'); }
  else if (f.state === 'stun' || f.state === 'block' || f.state === 'parried' || f.state === 'stagger') {
    if (f.t >= f.dur) set(f, 'free');
  } else if (f.state === 'getup') { if (f.t >= f.dur) set(f, 'free'); }
  else if (f.state === 'roll') { f.x -= f.face * 4; if (f.t >= f.dur) set(f, 'free'); }
}

function hurt(w: World, i: number, dmg: number) {
  const f = w.f[i];
  f.hp = Math.max(0, f.hp - dmg * HURT);
  if (w.training && f.hp < 1) f.hp = f.max;
  if (f.hp <= 0 && !w.over) { w.over = true; w.winner = (1 - i) as 0 | 1; emit(w, 'ko', i, f.x, 100, 1); set(f, 'down', 9999); }
}

/** Why an attack passes by, or null if it connects. */
function evades(d: Fighter, m: Move): string | null {
  const slip = STYLES[d.style].slip;
  if (d.state === 'slip' && d.t >= 2 && d.t <= 4 + 10 * slip && (m.height === 'high' || (m.line && m.fam === 'punch'))) return 'Slipped';
  if (d.state === 'sidestep' && d.t >= 3 && d.t <= 17 && m.line) return 'Sidestepped';
  if (d.state === 'free' && d.low && !d.guard && (m.height === 'high' || (m.height === 'grab' && m.id !== 'takedown'))) return 'Ducked';
  return null;
}

/** Does attacker i touch the other this frame? Returns the contact point or null. */
function touches(w: World, i: number): { x: number; y: number } | null {
  const f = w.f[i], d = w.f[1 - i];
  if (f.state !== 'attack' || f.done) return null;
  const m = MOVES[f.move!], t = tuned(f, m);
  if (f.t < t.startup || f.t >= t.startup + t.active) return null;
  if (d.state === 'down' || d.state === 'getup' || d.state === 'roll' || d.state === 'thrown' || d.state === 'throwing' || d.state === 'clinch' || d.state === 'held' || d.state === 'top' || d.state === 'under') return null;
  // a strike beats a grab, and nobody is grabbed while reeling
  if (m.height === 'grab') {
    if (d.state === 'stun' || d.state === 'block' || d.state === 'stagger') return null;
    if (d.state === 'attack') { const n = MOVES[d.move!], u = tuned(d, n); if (n.fam !== 'grab' && d.t < u.startup + u.active) return null; }
  }
  const dx = (d.x - f.x) * f.face;
  if (dx < -10 || dx > t.reach) return null;
  const why = evades(d, m);
  if (why) { f.done = true; emit(w, 'evade', 1 - i, d.x, 150, 0.4, m.id, why); return null; }
  return { x: f.x + f.face * Math.max(20, dx - 14), y: m.height === 'low' ? 30 : m.height === 'high' ? 158 : m.height === 'grab' ? 120 : d.low ? 80 : 118 };
}

function resolve(w: World, i: number, at: { x: number; y: number }, id: MoveId) {
  const f = w.f[i], d = w.f[1 - i], j = 1 - i, m = MOVES[id], t = tuned(f, m);
  f.done = true; f.touched = true;
  if (m.height === 'grab') {
    if (id === 'takedown') {
      if (d.low && d.guard) { set(f, 'stagger', 36); f.out = 'blocked'; d.out = 'held'; d.guard = false; emit(w, 'escape', j, at.x, 60, 0.8, id, 'Sprawled'); return; }
    } else if (d.buf === 'grab' || (d.state === 'attack' && MOVES[d.move!].fam === 'grab' && d.t <= 12)) {
      clear(d); set(f, 'stun', 16); set(d, 'free'); f.x -= f.face * 24; d.x += f.face * 24; f.out = 'blocked'; emit(w, 'escape', j, at.x, 130, 0.6, id, 'Grip broken'); return;
    }
    d.guard = false; clear(d); f.out = 'landed'; d.out = 'hurt';
    if (id === 'clinch') { set(f, 'clinch'); set(d, 'held'); d.backT = 0; emit(w, 'grab', i, at.x, at.y, 0.4, id); }
    else throwNow(w, i, id);
    w.stop = 4; return;
  }
  const inStartup = d.state === 'attack' && d.t < tuned(d, MOVES[d.move!]).startup + MOVES[d.move!].active;
  const punish = d.state === 'attack' && !inStartup && !d.touched;
  if (d.guard) {
    const covers = m.height === 'body' || m.height === 'high' || (m.height === 'rise' && !d.low) || (m.height === 'low' && d.low);
    if (covers) {
      if (d.parry && d.guardT <= STYLES[d.style].parry) {
        set(f, 'parried', 30); f.out = 'blocked'; d.out = 'held'; set(d, 'free'); d.guard = false;
        emit(w, 'parry', j, at.x, at.y, 1, id, 'Parry'); w.stop = 12; return;
      }
      d.guardHp -= (t.dmg * 2.4) / STYLES[d.style].guard; d.stam = Math.max(0, d.stam - t.dmg * 0.5);
      f.out = 'blocked'; d.out = 'held';
      d.x += f.face * (4 + t.dmg); w.stop = 3;
      if (d.guardHp <= 0) { d.guardHp = 45; d.guard = false; set(d, 'stagger', 48); hurt(w, j, 3); emit(w, 'break', i, at.x, at.y, 1, id, 'Guard broken', 3 * HURT); return; }
      set(d, 'block', Math.max(4, t.active + t.rec - 1 + m.onBlock)); emit(w, 'block', j, at.x, at.y, t.dmg / 13, id);
      return;
    }
  }
  const counter = inStartup;
  let dmg = t.dmg * (counter ? 1.25 : punish ? 1.15 : 1);
  // later hits of a string count for less, and a string can never take more than the cap
  dmg *= Math.max(0.4, 1 - 0.18 * d.combo);
  dmg = Math.max(0.5, Math.min(dmg, COMBO_CAP - d.comboDmg));
  d.combo++; d.comboDmg += dmg; d.poise += dmg;
  f.out = 'landed'; d.out = 'hurt'; d.guard = false; d.hitLow = m.height === 'low' || m.height === 'body'; d.hitPower = Math.min(1, dmg / 12);
  const note = counter ? 'Counter' : punish ? 'Punish' : d.combo > 1 ? `${d.combo} hits` : '';
  emit(w, 'hit', i, at.x, at.y, Math.min(1, dmg / 12 + (counter ? 0.2 : 0)), id, note, dmg * HURT);
  w.stop = dmg > 11 ? 10 : dmg > 7 ? 7 : 4;
  hurt(w, j, dmg);
  if (d.hp <= 0) return;
  const floor = m.kd === 'always' || (m.kd === 'counter' && counter) || d.comboDmg >= COMBO_CAP;
  d.x += f.face * (floor ? 16 : 3 + dmg * 0.9);
  if (floor) { set(d, 'down', DOWN_MAX); d.poise = 0; clear(d); }
  else if (d.poise > 30) { set(d, 'stagger', 40); d.poise = 0; }
  else set(d, 'stun', Math.max(8, t.active + t.rec - 1 + m.onHit + (counter ? 6 : 0)));
}

function throwing(w: World, i: number) {
  const f = w.f[i], d = w.f[1 - i];
  if (f.state !== 'throwing') return;
  const id = f.move!;
  if (f.t < SLAM_AT) d.x += (f.x + f.face * (id === 'hipThrow' ? 40 : 56) - d.x) * 0.25;
  else if (f.t === SLAM_AT) {
    d.x = f.x + f.face * (id === 'hipThrow' ? 82 : id === 'trip' ? 66 : 50);
    const t = tuned(f, MOVES[id]);
    emit(w, 'slam', i, d.x, 10, id === 'hipThrow' ? 1 : 0.7, id, '', t.dmg * HURT);
    w.stop = 7; hurt(w, 1 - i, t.dmg);
    if (d.hp > 0) {
      if (id === 'takedown') { set(f, 'top'); set(d, 'under'); f.x = d.x - f.face * 26; return; }
      set(d, 'down', DOWN_MAX);
    }
  }
  if (f.t >= f.dur) set(f, 'free');
}

export function step(w: World, a: Input, b: Input) {
  w.ev.length = 0;
  w.frame++;
  const inputs = [a, b];
  if (w.stop > 0) { // hit-stop: the world holds, presses still queue
    w.stop--;
    for (let i = 0; i < 2; i++) { const p = inputs[i], f = w.f[i]; if (p.press || p.move) { f.buf = p.press; f.bufMove = p.move; f.bufX = p.x; f.bufUp = p.up; f.bufDown = p.down; f.bufPower = p.power; f.bufT = BUFFER + 1; } }
    return;
  }
  // alternate who goes first so neither side has the edge
  const first = w.frame & 1;
  control(w, first, inputs[first]); control(w, 1 - first, inputs[1 - first]);
  for (let i = 0; i < 2; i++) advance(w, i);
  for (let i = 0; i < 2; i++) { throwing(w, i); inside(w, i); }
  // both hitboxes are read before either lands, so trades are fair
  const h0 = touches(w, 0), h1 = touches(w, 1), m0 = w.f[0].move!, m1 = w.f[1].move!;
  if (h0 && h1 && (MOVES[m0].height === 'grab' || MOVES[m1].height === 'grab')) {
    if (MOVES[m0].height === 'grab' && MOVES[m1].height === 'grab') { for (const f of w.f) { f.done = true; f.x -= f.face * 18; } }
    else if (MOVES[m0].height === 'grab') resolve(w, 1, h1, m1);
    else resolve(w, 0, h0, m0);
  } else if (h0 && h1) { resolve(w, first, first ? h1 : h0, first ? m1 : m0); resolve(w, 1 - first, first ? h0 : h1, first ? m0 : m1); }
  else { if (h0) resolve(w, 0, h0, m0); if (h1) resolve(w, 1, h1, m1); }
  // keep them apart and on the stage
  const [p, q] = w.f;
  const loose = (f: Fighter) => f.state !== 'thrown' && f.state !== 'throwing' && f.state !== 'top' && f.state !== 'under' && f.state !== 'down';
  if (loose(p) && loose(q)) {
    const gap = q.x - p.x, min = p.state === 'clinch' || q.state === 'clinch' ? 46 : 54;
    if (Math.abs(gap) < min) { const s = (gap >= 0 ? 1 : -1) * (min - Math.abs(gap)) / 2; p.x -= s; q.x += s; }
    else if (p.state === 'clinch' || q.state === 'clinch') { const s = (gap > 0 ? 1 : -1) * (Math.abs(gap) - min) / 4; p.x += s; q.x -= s; }
  }
  for (const f of w.f) f.x = Math.max(-WALL, Math.min(WALL, f.x));
  if (Math.abs(p.x - q.x) > 500) { const m = (p.x + q.x) / 2; for (const f of w.f) f.x = m + Math.sign(f.x - m) * 250; }
  if (!w.over && !w.training && --w.time <= 0) { w.over = true; const x = p.hp / p.max, y = q.hp / q.max; w.winner = x === y ? -1 : x > y ? 0 : 1; }
}
