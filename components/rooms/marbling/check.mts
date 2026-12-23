import assert from 'node:assert/strict';
// @ts-expect-error node needs the extension; the types come through anyway
import { MAX_HASH, PATTERNS, decode, drop, encode, forward, inverse, pattern, scaled, snap, swirl, tines, type Op, type Pt } from './logic.ts';

const area = (p: Pt[]) => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0)) / 2;
const circle = (cx: number, cy: number, r: number, n = 4000) => Array.from({ length: n }, (_, i): Pt => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
const close = (a: number, b: number, what: string, tol = 0.01) => assert.ok(Math.abs(a - b) / b < tol, `${what}: ${a} vs ${b}`);

// a drop beside a shape keeps its area; a drop inside it adds exactly the drop
const d = drop(0.1, -0.05, 0.12, 2);
for (const [cx, cy] of [[0.35, 0.1], [-0.3, -0.2], [0.1, 0.2]]) close(area(circle(cx, cy, 0.09).map((p) => forward(d, ...p))), area(circle(cx, cy, 0.09)), 'area beside');
close(area(circle(0.12, -0.04, 0.2).map((p) => forward(d, ...p))), area(circle(0.12, -0.04, 0.2)) + Math.PI * 0.12 ** 2, 'area around');

// combs and swirls keep area, and going forward then back is where you started
const moves: Op[] = [
  tines(0.02, 0, Math.PI / 2, 0.3, 0.2, 9, 0.03),
  tines(0, 0.1, 0.4, -0.25, 0.06, 41, 0.012),
  tines(0, 0, -1.2, 0.2, 0.17, 15, 0.024, 0.06, 0.3, 1),
  swirl(0.1, 0.05, 0.18, 4, 0.05),
];
for (const op of moves) {
  close(area(circle(0.08, 0.03, 0.11, 20000).map((p) => forward(op, ...p))), area(circle(0.08, 0.03, 0.11, 20000)), `area under op ${op[0]}`);
  for (const [x, y] of circle(0, 0, 0.37, 97)) {
    const [u, v] = inverse(op, ...forward(op, x, y))!;
    assert.ok(Math.hypot(u - x, v - y) < 1e-9, `op ${op[0]} does not invert at ${x},${y}`);
  }
}
for (const [x, y] of circle(0, 0, 0.31, 97)) {
  const [u, v] = inverse(d, ...forward(d, x, y))!;
  assert.ok(Math.hypot(u - x, v - y) < 1e-9, 'drop does not invert');
}
assert.equal(inverse(d, 0.11, -0.05), null, 'inside a drop is its own ink');
assert.equal(scaled(d, 0.5)[3], 0.06);

// the link
const ops = [d, ...moves].map(snap);
assert.deepEqual(decode(encode(ops)), ops);
assert.ok(encode(ops).length < 260);
for (const bad of ['', 'x', '0,1,1,-1,0', '1,0,0,0,1,0,1,1', 'z'.repeat(MAX_HASH + 1), '9,1', '<b>']) assert.deepEqual(decode(bad), [], bad.slice(0, 20));

PATTERNS.forEach((name, i) => {
  const s = pattern(i, 0.7, 0.45);
  assert.deepEqual(decode(encode(s.map((x) => x.op))), s.map((x) => x.op), name);
  console.log(`ok ${name}: ${s.length} steps, ${encode(s.map((x) => x.op)).length} characters in the link`);
});
console.log('ok areas, inverses, link');
