import assert from 'node:assert/strict';
// @ts-expect-error the installed @types/node predates registerHooks
import { registerHooks } from 'node:module';
import type { Ctx, Input, World } from './logic';
import type { MoveId, StyleId } from './data';
registerHooks({ resolve: (spec: string, ctx: unknown, next: (s: string, c: unknown) => unknown) => next(/^\.\/[\w-]+$/.test(spec) ? `${spec}.ts` : spec, ctx) });
const { ACTS, CANCEL, MOVE_LIST, STYLE_IDS } = await import('./data');
const { BUFFER, COMBO_CAP, ROUND, idleInput, newWorld, rng, step } = await import('./logic');
const { Brain, LEVELS, Model, readout } = await import('./ai');

assert.ok(MOVE_LIST.length >= 25, `${MOVE_LIST.length} moves`);

/** Stand the two close, give each an input schedule, and report what happened. */
function duel(a: (t: number) => Partial<Input>, b: (t: number) => Partial<Input>, frames = 90, gap = 62) {
  const w = newWorld('boxer', 'boxer'), seen: string[] = [], notes: string[] = [];
  w.f[0].x = -gap / 2; w.f[1].x = gap / 2;
  for (let t = 0; t < frames; t++) {
    step(w, { ...idleInput(), ...a(t) }, { ...idleInput(), ...b(t) });
    for (const e of w.ev) if (e.type !== 'act' && e.type !== 'swing' && e.type !== 'step') { seen.push(`${e.type}${e.who}`); if (e.note) notes.push(e.note); }
  }
  return { w, seen, notes };
}
const move = (m: Input['move'], at = 0, extra: Partial<Input> = {}) => (t: number) => (t === at ? { move: m, ...extra } : {});
const press = (p: Input['press'], at = 0) => (t: number) => (t === at ? { press: p } : {});
const hold = (extra: Partial<Input> = {}) => () => ({ guard: true, ...extra });
const none = () => ({});

assert.deepEqual(duel(move('jab', 30), hold()).seen, ['block1'], 'guard stops a jab');
assert.deepEqual(duel(move('lowKick', 30), hold()).seen, ['hit0'], 'a low kick beats a standing guard');
assert.deepEqual(duel(move('lowKick', 30), hold({ down: true })).seen, ['block1'], 'low guard stops it');
assert.deepEqual(duel(move('uppercut', 30), hold({ down: true })).seen, ['hit0'], 'an uppercut beats a low guard');
assert.deepEqual(duel(move('jab', 20), () => ({ down: true })).notes, ['Ducked']);
assert.deepEqual(duel(press('slip', 20), move('jab', 20)).notes, ['Slipped']);
assert.deepEqual(duel(press('step', 20), move('cross', 18)).notes, ['Sidestepped']);
assert.deepEqual(duel(move('jab', 30), (t) => ({ guard: t >= 32 })).seen, ['parry1'], 'a timed guard parries');
assert.deepEqual(duel(move('jab'), move('hipThrow')).seen.slice(0, 1), ['hit0'], 'a strike beats a grab');
assert.ok(duel(move('hipThrow', 20), hold(), 120).seen.includes('slam0'), 'a throw beats a guard');
assert.ok(duel(move('hipThrow', 20), press('grab', 31), 120).notes.includes('Grip broken'));
assert.ok(duel(move('takedown', 20), (t) => ({ guard: t > 25, down: true }), 90, 100).notes.includes('Sprawled'));
let r = duel((t) => (t === 20 ? { move: 'takedown' as const } : t > 80 && t % 20 === 0 ? { press: 'punch' as const } : {}), none, 200, 100);
assert.equal(r.w.f[0].state, 'top'); assert.ok(r.seen.includes('hit0'), 'ground strikes land');
r = duel((t) => (t === 20 ? { move: 'clinch' as const } : t > 50 && t % 30 === 0 ? { press: 'kick' as const } : {}), none, 100);
assert.equal(r.w.f[0].state, 'clinch'); assert.ok(r.seen.includes('hit0'), 'clinch knees land');
r = duel(move('highKick', 14), move('spinKick', 10), 60, 90);
assert.ok(r.notes.includes('Counter'), 'counter hit');
// the string: mash punch and four different punches come out
r = duel((t) => (t % 6 === 0 && t < 70 ? { press: 'punch' as const } : {}), none, 90);
assert.ok(r.seen.filter((s) => s === 'hit0').length >= 3, `string ${r.seen}`);
// the buffer: a press a few frames early still comes out
r = duel((t) => (t === 0 ? { move: 'jab' as const } : t === 16 - BUFFER + 2 ? { move: 'cross' as const } : {}), none, 60, 300);
assert.equal(r.w.f[0].last, 'cross', 'buffered');

/* No infinite combos: walk every cancel route and add up the most a string can do, as the rules scale it. */
let longest = 0;
const walk = (id: MoveId, used: string[]) => {
  longest = Math.max(longest, used.length);
  assert.ok(used.length < 12, 'string too long');
  for (const n of CANCEL[id] ?? []) if (!used.includes(n)) walk(n, [...used, n]);
};
for (const m of MOVE_LIST) walk(m.id, [m.id]);
assert.ok(COMBO_CAP < 40, 'combo cap under 40% of health');

/* The learner, judged on the guesses it made before seeing each move. */
const c = (a: number, b: number): Ctx => ({ near: 0, a, b, last: '', out: 'none', adv: 0 });
function play(next: (i: number) => number, moves: number) {
  const m = new Model(); let a = -1, b = -1;
  const hits: boolean[] = [];
  for (let i = 0; i < moves; i++) { const act = next(i); hits.push(m.learn(c(a, b), act)); b = a; a = act; }
  return { m, rate: hits.filter(Boolean).length / moves };
}
const habit = [0, 0, 5, 6, 2];
const h = play((i) => habit[i % habit.length], 40);
assert.ok(h.rate > 0.55, `habitual player guessed ${h.rate}`);
let total = 0;
for (let seed = 1; seed <= 20; seed++) { const rand = rng(seed); total += play(() => Math.floor(rand() * ACTS.length), 300).rate; }
assert.ok(Math.abs(total / 20 - 1 / 8) < 0.04, `random player guessed ${total / 20}`);
const rep = readout(h.m.log);
assert.match(rep.score, /It guessed \d+% of your moves \(\d+ of 40\)\. Chance would be 13%\./);
assert.ok(rep.habits.length && /times in 10/.test(rep.habits[0].noticed));
assert.match(readout(h.m.log.slice(0, 3)).note, /Too few/);
const copy = new Model(); assert.ok(copy.load(JSON.parse(JSON.stringify(h.m.save())))); assert.deepEqual([...copy.predict(c(0, 0))], [...h.m.predict(c(0, 0))]);
assert.equal(copy.load({ v: 2, t: 'x' }), false);

/* Balance by simulation: every style against every style. */
const damage: Record<string, number> = {};
let worst = 0;
function bout(a: StyleId, b: StyleId, seed: number) {
  const w: World = newWorld(a, b), x = new Brain(new Model(), seed, LEVELS[1]), y = new Brain(new Model(), seed + 7919, LEVELS[1]);
  const string = [0, 0];
  while (!w.over) {
    step(w, x.think(w, 0), y.think(w, 1));
    for (const e of w.ev) {
      if (e.type === 'act') { (e.who ? x : y).model.learn(e.ctx!, e.act, e.move); continue; }
      if (e.dmg) { const k = e.move ?? 'inside'; damage[k] = (damage[k] ?? 0) + e.dmg; }
    }
    // the most one side takes without getting free
    for (let i = 0; i < 2; i++) { const f = w.f[i]; worst = Math.max(worst, f.comboDmg / f.max); if (string[i] < f.comboDmg) string[i] = f.comboDmg; }
  }
  return w;
}
assert.equal(JSON.stringify(bout('boxer', 'judoka', 7).f), JSON.stringify(bout('boxer', 'judoka', 7).f), 'deterministic with a seed');
for (const k of Object.keys(damage)) delete damage[k];
const wins: Record<string, number> = {}, played: Record<string, number> = {};
let frames = 0, rounds = 0, kos = 0;
const SEEDS = 14;
for (const a of STYLE_IDS) for (const b of STYLE_IDS) {
  if (a === b) continue;
  for (let s = 0; s < SEEDS; s++) {
    const w = bout(a, b, 101 + s * 17);
    rounds++; frames += w.frame; if (w.f[0].hp <= 0 || w.f[1].hp <= 0) kos++;
    played[a] = (played[a] ?? 0) + 1; played[b] = (played[b] ?? 0) + 1;
    if (w.winner < 0) { wins[a] = (wins[a] ?? 0) + 0.5; wins[b] = (wins[b] ?? 0) + 0.5; } else { const k = w.winner ? b : a; wins[k] = (wins[k] ?? 0) + 1; }
  }
}
const sum = Object.values(damage).reduce((s, v) => s + v, 0);
const share = Object.entries(damage).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / sum).toFixed(3)] as const);
const secs = frames / rounds / 60;
console.log('win rate', STYLE_IDS.map((s) => `${s} ${(wins[s] / played[s]).toFixed(2)}`).join('  '));
console.log('seconds', secs.toFixed(1), 'ko share', (kos / rounds).toFixed(2), 'worst string', worst.toFixed(2), 'longest route', longest);
console.log('damage', share.slice(0, 8).map((s) => s.join(' ')).join(', '), '| moves used', share.length);
for (const s of STYLE_IDS) assert.ok(wins[s] / played[s] <= 0.62, `${s} wins too much`);
assert.ok(share[0][1] <= 0.3, `${share[0][0]} does too much of the damage`);
assert.ok(worst < 0.4, `a string took ${worst}`);
assert.ok(secs >= 20 && secs <= 60, `rounds average ${secs}s`);
assert.ok(frames / rounds <= ROUND + 600);

/* The learner against two players built from the same moves at the same pace: only the order differs. */
const HANDICAP = 0.35;
function versus(seed: number, repeat: boolean) {
  const w = newWorld('kickboxer', 'kickboxer'), model = new Model(), brain = new Brain(model, seed, LEVELS[2]), rand = rng(seed * 3 + 1);
  const loop = ['jab', 'cross', 'lowKick', 'jab', 'bodyKick', 'teep'] as const;
  const inp = idleInput();
  // the scripted players never defend, so the opponent starts short of health to make winning mean something
  w.f[1].hp *= HANDICAP;
  let wait = 0, n = 0;
  while (!w.over) {
    const me = w.f[0], it = w.f[1], dist = Math.abs(it.x - me.x);
    inp.x = 0; inp.move = null;
    if (dist > 108) inp.x = it.x > me.x ? 1 : -1;
    else if (me.state === 'free' && --wait <= 0) { inp.move = loop[repeat ? n++ % loop.length : Math.floor(rand() * loop.length)]; wait = 14; }
    step(w, inp, brain.think(w, 1));
    for (const e of w.ev) if (e.type === 'act' && e.who === 0) model.learn(e.ctx!, e.act, e.move);
  }
  const log = model.log;
  return { margin: w.f[1].hp / (w.f[1].max * HANDICAP) - w.f[0].hp / w.f[0].max, read: log.filter((s) => s.hit).length / log.length };
}
let rm = 0, vm = 0, rr = 0, vr = 0, rw = 0, vw = 0;
const M = 30;
for (let s = 1; s <= M; s++) { const a = versus(s, true), b = versus(s, false); rm += a.margin; vm += b.margin; rr += a.read; vr += b.read; rw += +(a.margin > 0); vw += +(b.margin > 0); }
console.log(`vs repetitive: beats ${rw}/${M}, health margin ${(rm / M).toFixed(2)}, reads ${(rr / M).toFixed(2)}`);
console.log(`vs varied:     beats ${vw}/${M}, health margin ${(vm / M).toFixed(2)}, reads ${(vr / M).toFixed(2)}`);
assert.ok(rr > vr * 1.4, 'it reads a repetitive player far better');
assert.ok(rw >= vw * 1.5, `beats a repetitive player ${rw} times, a varied one ${vw}`);
console.log('ok tells');
