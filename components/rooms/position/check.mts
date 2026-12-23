import assert from 'node:assert/strict';
// @ts-expect-error the installed @types/node predates registerHooks
import { registerHooks } from 'node:module';
// The app's imports have no extension (tsc wants it so); this lets plain Node resolve them.
registerHooks({ resolve: (spec: string, ctx: unknown, next: (s: string, c: unknown) => unknown) => next(/^\.\/[\w-]+$/.test(spec) ? `${spec}.ts` : spec, ctx) });
const { EDGES, NODES, movesFrom } = await import('./graph');
const { newGame, odds, options, play, replay } = await import('./game');
const { POSES } = await import('./figure');
import type { Game } from './game';

const ids = new Set(NODES.map((n) => n.id));
for (const n of NODES) assert.ok(POSES[n.id], `pose for ${n.id}`);
for (const e of EDGES) {
  assert.ok(ids.has(e.from) && ids.has(e.to) && (!e.fail || ids.has(e.fail[0])), `edge joins real positions: ${e.name}`);
  for (const en of [0, 100]) for (const them of [0, 100]) for (const g of [0, 3]) for (const h of [0, 3]) {
    const p = odds(e, en, them, g, h); assert.ok(p >= 0.05 && p <= 0.95);
  }
}
for (const n of NODES.filter((x) => !x.finish)) for (const s of ['a', 'b'] as const) assert.ok(movesFrom(n.id, s).length >= 2, `2 exits: ${n.id} ${s}`);
const seen = new Set(['standing']);
for (let i = 0; i < NODES.length; i++) for (const e of EDGES) if (seen.has(e.from)) seen.add(e.to);
assert.equal(seen.size, NODES.length, 'everything, finishes included, is reachable from standing');

let taps = 0, times = 0, won = 0;
for (let seed = 1; seed <= 400; seed++) {
  let g: Game = newGame(seed), n = 0;
  while (!g.over && n++ < 80) g = play(g, (seed + n) % options(g).length);
  assert.ok(g.over, `round ${seed} ends`);
  assert.deepEqual(replay(seed, g.choices), g, 'same seed and choices replay the same round');
  if (g.over.by === 'tap') taps++; else times++;
  if (g.over.winner === 0) won++;
}
assert.ok(taps > 40 && times > 40, 'both endings happen');
console.log(`ok: ${NODES.length} positions, ${EDGES.length} transitions, ${taps} taps, ${times} on time, ${won} wins`);
