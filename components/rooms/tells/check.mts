import assert from 'node:assert/strict';
// @ts-expect-error the installed @types/node predates registerHooks
import { registerHooks } from 'node:module';
import type { Ctx, Input, World } from './logic';
registerHooks({ resolve: (spec: string, ctx: unknown, next: (s: string, c: unknown) => unknown) => next(/^\.\/[\w-]+$/.test(spec) ? `${spec}.ts` : spec, ctx) });
const { ACTS, Brain, MOVES, Model, idleInput, newWorld, readout, rng, step } = await import('./logic');

/** Stand the two close, give each an input schedule, and report what happened. */
function duel(a: (t: number) => Partial<Input>, b: (t: number) => Partial<Input>, frames = 90) {
  const w = newWorld(), seen: string[] = [];
  w.f[0].x = -30; w.f[1].x = 30;
  for (let t = 0; t < frames; t++) {
    step(w, { ...idleInput(), ...a(t) }, { ...idleInput(), ...b(t) });
    for (const e of w.ev) if (e.type !== 'act' && e.type !== 'swing' && e.type !== 'land') seen.push(`${e.type}${e.who}`);
  }
  return { w, seen };
}
const press = (p: Input['press'], at = 0) => (t: number) => (t === at ? { press: p } : {});
const hold = (extra: Partial<Input> = {}) => () => ({ guard: true, ...extra });
const none = () => ({});

let r = duel(press('strike'), press('throw'));
assert.deepEqual(r.seen, ['hit0'], 'strike beats throw'); assert.equal(r.w.f[1].hp, 100 - MOVES.jab.dmg);
r = duel(press('strike', 30), hold());
assert.deepEqual(r.seen, ['block1'], 'guard beats strike'); assert.equal(r.w.f[1].hp, 100);
r = duel(press('throw', 30), hold());
assert.deepEqual(r.seen, ['grab0', 'slam0'], 'throw beats guard'); assert.equal(r.w.f[1].hp, 100 - MOVES.throw.dmg);
assert.deepEqual(duel(press('kick', 30), hold()).seen, ['hit0'], 'low beats standing guard');
assert.deepEqual(duel(press('kick', 30), hold({ down: true })).seen, ['block1'], 'low guard stops the kick');
assert.deepEqual(duel(press('strike', 10), (t) => ({ guard: t >= 11 })).seen, ['parry1'], 'a timed guard parries');
assert.deepEqual(duel((t) => ({ press: t === 30 ? 'heavy' : null, heavy: t >= 30 && t < 80 }), hold(), 120).seen, ['break0'], 'a charged heavy breaks guard');
assert.deepEqual(duel((t) => ({ press: t === 30 ? 'heavy' : null }), hold(), 120).seen, ['block1'], 'a tapped heavy is blocked');
r = duel((t) => ({ press: t === 0 || t === 16 || t === 34 ? 'strike' : null }), none, 60);
assert.deepEqual(r.seen, ['hit0', 'hit0', 'hit0'], 'three hit string');
assert.deepEqual(duel(press('throw'), press('hop')).seen, [], 'a hop clears a throw');

/* The learner, judged on the guesses it made before seeing each move. */
const c = (a: number, b: number): Ctx => ({ near: 0, a, b, out: 'none', adv: 0 });
function play(next: (i: number) => number, moves: number) {
  const m = new Model(); let a = -1, b = -1;
  const hits: boolean[] = [];
  for (let i = 0; i < moves; i++) { const act = next(i); hits.push(m.learn(c(a, b), act)); b = a; a = act; }
  return { m, rate: (from: number) => hits.slice(from).filter(Boolean).length / (moves - from) };
}
const habit = [0, 0, 3, 4, 1];
const h = play((i) => habit[i % habit.length], 40);
assert.ok(h.rate(0) > 0.6, `habitual player guessed ${h.rate(0)}`);
let total = 0;
for (let seed = 1; seed <= 20; seed++) { const rand = rng(seed); total += play(() => Math.floor(rand() * ACTS.length), 300).rate(0); }
assert.ok(Math.abs(total / 20 - 1 / 6) < 0.05, `random player guessed ${total / 20}`);
assert.match(readout(h.m.log).at(-1)!, /It guessed \d+% of your moves \(\d+ of 40\)\. Chance would be 17%\./);
assert.match(readout(h.m.log.slice(0, 3))[0], /Too few/);
const copy = new Model(); assert.ok(copy.load(JSON.parse(JSON.stringify(h.m.save())))); assert.deepEqual([...copy.predict(c(0, 0))], [...h.m.predict(c(0, 0))]);
assert.equal(copy.load({ v: 1, t: 'x' }), false);

/* Two brains fight: same seed, same fight; and rounds end. */
function bout(seed: number) {
  const w: World = newWorld(), x = new Brain(new Model(), seed), y = new Brain(new Model(), seed + 1), tally: Record<string, number> = {};
  while (!w.over) { step(w, x.think(w, 0), y.think(w, 1)); for (const e of w.ev) tally[e.type] = (tally[e.type] ?? 0) + 1; }
  return { state: `${w.frame} ${w.f[0].hp} ${w.f[1].hp} ${w.f[0].x.toFixed(3)}`, tally };
}
assert.equal(bout(7).state, bout(7).state, 'deterministic with a seed');
for (let s = 1; s <= 5; s++) console.log(bout(s * 11).state, JSON.stringify(bout(s * 11).tally));
console.log('ok tells');
