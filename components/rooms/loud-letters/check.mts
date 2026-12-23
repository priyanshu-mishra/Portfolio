import assert from 'node:assert/strict';
// @ts-expect-error the installed @types/node predates registerHooks
import { registerHooks } from 'node:module';
registerHooks({ resolve: (spec: string, ctx: unknown, next: (s: string, c: unknown) => unknown) => next(/^\.\/[\w-]+$/.test(spec) ? `${spec}.ts` : spec, ctx) });
const { BEHAVIOURS, LOOPS, THEMES, START, contrast, fromHash, surprise, toHash } = await import('./logic');
const { FX, breathe } = await import('./fx');

// the link restores everything, exactly
let n = 1;
const rand = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
let s = { ...START, text: 'two words & a #\nsecond “line” + 100%' };
for (let i = 0; i < 2000; i++) {
  s = surprise(s, rand);
  s.format = i % 5;
  assert.deepEqual(fromHash(toHash(s)), s);
  assert.ok(contrast(THEMES[s.theme].paper, THEMES[s.theme].ink) >= 4.5, `contrast in ${THEMES[s.theme].name}`);
}
assert.deepEqual(fromHash(''), START);
assert.equal(fromHash('#b=99&m=nonsense&r=-3').b, BEHAVIOURS.length - 1);
assert.equal(fromHash('#m=nonsense').amount, START.amount);

// loops close: the picture at u and at u + 1 is the same, with a square standing in for each letter
const square = () => ({ loops: [Float32Array.from([0.05, -0.7, 0.55, -0.7, 0.55, 0, 0.05, 0])], adv: 0.6, box: [0.05, -0.7, 0.55, 0] as [number, number, number, number], inside: (x: number, y: number) => x > 0.05 && x < 0.55 && y > -0.7 && y < 0, fill: Float32Array.from([0.1, -0.5, 0.3, -0.3, 0.5, -0.1]), seed: 3, cache: {} });
const letters = () => [0, 1, 2, 3].map((i) => ({ g: square(), ch: 'o', i, line: i >> 1, x: 100 + (i % 2) * 130, y: 300 + (i >> 1) * 200, s: 200, sy: 1, axes: '' }));
const flat = (u: number, b: number) => FX[b]({ W: 800, H: 700, u, amt: 0.7, m: 1, ptr: null, letters: letters(), grabs: [] })
  .flatMap((d) => (d.k === 'poly' ? d.p.flatMap((p) => [...p]) : [...d.d]));
BEHAVIOURS.forEach((name, b) => {
  if (!LOOPS[b]) return;
  for (const u of [0, 0.37]) {
    const a = flat(u, b), z = flat(u + 1, b);
    assert.ok(a.length > 0, name);
    assert.equal(a.length, z.length, `${name} has the same pieces`);
    // order can swap where two depths tie, so compare as sorted sets
    const [p, q] = [a, z].map((v) => [...v].sort((x, y) => x - y));
    p.forEach((v, i) => assert.ok(Math.abs(v - q[i]) < 0.05, `${name} closes at u=${u}: ${v} against ${q[i]}`));
  }
});
for (let i = 0; i < 5; i++) breathe(i, 0.2, 0.7, 0).forEach((v, k) => assert.ok(Math.abs(v - breathe(i, 1.2, 0.7, 0)[k]) < 1e-9));

console.log('loud-letters: link round trip, contrast and loops all good');
