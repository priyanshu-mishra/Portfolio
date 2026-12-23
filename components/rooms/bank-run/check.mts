import assert from 'node:assert/strict';
import type { State, Level } from './logic';

// Node needs the .ts extension and tsc refuses it, so the path is typed separately.
const { LEVELS, actions, act, start, run, step, over, solve, search, seeded, generate, standing, won, shadow, verdict }: typeof import('./logic') = await import('./logic.ts' as string);

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const levels: Level[] = [...LEVELS, ...Array.from({ length: 12 }, (_, i) => seeded(i + 1))];

for (const level of levels) {
  const s = start(level);
  // losable: doing nothing loses
  assert.ok(!won(run(s), level.goal), `${level.id} is won by doing nothing`);
  // winnable: a solver finds a game, and replaying it wins
  const moves = solve(s, level.goal);
  assert.ok(moves, `${level.id} cannot be won`);
  assert.ok(won(run(s, moves), level.goal), `${level.id} solution does not replay`);
  // conservation: what lenders lost is exactly what was not recovered, and it all left their capital
  for (const end of [run(s), run(s, moves)]) {
    assert.ok(near(end.losses, end.unrecovered), `${level.id} losses`);
    const gone = s.banks.reduce((n, b, i) => n + b.capital - end.banks[i].capital, 0);
    assert.ok(near(gone, end.losses), `${level.id} capital`);
  }
}

// monotonic: adding capital to any bank never makes more banks fail
for (let seed = 1; seed <= 300; seed++) {
  const level = generate(seed), idle = standing(run(start(level)));
  for (let i = 0; i < level.banks.length; i++) for (const extra of [2, 7, 30]) {
    const s = start(level); s.banks[i].capital += extra;
    assert.ok(standing(run(s)) >= idle, `seed ${seed}: capital at bank ${i} caused failures`);
  }
}

// deterministic by seed
assert.deepEqual(seeded(42), seeded(42));
assert.deepEqual(run(start(generate(7))), run(start(generate(7))));

// the shadow is the real model: with nothing done, it names exactly the banks that fall with that one
const a = start(LEVELS[2]);
assert.equal(shadow(a, 0).length, a.banks.length - 1 - standing(run(a)));

// the verdict is computed and says something
assert.match(verdict(a, run(a), [], LEVELS[2].goal), /Closing Mallow early/);
const b = start(LEVELS[0]);
assert.match(verdict(b, run(b), [], LEVELS[0].goal), /A winning game starts by lending to Dunlin/);
assert.ok(search(a, 1).standing > standing(run(a)));

// a game always ends
const g: State = start(LEVELS[4]);
for (const action of actions(g)) act(g, action);
for (let k = 0; k < 40 && !over(g); k++) step(g);
assert.ok(over(g));

console.log(`bank run: ${levels.length} levels winnable and losable, losses conserved, capital monotonic`);
