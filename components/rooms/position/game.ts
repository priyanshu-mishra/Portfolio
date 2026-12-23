import { flip, movesFrom, node, type Edge, type Side } from './graph';

export type Who = 0 | 1; // 0 you, 1 them
export interface Ev { who: Who; move: string; ok: boolean; pos: string; you: Side; clock: number; points: number }
export interface Game {
  seed: number; rng: number; pos: string; you: Side; clock: number; turn: number;
  energy: [number, number]; grips: [number, number]; score: [number, number];
  log: Ev[]; choices: number[]; over: null | { winner: Who | -1; by: 'tap' | 'time' };
}
export interface Option { edge: Edge | null; name: string; cost: number; chance: number } // edge null: grip and breathe

export const ROUND = 300;
export const REST = 'Grip and breathe';
const POINTS: Partial<Record<string, number>> = { takedown: 2, sweep: 2, pass: 3 };

/** mulberry32: one step, returns [value in 0..1, next state]. */
export function rand(s: number): [number, number] {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}
const draw = (g: Game) => { const [v, s] = rand(g.rng); g.rng = s; return v; };

export function odds(e: Edge, energy: number, theirEnergy: number, grips: number, theirGrips: number): number {
  const p = e.base * (0.55 + 0.6 * energy / 100) * (1.3 - 0.4 * theirEnergy / 100) + 0.07 * (grips - theirGrips);
  return Math.min(0.95, Math.max(0.05, p));
}

const sideOf = (g: Game, who: Who): Side => (who === 0 ? g.you : flip(g.you));

function option(g: Game, who: Who, e: Edge): Option {
  const o = (1 - who) as Who;
  return { edge: e, name: e.name, cost: e.cost, chance: odds(e, g.energy[who], g.energy[o], g.grips[who], g.grips[o]) };
}

/** Up to three moves, rotated by the turn so a replay offers the same ones, plus a rest. */
export function options(g: Game, who: Who = 0): Option[] {
  if (g.over) return [];
  const all = movesFrom(g.pos, sideOf(g, who));
  let s = (g.seed + g.turn * 7919 + who) | 0;
  const pool = all.slice();
  while (pool.length > 3) { const [v, n] = rand(s); s = n; pool.splice(Math.floor(v * pool.length), 1); }
  return [...pool.map((e) => option(g, who, e)), { edge: null, name: REST, cost: 0, chance: 1 }];
}

export function newGame(seed: number): Game {
  return { seed, rng: seed | 0, pos: 'standing', you: 'a', clock: ROUND, turn: 0, energy: [100, 100], grips: [0, 0], score: [0, 0], log: [], choices: [], over: null };
}

function act(g: Game, who: Who, opt: Option) {
  const o = (1 - who) as Who, e = opt.edge;
  g.clock = Math.max(0, g.clock - (6 + Math.floor(draw(g) * 9)));
  let ok = true, points = 0;
  if (!e) {
    g.energy[who] = Math.min(100, g.energy[who] + 18);
    g.grips[who] = Math.min(3, g.grips[who] + 1);
  } else {
    g.energy[who] = Math.max(0, g.energy[who] - e.cost);
    g.energy[o] = Math.max(0, g.energy[o] - Math.round(e.cost / 4)); // defending costs something too
    ok = draw(g) < opt.chance;
    const to: [string, Side] | undefined = ok ? [e.to, e.toSide] : e.fail;
    if (to) {
      const before = g.pos, moved = to[0] !== g.pos;
      g.pos = to[0];
      g.you = who === 0 ? to[1] : flip(to[1]);
      if (ok) {
        // IBJJF-style points. A sweep only scores from a guard.
        points = e.kind === 'sweep' && before === 'turtle' ? 0 : POINTS[e.kind] ?? 0;
        if (e.to === 'mount' && e.kind !== 'sweep') points += 4;
        if (e.to === 'back') points = 4;
        if (e.to === 'kob') points = 2;
        g.score[who] += points;
      }
      if (moved) g.grips = [0, 0];
    } else g.grips[who] = Math.max(0, g.grips[who] - 1);
  }
  g.log.push({ who, move: opt.name, ok, pos: g.pos, you: g.you, clock: g.clock, points });
  if (node(g.pos).finish) g.over = { winner: sideOf(g, 0) === 'a' ? 0 : 1, by: 'tap' };
  else if (g.clock === 0) g.over = { winner: g.score[0] === g.score[1] ? -1 : g.score[0] > g.score[1] ? 0 : 1, by: 'time' };
}

/** One turn: your pick, then their answer. Returns a new game. */
export function play(prev: Game, i: number): Game {
  const pick = options(prev)[i];
  if (!pick) return prev;
  const g: Game = { ...prev, energy: [...prev.energy], grips: [...prev.grips], score: [...prev.score], log: prev.log.slice(), choices: [...prev.choices, i] };
  act(g, 0, pick);
  if (!g.over) {
    const theirs = options(g, 1);
    const tired = g.energy[1] < 30;
    const w = theirs.map((o) => (o.edge ? o.chance * (o.edge.kind === 'sub' ? 1.3 : 1) : tired ? 1.2 : 0.12));
    let r = draw(g) * w.reduce((a, b) => a + b, 0), j = 0;
    while (j < w.length - 1 && (r -= w[j]) > 0) j++;
    act(g, 1, theirs[j]);
  }
  g.turn++;
  return g;
}

export const replay = (seed: number, choices: number[]) => choices.reduce(play, newGame(seed));

export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function account(g: Game): string {
  if (!g.over) return '';
  const last = [...g.log].reverse().find((e) => e.ok && e.move !== REST), at = clockText(ROUND - g.clock);
  if (g.over.by === 'tap') {
    const name = node(g.pos).name.toLowerCase();
    return g.over.winner === 0 ? `I got the tap with the ${name} at ${at}.` : `I tapped to the ${name} at ${at}.`;
  }
  const [a, b] = g.score, tail = last ? `, last move ${last.move.toLowerCase()}` : '';
  return g.over.winner === -1 ? `Five minutes, level at ${a} points each${tail}.` : `Five minutes, ${g.over.winner === 0 ? 'won' : 'lost'} ${a} to ${b} on points${tail}.`;
}


