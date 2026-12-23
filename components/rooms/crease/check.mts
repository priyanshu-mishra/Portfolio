import assert from 'node:assert/strict';
// @ts-expect-error the installed @types/node predates registerHooks
import { registerHooks } from 'node:module';
import type { State } from './pattern';
registerHooks({ resolve: (spec: string, ctx: unknown, next: (s: string, c: unknown) => unknown) => next(/^\.\/[\w-]+$/.test(spec) ? `${spec}.ts` : spec, ctx) });
const { FLAT, IDS, build, checks, decode, encode, gridPoint, lineEdges } = await import('./pattern');
const { Solver } = await import('./solver');

for (const id of FLAT) {
  const c = checks(build(id));
  assert.ok(c.length > 0, `${id}: no inner vertices`);
  for (const v of c) assert.ok(v.maekawa && v.kawasaki, `${id}: vertex ${v.node} at ${build(id).nodes[v.node]} maekawa ${v.maekawa} kawasaki ${v.kawasaki}`);
}
// flipping one crease breaks Maekawa at its ends
assert.ok(checks(build('miura', new Set([7]))).some((v) => !v.maekawa));

// a single valley lifts both sides towards the front
{
  const m = build('own', new Set(), new Map(lineEdges(build('own'), gridPoint(4, 0), gridPoint(4, 8)).map((i) => [i, 'V'])));
  const s = new Solver(m);
  s.step(0.5, 3000);
  s.settle(1);
  const z = (p: [number, number]) => s.pos[m.nodes.findIndex((n) => n[0] === p[0] && n[1] === p[1]) * 3 + 2];
  assert.ok(z(gridPoint(0, 4)) > z(gridPoint(4, 4)) + 0.3 && z(gridPoint(8, 4)) > z(gridPoint(4, 4)) + 0.3, 'valley goes up');
}

for (const id of IDS.filter((i) => i !== 'own')) {
  const m = build(id), s = new Solver(m);
  let steps = 0;
  const t0 = performance.now();
  for (const goal of [0.5, 1, 0, 1, 0.9]) { s.step(goal, 1200); steps += 1200; }
  s.step(0.9, 4000); steps += 4000;
  const ms = performance.now() - t0, e = s.strain();
  const want = m.max * 0.9;
  let got = 0, n = 0;
  s.hingeEdge.forEach((ei, h) => {
    const k = m.edges[ei].kind;
    if (k === 'M' || k === 'V') { got += (s.theta[h] * (k === 'M' ? 1 : -1)) / want; n++; }
  });
  console.log(`${id}: nodes ${m.nodes.length}, creases ${n}, fold reached ${(got / n * 100).toFixed(0)}%, strain mean ${(e.mean * 100).toFixed(2)}% worst ${(e.max * 100).toFixed(1)}%, ${(ms / steps * 1000).toFixed(0)}us/step, dt ${s.dt.toFixed(4)}`);
  assert.ok(e.mean < 0.02 && e.max < 0.09, `${id}: strain`);
  assert.ok(got / n > 0.5, `${id}: did not fold`);
}

// Miura stays a Miura: at every fold each 2 by 2 unit cell is the same shape, to within 0.01 on a sheet 2 wide
{
  const m = build('miura'), s = new Solver(m);
  const nodeAt = (i: number, j: number) => {
    const n = m.nodes.findIndex(([x, y]) => Math.hypot(x - (-1 + (i * 1.85) / 6 + (j % 2) * 0.15), y - (-1 + j / 3)) < 1e-4);
    assert.ok(n >= 0, `miura node ${i} ${j}`);
    return n;
  };
  const cell = (i: number, j: number) => {
    const at = [0, 1, 2].flatMap((q) => [0, 1, 2].map((p) => nodeAt(i + p, j + q) * 3));
    return at.flatMap((a, k) => at.slice(0, k).map((b) => Math.hypot(s.pos[a] - s.pos[b], s.pos[a + 1] - s.pos[b + 1], s.pos[a + 2] - s.pos[b + 2])));
  };
  for (const fold of [0.25, 0.5, 0.75, 0.9]) {
    s.step(fold, 4000);
    const first = cell(0, 0);
    let worst = 0;
    for (const i of [0, 2, 4]) for (const j of [0, 2, 4]) cell(i, j).forEach((d, k) => { worst = Math.max(worst, Math.abs(d - first[k])); });
    console.log(`miura at ${fold * 100}%: unit cells differ by at most ${worst.toFixed(4)}`);
    assert.ok(worst < 0.01, `miura irregular at ${fold}`);
  }
}

for (const state of [
  { id: 'miura', fold: 0.62, flips: new Set([3, 17]), drawing: new Map() },
  { id: 'own', fold: 1, flips: new Set(), drawing: new Map([[12, 'M'], [40, 'V']]) },
] as State[]) assert.deepEqual(decode(encode(state)), state);
assert.equal(decode('#nonsense'), null);
console.log('ok');
