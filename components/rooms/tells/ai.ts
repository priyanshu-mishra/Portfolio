/** The opponent: a model of what you do next, a chooser that answers it, and a report in plain words. */
import { A, ACTS, CANCEL, CHAIN, MOVES, STYLES, type Fam, type MoveId } from './data';
import { context, idleInput, rng, tuned, type Ctx, type Input, type Press, type World } from './logic';

const N = ACTS.length, ALPHA = 0.2;
const ORDERS: ((c: Ctx) => string)[] = [
  () => '',
  (c) => `${c.a}`,
  (c) => `${c.a},${c.b}`,
  (c) => `${c.last}|${c.out}`,
  (c) => `${c.near}|${c.adv}`,
  (c) => `${c.near}|${c.a}|${c.out}|${c.adv}`,
];
export interface Saved { v: 2; t: [string, number[]][]; s: number[] }
export interface Seen { c: Ctx; act: number; move: MoveId | null; hit: boolean }

/** A back-off context model, each order weighted by how well it has predicted. */
export class Model {
  private tables = new Map<string, number[]>();
  private score = ORDERS.map(() => 0);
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
  learn(c: Ctx, act: number, move: MoveId | null = null): boolean {
    const g = this.guess(c), hit = g.sure > 1e-9 && g.act === act;
    for (let o = 0; o < ORDERS.length; o++) {
      this.score[o] = this.score[o] * 0.95 + Math.log(this.dist(o, c, act));
      const key = o + ':' + ORDERS[o](c);
      let row = this.tables.get(key);
      if (!row) this.tables.set(key, (row = new Array<number>(N).fill(0)));
      for (let i = 0; i < N; i++) row[i] *= 0.95; // old habits fade, so changing yours works
      row[act] += 1;
    }
    this.log.push({ c: { ...c }, act, move, hit });
    if (this.log.length > 4000) this.log.splice(0, 1000);
    return hit;
  }
  save(): Saved { return { v: 2, t: [...this.tables], s: [...this.score] }; }
  load(d: unknown) {
    const x = d as Saved;
    if (x?.v !== 2 || !Array.isArray(x.t) || x.s?.length !== ORDERS.length || !x.s.every(Number.isFinite)) return false;
    this.tables = new Map(x.t.filter((e) => Array.isArray(e?.[1]) && e[1].length === N && e[1].every(Number.isFinite)));
    this.score = [...x.s];
    return true;
  }
  reset() { this.tables.clear(); this.score.fill(0); this.log.length = 0; }
}

/* ---------- answers ---------- */

type Choice = MoveId | 'guard' | 'lowGuard' | 'parry' | 'slip' | 'duck' | 'step' | 'back' | 'wait';
/** How good each answer is against each of your eight kinds of action.
 *  order: straight, power, low, high/body kick, knee or elbow, grab, guard, evade */
const PAYOFF: [Choice, string, number[]][] = [
  ['jab',       'a jab',                [0.2, 0.9, 0.7, 0.8, 0.6, 1.4, -0.6, -0.4]],
  ['cross',     'a cross',              [-0.3, 0.6, 1.4, 0.6, 0.2, 1.3, -0.5, -0.2]],
  ['hook',      'a hook',               [-0.8, -0.2, 0.9, 0.2, -0.3, 0.8, -0.3, 1.5]],
  ['uppercut',  'an uppercut',          [-0.9, -0.3, 0.2, -0.4, -0.2, 1.4, 0, 1.3]],
  ['bodyHook',  'a body hook',          [0.5, 0.6, 0, -0.5, 0, 0.3, 0.2, 0.9]],
  ['overhand',  'an overhand',          [-1.4, -0.9, 0.4, -0.6, -1, -0.4, 0.7, 0.3]],
  ['lowKick',   'a low kick',           [-0.3, 0.2, -0.2, -0.6, 0.4, 0.2, 1.2, 0.8]],
  ['bodyKick',  'a body kick',          [0.1, 0.7, 0, -0.2, 0.9, 0.7, -0.1, 0.9]],
  ['highKick',  'a high kick',          [-0.8, -0.1, 0.8, -0.6, -0.4, -0.3, -0.4, 0]],
  ['teep',      'a front kick',         [-0.2, 1.3, 0.3, 0.6, 1.4, 1.2, -0.3, -0.8]],
  ['knee',      'a knee',               [-0.4, -0.2, 0, -0.4, 0.2, 1.3, 0.2, 0.9]],
  ['spinKick',  'a spinning back kick', [-1.2, -0.7, -0.4, -0.8, 0, 0.2, 0.6, -0.6]],
  ['sweep',     'a sweep',              [-0.8, 0.4, -0.5, 0.6, -0.4, -0.3, 0.8, -0.2]],
  ['clinch',    'a clinch',             [-1.3, -0.8, -0.3, 0, -0.9, 0, 1.7, -0.2]],
  ['hipThrow',  'a throw',              [-1.5, -1, -0.3, 0.2, -1.1, 0, 2, -0.5]],
  ['takedown',  'a takedown',           [-0.3, 0.9, -0.6, 1, -1.5, -0.4, 1.2, 0.2]],
  ['guard',     'a high guard',         [1.3, 1, -1.8, 0.8, 0.5, -1.8, -0.4, -0.2]],
  ['lowGuard',  'a low guard',          [0.2, -0.3, 1.9, 0.2, -1.3, -1.6, -0.4, -0.2]],
  ['parry',     'a parry',              [1.2, 1, -0.4, 0.6, 0.4, -1.7, -0.7, -0.4]],
  ['slip',      'slipping its head',    [1.6, 0.4, -1.2, -0.2, -0.3, -1.1, -0.5, -0.3]],
  ['duck',      'ducking under',        [0.9, 0.3, -1.1, 0.2, -1.5, 1.1, -0.5, -0.2]],
  ['step',      'a sidestep',           [1.2, -0.8, -0.4, 0.3, 0.2, 0.3, -0.4, -0.2]],
  ['back',      'stepping out',         [0.4, 0.7, 0.6, -0.2, 0.9, 1, -0.5, -0.3]],
  ['wait',      'waiting',              [-0.5, -0.4, -0.4, -0.4, -0.3, -0.5, 0, 0.1]],
];

export interface Level { id: 'easy' | 'fair' | 'sharp'; name: string; react: number; read: number; learn: number; chain: number; pace: number }
export const LEVELS: Level[] = [
  { id: 'easy', name: 'Gentle', react: 24, read: 0.3, learn: 0.35, chain: 0.25, pace: 30 },
  { id: 'fair', name: 'Even', react: 16, read: 0.6, learn: 0.8, chain: 0.55, pace: 14 },
  { id: 'sharp', name: 'Sharp', react: 11, read: 0.82, learn: 1.2, chain: 0.8, pace: 7 },
];

export class Brain {
  private rand: () => number;
  private plan: Choice | 'walk' | null = null;
  private left = 0;
  private rest = 30;
  private seen = 0;
  private first = false;
  private inp = idleInput();
  private weights = new Float64Array(PAYOFF.length);
  private lastT = -1;
  private expect = { act: 0, sure: 0 };
  /** mirror: fights the way the model says you would, instead of countering you */
  mirror = false;
  model: Model;
  level: Level;
  constructor(model: Model, seed: number, level: Level = LEVELS[1]) { this.model = model; this.level = level; this.rand = rng(seed); }

  private begin(c: Choice | 'walk', frames: number) { this.plan = c; this.left = frames; this.first = true; }

  private choose(w: World, me: number, dist: number) {
    const f = w.f[me], you = 1 - me, p = this.model.predict(context(w, you)), style = STYLES[f.style], r = this.rand;
    let top = 0; for (const v of p) top = Math.max(top, v);
    // mirror: draw what you would do, then pick among its own moves of that kind
    let kind = -1;
    if (this.mirror) { let u = r(); kind = 0; while (kind < N - 1 && (u -= p[kind]) > 0) kind++; }
    const sharp = 0.5 + 6 * this.level.learn * Math.max(0, top - 1 / N);
    let sum = 0;
    for (let k = 0; k < PAYOFF.length; k++) {
      const [c, , row] = PAYOFF[k];
      const m = c in MOVES ? MOVES[c as MoveId] : null;
      let v = 0;
      if (m) {
        const t = tuned(f, m);
        if (dist < t.reach + 26 && f.stam >= m.stam * 0.8) v = style.taste[m.fam as Fam] * (m.startup > 14 ? 0.35 : 1) * (dist > t.reach - 4 ? 0.3 : 1) * (m.fam === 'grab' ? 0.55 : 1);
      } else v = c === 'wait' ? 0.6 : c === 'back' ? (f.stam < 30 ? 2.5 : 0.35) : c === 'parry' ? 0.25 : c === 'step' || c === 'duck' ? 0.3 : c === 'slip' ? 0.4 * style.slip : 0.7;
      if (this.mirror) v *= (m ? m.act : c === 'guard' || c === 'lowGuard' || c === 'parry' ? A.guard : A.evade) === kind ? 1 : 0.02;
      else if (v > 0) { let u = 0; for (let i = 0; i < N; i++) u += p[i] * row[i]; v *= Math.exp(sharp * u); }
      this.weights[k] = v; sum += v;
    }
    let u = r() * sum, i = 0;
    while (i < PAYOFF.length - 1 && (u -= this.weights[i]) > 0) i++;
    const c = sum > 0 ? PAYOFF[i][0] : 'back';
    const frames = c === 'guard' || c === 'lowGuard' || c === 'duck' ? 16 + r() * 18 : c === 'back' ? 12 + r() * 16 : c === 'wait' ? 6 + r() * 14 : 2;
    this.begin(c, Math.round(frames));
  }

  think(w: World, me: number): Input {
    const f = w.f[me], it = w.f[1 - me], dist = Math.abs(it.x - f.x), toward = it.x >= f.x ? 1 : -1, r = this.rand, L = this.level;
    const inp = this.inp;
    inp.x = 0; inp.up = false; inp.down = false; inp.guard = false; inp.power = false; inp.press = null; inp.move = null;
    if (w.over) return inp;
    const press = (p: Press) => { inp.press = p; };
    switch (f.state) {
      case 'clinch':
        if (!f.move && f.t % 14 === 9) { const u = r(); inp.move = u < 0.5 ? 'clinchKnee' : u < 0.74 ? 'clinchElbow' : u < 0.8 + 0.1 * STYLES[f.style].taste.grab ? (r() < 0.5 ? 'hipThrow' : 'trip') : null; }
        return inp;
      case 'held':
        inp.guard = true;
        if (it.move && it.t !== this.lastT && it.t - it.dur === 16) { this.lastT = it.t; if (r() < L.read * 0.6) press('grab'); }
        if (f.t > 40 && f.stam > 12 && r() < 0.5) inp.x = -toward;
        return inp;
      case 'top':
        if (!f.move && f.t % 20 === 12) { const u = r(); if (u < 0.6) inp.move = 'groundShot'; else if (u < 0.82) inp.move = 'groundHold'; else press('kick'); }
        return inp;
      case 'under':
        inp.guard = true;
        if (!f.move && f.t % 18 === 4) { if (it.move && r() < L.read * 0.55) press('grab'); else if (!it.move && r() < 0.3) inp.move = 'upKick'; }
        return inp;
      case 'down':
        if (f.t === 36) { const u = r(); if (u < 0.3) inp.x = -toward; else if (u < 0.6) press('punch'); }
        return inp;
      case 'block':
        inp.guard = true; inp.down = f.low; this.rest = 0; return inp;
      case 'attack': {
        // keep a string going when a strike touches
        const m = MOVES[f.move!], t = tuned(f, m);
        if (f.touched && f.t === t.startup + 1 && r() < L.chain) {
          const next = CANCEL[f.move!];
          if (next) { const id = r() < 0.6 ? (r() < 0.6 ? CHAIN[f.move!]?.punch : CHAIN[f.move!]?.kick) ?? next[0] : next[Math.floor(r() * next.length)]; inp.move = id; }
        }
        return inp;
      }
      case 'stun': case 'stagger': case 'parried': case 'getup': case 'roll': case 'thrown': case 'throwing':
        this.plan = null; this.rest = Math.round(r() * 6); this.seen = 0; return inp;
    }
    // it sees an attack only after a reaction time, and reads its height only some of the time
    const m = it.state === 'attack' && it.move ? MOVES[it.move] : null;
    const threat = m !== null && dist < tuned(it, m).reach + 20;
    // a habit is recognised sooner: this is what the learning buys it
    if (it.state === 'free' && w.frame % 4 === 0) this.expect = this.model.guess(context(w, 1 - me));
    const known = m && m.act === this.expect.act ? Math.min(1, this.expect.sure * L.learn) : 0;
    const react = Math.max(3, Math.round(L.react - known * 12));
    this.seen = threat ? this.seen + 1 : 0;
    if (threat && this.seen === Math.max(1, Math.min(react, tuned(it, m).startup - 1)) && (f.state === 'free' || f.state === 'slip')) {
      // fast hits are anticipated, not seen
      const chance = (tuned(it, m).startup > react ? L.read : L.read * 0.45) + known * 0.5;
      if (r() < chance) {
        const u = r();
        if (m.height === 'grab') { if (m.id === 'takedown') this.begin(u < 0.5 ? 'lowGuard' : 'knee', 16); else this.begin(u < 0.5 ? 'jab' : u < 0.75 ? 'duck' : 'back', 10); }
        else if (m.height === 'low') this.begin('lowGuard', 18);
        else if (m.height === 'high') this.begin(u < 0.45 ? 'guard' : u < 0.45 + 0.2 * STYLES[f.style].slip ? 'slip' : u < 0.85 ? 'duck' : 'parry', 16);
        else this.begin(u < 0.65 ? 'guard' : u < 0.8 && m.line ? 'step' : u < 0.9 ? 'parry' : 'back', 18);
      }
    }
    // a whiff close by is punished
    if (it.state === 'attack' && !it.touched && m && it.t > tuned(it, m).startup + m.active && it.dur - it.t > 9 && !this.first && f.state === 'free' && this.plan !== 'cross' && r() < L.read * 0.12) {
      if (dist < 104) this.begin(dist < 90 && r() < 0.5 ? 'jab' : 'cross', 2); else if (dist < 120) this.begin('bodyKick', 2);
    }
    if (!this.plan) {
      if (--this.rest > 0 || f.state !== 'free') return inp;
      if (f.stam < 18) this.begin(dist < 130 ? 'back' : 'wait', 30);
      else if (dist > 150) { if (r() < 0.82) this.begin('walk', 8 + Math.round(r() * 14)); else if (dist < 175) this.begin(r() < 0.5 ? 'teep' : 'wait', 6); else this.begin('wait', 8); }
      else if (dist > 114 && r() < 0.5) this.begin('walk', 7);
      else this.choose(w, me, dist);
    }
    const c = this.plan!, first = this.first;
    this.first = false;
    if (c === 'walk') { inp.x = toward; if (dist < 92) this.left = 0; }
    else if (c === 'back') inp.x = -toward;
    else if (c === 'guard') inp.guard = true;
    else if (c === 'lowGuard') { inp.guard = true; inp.down = true; }
    else if (c === 'parry') { inp.guard = this.left < 8; this.left = Math.min(this.left, 10); }
    else if (c === 'duck') inp.down = true;
    else if (c === 'slip' || c === 'step') { if (first) press(c); }
    else if (c !== 'wait') { if (first) inp.move = c; }
    if (--this.left <= 0) { this.plan = null; this.rest = c === 'walk' ? 0 : Math.round(r() * L.pace); }
    return inp;
  }
}

/* ---------- the report ---------- */

const DID = ['jab or cross', 'swing a hook or power punch', 'kick low', 'kick to the body or head', 'use a knee or elbow', 'grab', 'guard', 'move your head or feet'];
const VERB = ['jabbing or crossing', 'swinging power punches', 'kicking low', 'kicking high or to the body', 'kneeing and elbowing', 'grabbing', 'guarding', 'moving away'];
export interface Habit { noticed: string; counter: string; exploit: string }

/** The answer it rates highest against an action, and what of yours that answer is weakest to. */
export function answerTo(act: number) {
  let best = PAYOFF[0];
  for (const row of PAYOFF) if (row[2][act] > best[2][act]) best = row;
  let weak = 0;
  for (let i = 1; i < N; i++) if (best[2][i] < best[2][weak]) weak = i;
  return { counter: best[1], weak };
}

/** Plain sentences counted from the log. Nothing is said that was not counted. */
export function readout(log: Seen[]): { habits: Habit[]; score: string; note: string } {
  if (log.length < 8) return { habits: [], score: '', note: `It saw ${log.length} ${log.length === 1 ? 'move' : 'moves'} from you. Too few to say anything.` };
  const after: [string, (s: Seen) => boolean][] = [];
  const names = new Set(log.map((s) => s.c.last).filter(Boolean) as MoveId[]);
  for (const id of names) {
    const n = MOVES[id].name.toLowerCase();
    after.push([`After a blocked ${n}`, (s) => s.c.last === id && s.c.out === 'blocked']);
    after.push([`After landing a ${n}`, (s) => s.c.last === id && s.c.out === 'landed']);
    after.push([`After a missed ${n}`, (s) => s.c.last === id && s.c.out === 'missed']);
  }
  after.push(
    ['After taking a hit', (s) => s.c.out === 'hurt'], ['After blocking', (s) => s.c.out === 'held'],
    ['After a punch', (s) => s.c.a === A.straight || s.c.a === A.power], ['After a kick', (s) => s.c.a === A.low || s.c.a === A.high],
    ['Up close', (s) => s.c.near === 0], ['Just out of reach', (s) => s.c.near === 1],
  );
  const found: { score: number; act: number; text: string }[] = [];
  for (const [name, is] of after) {
    const rows = log.filter(is);
    if (rows.length < 5) continue;
    const n = new Array<number>(N).fill(0);
    for (const r of rows) n[r.act]++;
    const act = n.indexOf(Math.max(...n)), share = n[act] / rows.length;
    if (share >= 0.4) found.push({ act, score: (share - 1 / N) * Math.sqrt(rows.length), text: `${name} you ${DID[act]} ${Math.round(share * 10)} times in 10 (${n[act]} of ${rows.length}).` });
  }
  found.sort((a, b) => b.score - a.score);
  const habits: Habit[] = [], acts = new Set<number>();
  for (const f of found) {
    if (habits.length === 3) break;
    if (acts.has(f.act)) continue;
    acts.add(f.act);
    const a = answerTo(f.act);
    habits.push({ noticed: f.text, counter: `It now leans on ${a.counter}.`, exploit: `Show the habit, then try ${VERB[a.weak]}.` });
  }
  const hits = log.filter((s) => s.hit).length;
  return { habits, note: habits.length ? '' : 'No habit stood out: nothing you did was lopsided enough to report.', score: `It guessed ${Math.round((100 * hits) / log.length)}% of your moves (${hits} of ${log.length}). Chance would be ${Math.round(100 / N)}%.` };
}
