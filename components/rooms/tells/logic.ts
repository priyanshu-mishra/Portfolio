/** Rules, frame data, the fight simulation and the opponent that learns. Pure and seeded: no DOM. */

export const ACTS = ['strike', 'kick', 'heavy', 'throw', 'guard', 'hop'] as const;
export type Act = (typeof ACTS)[number];
export type Outcome = 'none' | 'landed' | 'blocked' | 'missed' | 'hurt' | 'held';
export interface Ctx { near: 0 | 1 | 2; a: number; b: number; out: Outcome; adv: -1 | 0 | 1 }

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- the learner: a back-off context model, blended by how well each order has predicted ---------- */

const ORDERS: ((c: Ctx) => string)[] = [
  () => '',
  (c) => `${c.a}`,
  (c) => `${c.a},${c.b}`,
  (c) => `${c.a}|${c.out}`,
  (c) => `${c.near}|${c.adv}`,
  (c) => `${c.near}|${c.a}|${c.out}|${c.adv}`,
];
const N = ACTS.length, ALPHA = 0.25;
export interface Saved { v: 1; t: [string, number[]][]; s: number[] }
export interface Seen { c: Ctx; act: number; hit: boolean }

export class Model {
  private tables = new Map<string, number[]>();
  private score = ORDERS.map(() => 0);
  /** everything seen since the last reset, for the readout */
  log: Seen[] = [];
  private p = new Float64Array(N);

  private dist(order: number, c: Ctx, i: number) {
    const row = this.tables.get(order + ':' + ORDERS[order](c));
    if (!row) return 1 / N;
    let tot = 0; for (const v of row) tot += v;
    return (row[i] + ALPHA) / (tot + ALPHA * N);
  }

  predict(c: Ctx): Float64Array {
    const best = Math.max(...this.score), p = this.p.fill(0);
    let z = 0;
    for (let o = 0; o < ORDERS.length; o++) {
      const w = Math.exp(this.score[o] - best);
      z += w;
      for (let i = 0; i < N; i++) p[i] += w * this.dist(o, c, i);
    }
    for (let i = 0; i < N; i++) p[i] /= z;
    return p;
  }

  /** The single best guess, and how sure it is above chance (0..1). */
  guess(c: Ctx): { act: number; sure: number } {
    const p = this.predict(c);
    let act = 0; for (let i = 1; i < N; i++) if (p[i] > p[act]) act = i;
    return { act, sure: Math.max(0, (p[act] - 1 / N) / (1 - 1 / N)) };
  }

  /** Returns whether the guess made before seeing `act` was right. */
  learn(c: Ctx, act: number): boolean {
    const g = this.guess(c), hit = g.sure > 1e-9 && g.act === act;
    for (let o = 0; o < ORDERS.length; o++) {
      this.score[o] = this.score[o] * 0.95 + Math.log(this.dist(o, c, act));
      const key = o + ':' + ORDERS[o](c);
      let row = this.tables.get(key);
      if (!row) this.tables.set(key, (row = new Array<number>(N).fill(0)));
      for (let i = 0; i < N; i++) row[i] *= 0.96; // old habits fade, so changing yours works
      row[act] += 1;
    }
    this.log.push({ c: { ...c }, act, hit });
    return hit;
  }

  save(): Saved { return { v: 1, t: [...this.tables], s: [...this.score] }; }
  load(d: unknown) {
    const x = d as Saved;
    if (x?.v !== 1 || !Array.isArray(x.t) || x.s?.length !== ORDERS.length || !x.s.every(Number.isFinite)) return false;
    this.tables = new Map(x.t.filter((e) => Array.isArray(e?.[1]) && e[1].length === N && e[1].every(Number.isFinite)));
    this.score = [...x.s];
    return true;
  }
  reset() { this.tables.clear(); this.score.fill(0); this.log.length = 0; }
}

const DID = ['struck', 'kicked', 'swung heavy', 'threw', 'guarded', 'hopped or dashed'];
const AFTER: [string, (s: Seen) => boolean][] = [
  ['After a blocked attack', (s) => s.c.out === 'blocked'],
  ['After you landed a hit', (s) => s.c.out === 'landed'],
  ['After you missed', (s) => s.c.out === 'missed'],
  ['After taking a hit', (s) => s.c.out === 'hurt'],
  ['After blocking it', (s) => s.c.out === 'held'],
  ['Straight after a strike', (s) => s.c.a === 0],
  ['Straight after a kick', (s) => s.c.a === 1],
  ['Straight after guarding', (s) => s.c.a === 4],
  ['Up close', (s) => s.c.near === 0],
  ['Just out of reach', (s) => s.c.near === 1],
];

/** Plain sentences counted from the log. Nothing is said that was not counted. */
export function readout(log: Seen[]): string[] {
  if (log.length < 8) return [`It saw ${log.length} ${log.length === 1 ? 'move' : 'moves'} from you. Too few to say anything.`];
  const found: { score: number; act: number; text: string }[] = [];
  for (const [name, is] of AFTER) {
    const rows = log.filter(is);
    if (rows.length < 5) continue;
    const n = new Array<number>(N).fill(0);
    for (const r of rows) n[r.act]++;
    const act = n.indexOf(Math.max(...n)), share = n[act] / rows.length;
    if (share >= 0.4) found.push({ act, score: (share - 1 / N) * Math.sqrt(rows.length), text: `${name} you ${DID[act]} ${n[act]} times out of ${rows.length}.` });
  }
  found.sort((a, b) => b.score - a.score);
  const lines = found.slice(0, 2).map((f) => f.text);
  if (!lines.length) lines.push('No habit stood out: nothing you did after anything was lopsided enough to report.');
  const hits = log.filter((s) => s.hit).length;
  lines.push(`It guessed ${Math.round((100 * hits) / log.length)}% of your moves (${hits} of ${log.length}). Chance would be ${Math.round(100 / N)}%.`);
  return lines;
}

/* ---------- the fight ---------- */

export type MoveId = 'jab' | 'cross' | 'launch' | 'kick' | 'heavy' | 'throw';
export interface Move { startup: number; active: number; rec: number; reach: number; lo: number; hi: number; dmg: number; stun: number; block: number; push: number; level: 'mid' | 'low' | 'over' | 'grab' }
export const MOVES: Record<MoveId, Move> = {
  jab: { startup: 5, active: 3, rec: 12, reach: 90, lo: 115, hi: 170, dmg: 5, stun: 19, block: 11, push: 16, level: 'mid' },
  cross: { startup: 7, active: 3, rec: 15, reach: 98, lo: 115, hi: 170, dmg: 7, stun: 21, block: 13, push: 18, level: 'mid' },
  launch: { startup: 9, active: 4, rec: 22, reach: 86, lo: 90, hi: 200, dmg: 9, stun: 30, block: 15, push: 10, level: 'mid' },
  kick: { startup: 10, active: 4, rec: 17, reach: 108, lo: 0, hi: 40, dmg: 8, stun: 21, block: 12, push: 20, level: 'low' },
  heavy: { startup: 13, active: 5, rec: 26, reach: 108, lo: 60, hi: 200, dmg: 15, stun: 34, block: 20, push: 36, level: 'over' },
  throw: { startup: 9, active: 3, rec: 24, reach: 68, lo: 60, hi: 150, dmg: 16, stun: 0, block: 0, push: 0, level: 'grab' },
};
export const CHARGED = 30, THROW_LEN = 46, THROW_HIT = 32, HOP_LEN = 32, DASH_LEN = 16, DOWN_LEN = 52, GETUP_LEN = 24, WALL = 420, ROUND = 40 * 60;
export type State = 'free' | 'attack' | 'charge' | 'hop' | 'dash' | 'stun' | 'block' | 'parried' | 'air' | 'down' | 'getup' | 'throwing' | 'thrown';
export type Press = 'strike' | 'kick' | 'throw' | 'heavy' | 'hop' | 'dashF' | 'dashB';
/** x is -1, 0 or 1 in world space. press is an edge; guard, down and heavy are held. */
export interface Input { x: number; down: boolean; guard: boolean; heavy: boolean; press: Press | null }
export const idleInput = (): Input => ({ x: 0, down: false, guard: false, heavy: false, press: null });

export interface Fighter {
  x: number; y: number; vx: number; vy: number; face: 1 | -1; hp: number;
  state: State; t: number; dur: number; move: MoveId | null; done: boolean; connected: boolean;
  buf: Press | null; bufT: number; guard: boolean; low: boolean; guardT: number; openT: number; parry: boolean; charge: number; charged: boolean;
  a: number; b: number; out: Outcome; walk: number; hitLow: boolean; juggled: number; dir: number;
}
export interface Ev { type: 'act' | 'swing' | 'hit' | 'block' | 'parry' | 'break' | 'grab' | 'slam' | 'land' | 'ko'; who: number; x: number; y: number; power: number; act: number; ctx: Ctx | null }
export interface World { f: [Fighter, Fighter]; stop: number; time: number; frame: number; ev: Ev[]; over: boolean; winner: -1 | 0 | 1 }

const fighter = (x: number, face: 1 | -1): Fighter => ({
  x, y: 0, vx: 0, vy: 0, face, hp: 100, state: 'free', t: 0, dur: 0, move: null, done: false, connected: false,
  buf: null, bufT: 0, guard: false, low: false, guardT: 0, openT: 99, parry: false, charge: 0, charged: false, a: -1, b: -1, out: 'none', walk: 0, hitLow: false, juggled: 0, dir: 0,
});
export const newWorld = (): World => ({ f: [fighter(-120, 1), fighter(120, -1)], stop: 0, time: ROUND, frame: 0, ev: [], over: false, winner: -1 });

const busy = (s: State) => s === 'stun' || s === 'block' || s === 'parried' || s === 'air' || s === 'down' || s === 'getup' || s === 'thrown';

export function context(w: World, i: number): Ctx {
  const me = w.f[i], it = w.f[1 - i], d = Math.abs(it.x - me.x);
  return { near: d < 100 ? 0 : d < 175 ? 1 : 2, a: me.a, b: me.b, out: me.out, adv: busy(it.state) && !busy(me.state) ? 1 : busy(me.state) && !busy(it.state) ? -1 : 0 };
}

function set(f: Fighter, state: State, dur = 0, move: MoveId | null = null) {
  f.state = state; f.t = 0; f.dur = dur; f.move = move; f.done = false; f.connected = false;
}
const emit = (w: World, type: Ev['type'], who: number, x: number, y: number, power = 0, act = -1, ctx: Ctx | null = null) => w.ev.push({ type, who, x, y, power, act, ctx });
function record(w: World, i: number, act: number) {
  const f = w.f[i], c = context(w, i);
  emit(w, 'act', i, f.x, f.y, 0, act, c);
  f.b = f.a; f.a = act;
}
const attack = (w: World, i: number, m: MoveId) => { set(w.f[i], 'attack', MOVES[m].startup + MOVES[m].active + MOVES[m].rec, m); emit(w, 'swing', i, w.f[i].x, 120, m === 'heavy' ? 1 : 0); };

/** Starts whatever the buffered press asks for, if the fighter is allowed to. */
function start(w: World, i: number): boolean {
  const f = w.f[i], p = f.buf;
  if (!p) return false;
  // the three-hit string: strike again once a strike has touched
  if (f.state === 'attack' && p === 'strike' && f.connected && (f.move === 'jab' || f.move === 'cross') && f.t >= MOVES[f.move].startup + MOVES[f.move].active) {
    record(w, i, 0); attack(w, i, f.move === 'jab' ? 'cross' : 'launch'); f.buf = null; return true;
  }
  if (f.state !== 'free') return false;
  f.buf = null;
  const it = w.f[1 - i];
  f.face = it.x >= f.x ? 1 : -1;
  if (p === 'strike') { record(w, i, 0); attack(w, i, 'jab'); }
  else if (p === 'kick') { record(w, i, 1); attack(w, i, 'kick'); }
  else if (p === 'heavy') { record(w, i, 2); set(f, 'charge'); f.charge = 0; }
  else if (p === 'throw') { record(w, i, 3); attack(w, i, 'throw'); }
  else if (p === 'hop') { record(w, i, 5); set(f, 'hop', HOP_LEN); emit(w, 'swing', i, f.x, 0); }
  else { record(w, i, 5); set(f, 'dash', DASH_LEN); f.dir = p === 'dashF' ? f.face : -f.face; emit(w, 'land', i, f.x, 0, 0.3); }
  return true;
}

function control(w: World, i: number, inp: Input) {
  const f = w.f[i], it = w.f[1 - i];
  if (inp.press) { f.buf = inp.press; f.bufT = 9; }
  const wantGuard = inp.guard && (f.state === 'free' || f.state === 'block');
  if (wantGuard && !f.guard) { f.parry = f.openT >= 18; f.guardT = 0; record(w, i, 4); }
  f.guard = wantGuard;
  f.low = inp.down && (f.state === 'free' || f.state === 'block');
  if (f.guard) { f.guardT++; f.openT = 0; } else f.openT++;
  if (w.over) f.buf = null;
  start(w, i);
  if (f.state === 'free') {
    f.face = it.x >= f.x ? 1 : -1;
    const v = f.guard || f.low || w.over ? 0 : inp.x * (inp.x === f.face ? 3.1 : 2.5);
    f.walk = v; f.x += v;
  } else f.walk = 0;
  if (f.state === 'charge') {
    f.charge++;
    if ((!inp.heavy && f.charge >= 8) || f.charge >= 70) { const c = f.charge >= CHARGED; attack(w, i, 'heavy'); f.charged = c; }
  }
}

function advance(w: World, i: number) {
  const f = w.f[i];
  f.t++;
  if (f.bufT > 0 && --f.bufT === 0) f.buf = null;
  if (f.state === 'attack') {
    const m = MOVES[f.move!];
    if (f.t < m.startup + m.active) f.x += f.face * (f.move === 'heavy' ? 1.5 : f.move === 'throw' ? 1 : f.t < m.startup ? 0.9 : 0);
    if (f.t >= f.dur) { if (!f.connected) f.out = 'missed'; set(f, 'free'); }
  } else if (f.state === 'hop') {
    f.y = Math.sin((Math.PI * f.t) / f.dur) * 92; f.x += f.face * (f.walk || 0);
    if (f.t >= f.dur) { f.y = 0; set(f, 'free'); emit(w, 'land', i, f.x, 0, 0.4); }
  } else if (f.state === 'dash') {
    f.x += f.dir * 8.5 * (1 - f.t / f.dur) * 1.6;
    if (f.t >= f.dur) set(f, 'free');
  } else if (f.state === 'air') {
    f.vy -= 0.62; f.y += f.vy; f.x += f.vx;
    if (f.y <= 0 && f.vy < 0) { f.y = 0; emit(w, 'land', i, f.x, 0, 1); set(f, 'down', DOWN_LEN); }
  } else if (f.state === 'stun' || f.state === 'block' || f.state === 'parried') {
    f.x += f.vx; f.vx *= 0.8;
    if (f.y > 0) f.y = Math.max(0, f.y - 8);
    if (f.t >= f.dur) set(f, 'free');
  } else if (f.state === 'down') {
    if (f.t >= f.dur && f.hp > 0) set(f, 'getup', GETUP_LEN);
  } else if (f.state === 'getup') {
    if (f.t >= f.dur) { set(f, 'free'); f.juggled = 0; }
  }
}

function hurt(w: World, i: number, dmg: number) {
  const f = w.f[i];
  f.hp = Math.max(0, f.hp - dmg);
  if (f.hp === 0 && !w.over) { w.over = true; w.winner = (1 - i) as 0 | 1; emit(w, 'ko', i, f.x, 100, 1); }
}

/** Does attacker i touch the other this frame? Returns the contact point or null. */
function touches(w: World, i: number): { x: number; y: number } | null {
  const f = w.f[i], d = w.f[1 - i];
  if (f.state !== 'attack' || f.done) return null;
  const m = MOVES[f.move!];
  if (f.t < m.startup || f.t >= m.startup + m.active) return null;
  if (d.state === 'down' || d.state === 'getup' || d.state === 'thrown' || d.state === 'throwing') return null;
  // strike beats throw: nobody can be grabbed while attacking, and nobody in the air or reeling
  if (m.level === 'grab' && (d.y > 4 || d.state === 'attack' || d.state === 'charge' || d.state === 'hop' || d.state === 'stun' || d.state === 'block' || d.state === 'air')) return null;
  const dx = (d.x - f.x) * f.face;
  if (dx < -10 || dx > m.reach) return null;
  const top = d.y + (d.low || (d.state === 'attack' && d.move === 'kick') ? 135 : 190);
  if (m.hi < d.y || m.lo > top) return null;
  return { x: f.x + f.face * Math.max(20, dx - 16), y: Math.min(m.level === 'low' ? 24 : m.level === 'over' ? 150 : 145, top - 20) };
}

function resolve(w: World, i: number, at: { x: number; y: number }, id: MoveId, heavyCharged: boolean) {
  const f = w.f[i], d = w.f[1 - i], j = 1 - i, m = MOVES[id];
  f.done = true; f.connected = true;
  if (m.level === 'grab') {
    set(f, 'throwing', THROW_LEN); set(d, 'thrown', THROW_LEN); d.guard = false; f.out = 'landed'; d.out = 'hurt';
    emit(w, 'grab', i, at.x, at.y, 0.6); w.stop = 6; return;
  }
  const charged = id === 'heavy' && heavyCharged;
  if (d.guard) {
    const covers = m.level === 'mid' || (m.level === 'low' && d.low) || (m.level === 'over' && !d.low);
    if (charged) {
      set(d, 'stun', 46); d.vx = f.face * 7; d.guard = false; f.out = 'landed'; d.out = 'hurt';
      emit(w, 'break', i, at.x, at.y, 1); w.stop = 12; hurt(w, j, 8); return;
    }
    if (covers) {
      if (d.parry && d.guardT <= 9) {
        set(f, 'parried', 46); f.vx = -f.face * 2; f.out = 'blocked'; d.out = 'held';
        set(d, 'free'); emit(w, 'parry', j, at.x, at.y, 1); w.stop = 14; return;
      }
      set(d, 'block', m.block); d.vx = f.face * m.push * 0.2; f.out = 'blocked'; d.out = 'held';
      emit(w, 'block', j, at.x, at.y, m.dmg / 16); w.stop = 4; return;
    }
  }
  const juggle = d.state === 'air';
  const dmg = juggle ? Math.ceil(m.dmg * 0.5) : charged ? m.dmg + 7 : m.dmg;
  f.out = 'landed'; d.out = 'hurt'; d.guard = false; d.hitLow = m.level === 'low';
  emit(w, 'hit', i, at.x, at.y, id === 'heavy' || id === 'launch' ? 1 : id === 'jab' ? 0.35 : 0.55);
  w.stop = id === 'heavy' ? (charged ? 14 : 11) : id === 'launch' ? 10 : 6;
  hurt(w, j, dmg);
  if (juggle && d.juggled < 3) { set(d, 'air'); d.juggled++; d.vy = 6.5; d.vx = f.face * 2; }
  else if (juggle) { set(d, 'air'); d.vy = 2; d.vx = f.face * 5; }
  else if (id === 'launch' || id === 'heavy' || d.hp === 0 || d.y > 4) { set(d, 'air'); d.juggled = 0; d.vy = id === 'launch' ? 13 : 7.5; d.vx = f.face * (id === 'launch' ? 1.6 : 5.5); }
  else { set(d, 'stun', m.stun); d.vx = f.face * m.push * 0.22; }
}

export function step(w: World, a: Input, b: Input) {
  w.ev.length = 0;
  w.frame++;
  const inputs = [a, b];
  if (w.stop > 0) { // hit-stop: the world holds, presses still queue
    w.stop--;
    for (let i = 0; i < 2; i++) if (inputs[i].press) { w.f[i].buf = inputs[i].press; w.f[i].bufT = 9; }
    return;
  }
  for (let i = 0; i < 2; i++) control(w, i, inputs[i]);
  for (let i = 0; i < 2; i++) advance(w, i);
  // a throw in progress
  for (let i = 0; i < 2; i++) {
    const f = w.f[i], d = w.f[1 - i];
    if (f.state !== 'throwing') continue;
    const k = f.t / THROW_HIT;
    if (f.t < THROW_HIT) {
      d.x += (f.x + f.face * (46 - 30 * Math.sin(Math.PI * k)) - d.x) * 0.4;
      d.y = Math.sin(Math.PI * Math.min(1, k)) * 105;
      d.t = f.t;
    } else if (f.t === THROW_HIT) {
      d.y = 0; d.x = f.x + f.face * 84; emit(w, 'slam', i, d.x, 10, 1); w.stop = 8; set(d, 'down', DOWN_LEN); hurt(w, 1 - i, MOVES.throw.dmg);
    }
    if (f.t >= f.dur) set(f, 'free');
  }
  // both hitboxes are read before either lands, so trades are fair
  const hit0 = touches(w, 0), hit1 = touches(w, 1), m0 = w.f[0].move!, m1 = w.f[1].move!, c0 = w.f[0].charged, c1 = w.f[1].charged;
  if (hit0 && hit1 && m0 === 'throw' && m1 === 'throw') { for (const f of w.f) { f.done = true; f.x -= f.face * 14; } }
  else {
    if (hit0) resolve(w, 0, hit0, m0, c0);
    if (hit1) resolve(w, 1, hit1, m1, c1); // a trade: both land
  }
  // keep them apart and on the stage
  const [p, q] = w.f;
  if (p.state !== 'thrown' && q.state !== 'thrown' && p.y < 60 && q.y < 60) {
    const gap = q.x - p.x, min = 52;
    if (Math.abs(gap) < min) { const s = (gap >= 0 ? 1 : -1) * (min - Math.abs(gap)) / 2; p.x -= s; q.x += s; }
  }
  for (const f of w.f) f.x = Math.max(-WALL, Math.min(WALL, f.x));
  if (Math.abs(p.x - q.x) > 520) { const m = (p.x + q.x) / 2; for (const f of w.f) f.x = m + Math.sign(f.x - m) * 260; }
  if (!w.over && --w.time <= 0) { w.over = true; w.winner = p.hp === q.hp ? -1 : p.hp > q.hp ? 0 : 1; }
}

/* ---------- the opponent ---------- */

type Choice = 'strike' | 'kick' | 'heavy' | 'throw' | 'guard' | 'low' | 'hop' | 'back' | 'wait';
const CHOICES: Choice[] = ['strike', 'kick', 'heavy', 'throw', 'guard', 'low', 'hop', 'back', 'wait'];
/** How good each answer is against each of your six actions, read off the rules above. */
const PAYOFF: Record<Choice, number[]> = {
  //       strike kick heavy throw guard hop
  strike: [0, 0.8, 2, 2, -1, 0.6],
  kick: [-0.8, 0, 1, 1.4, 1.5, -0.6],
  heavy: [-2, -1, 0, -0.5, 1.4, 0.6],
  throw: [-2, -1.2, -1.6, 0, 2.2, -1.2],
  guard: [1.8, -2, 0.6, -2.2, -0.3, 0],
  low: [1.1, 2, -2, -2.2, -0.4, 0],
  hop: [-0.6, 1.7, 0.4, 1.8, -0.3, 0],
  back: [0.4, 0.4, 0.4, 0.8, -0.5, -0.2],
  wait: [-0.6, -0.6, -0.6, -0.6, 0, 0.2],
};

export class Brain {
  private rand: () => number;
  private plan: Choice | 'walk' | null = null;
  private left = 0;
  private rest = 30;
  private seen = 0;
  private first = false;
  private blocked = false;
  private inp = idleInput();
  /** mirror: fights the way the model says you would, instead of countering you */
  mirror = false;
  model: Model;
  constructor(model: Model, seed: number) { this.model = model; this.rand = rng(seed); }

  private begin(c: Choice | 'walk', frames: number) { this.plan = c; this.left = frames; this.first = true; }

  private choose(w: World, me: number, dist: number) {
    const you = 1 - me, p = this.model.predict(context(w, you));
    let top = 0; for (const v of p) top = Math.max(top, v);
    const r = this.rand;
    let pick: Choice = 'wait';
    if (this.mirror) {
      let u = r(), i = 0; while (i < ACTS.length - 1 && (u -= p[i]) > 0) i++;
      pick = ACTS[i];
    } else {
      const sharp = 1.6 + 5 * Math.max(0, top - 1 / N);
      const weight = CHOICES.map((c) => {
        if ((c === 'throw' && dist > 68) || (c === 'strike' && dist > 92)) return 0;
        let u = 0; for (let i = 0; i < N; i++) u += p[i] * PAYOFF[c][i];
        return Math.exp(sharp * u) * (c === 'back' || c === 'wait' || c === 'hop' || c === 'heavy' ? 0.5 : 1);
      });
      let u = r() * weight.reduce((s, v) => s + v, 0), i = 0;
      while (i < CHOICES.length - 1 && (u -= weight[i]) > 0) i++;
      pick = CHOICES[i];
    }
    const frames = pick === 'guard' || pick === 'low' ? 20 + r() * 20 : pick === 'back' ? 14 + r() * 12 : pick === 'heavy' ? (p[4] > 0.3 ? 36 : 12) : pick === 'wait' ? 8 + r() * 14 : 4;
    this.begin(pick, Math.round(frames));
  }

  think(w: World, me: number): Input {
    const f = w.f[me], it = w.f[1 - me], dist = Math.abs(it.x - f.x), toward = it.x >= f.x ? 1 : -1, r = this.rand;
    const inp = this.inp;
    inp.x = 0; inp.down = false; inp.guard = false; inp.heavy = false; inp.press = null;
    if (w.over) return inp;
    // keep the string going when a strike touches
    if (f.state === 'attack' && f.connected && (f.move === 'jab' || f.move === 'cross') && f.t === MOVES[f.move].startup + 2 && r() < 0.6) inp.press = 'strike';
    // a blocked hit does not drop its guard; being hit makes it think again at once
    if (f.state === 'block') { inp.guard = true; inp.down = f.low; this.rest = 0; this.blocked = true; return inp; }
    if (busy(f.state)) { this.blocked = false; this.plan = null; this.rest = 0; this.seen = 0; return inp; }
    // it takes its turn back after a block
    if (this.blocked && f.state === 'free') { this.blocked = false; if (dist < 95 && r() < 0.75) this.begin('strike', 4); }
    // and does not stand about when it is fairly sure something is coming
    if (!this.plan && dist < 120 && this.rest > 2 && this.model.guess(context(w, 1 - me)).sure > 0.4) this.rest = 2;
    // it sees an attack only after a human reaction time
    const threat = dist < 130 && ((it.state === 'charge' && it.charge > 0) || (it.state === 'attack' && it.move !== null));
    this.seen = threat ? this.seen + 1 : 0;
    if (this.seen === 15 && f.state === 'free' && r() < 0.55) {
      if (it.state === 'charge') this.begin(dist < 92 ? 'strike' : 'back', 8);
      else this.begin(it.move === 'kick' ? 'low' : 'guard', 18);
    }
    if (!this.plan) {
      if (--this.rest > 0 || f.state !== 'free') return inp;
      if (dist > 150) this.begin(r() < 0.1 ? 'wait' : 'walk', 10 + Math.round(r() * 16));
      else if (dist > 106) { if (r() < 0.55) this.begin('walk', 8); else this.choose(w, me, dist); }
      else this.choose(w, me, dist);
    }
    const c = this.plan!, first = this.first;
    this.first = false;
    if (c === 'walk') { inp.x = toward; if (dist < 84) this.left = 0; }
    else if (c === 'back') inp.x = -toward;
    else if (c === 'guard') inp.guard = true;
    else if (c === 'low') { inp.guard = true; inp.down = true; }
    else if (c === 'heavy') { if (first) inp.press = 'heavy'; inp.heavy = this.left > 1; }
    else if (c !== 'wait' && first) inp.press = c;
    else if (c === 'wait') inp.x = dist < 80 ? -toward : 0;
    if (--this.left <= 0) {
      // still expecting a strike from in close: keep the hands up
      if ((c === 'guard' || c === 'low') && dist < 115 && r() < 0.5 && this.model.predict(context(w, 1 - me))[c === 'low' ? 1 : 0] > 0.4) { this.left = 14; return inp; }
      this.plan = null;
      this.rest = c === 'walk' ? 0 : Math.round(8 + r() * 22);
    }
    return inp;
  }
}
