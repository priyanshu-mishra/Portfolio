import assert from 'node:assert/strict';
// @ts-expect-error Node's type stripping needs the extension; tsc does not allow it
import { force, fromHash, KINDS, PRESETS, randomTable, rng, Sim, toHash } from './sim.ts';

const beta = 0.3;
for (const a of [-1, -0.4, 0, 0.7, 1]) {
  for (let r = 0.001; r < beta; r += 0.01) assert.ok(force(r, a, beta) < 0, 'repels inside the core');
  assert.equal(force(1, a, beta), 0);
  assert.ok(Math.abs(force(0.99999, a, beta)) < 1e-3, 'fades to zero at the edge');
  assert.equal(Math.sign(force((1 + beta) / 2, a, beta)), Math.sign(a), 'sign follows the table');
  assert.ok(Math.abs(force(beta, a, beta)) < 1e-9);
}

for (let p = 0; p < PRESETS.length; p++) {
  assert.equal(PRESETS[p].table.length, KINDS * KINDS);
  const s = { table: PRESETS[p].table, seed: 4294967295, physics: p };
  assert.deepEqual(fromHash(toHash(s)), s, 'hash round trip');
}
for (let seed = 1; seed < 50; seed++) assert.deepEqual(fromHash(toHash({ table: randomTable(seed), seed, physics: 1 }))?.table, randomTable(seed));
for (const bad of ['', '#t=zz&s=1&p=0', '#t=' + 'a'.repeat(25) + '&s=-1&p=0', '#t=' + 'a'.repeat(25) + '&s=1&p=9']) assert.equal(fromHash(bad), null);

for (const [gw, gh] of [[3, 3], [7, 5]]) {
  const sim = new Sim(gw, gh, 300), r = rng(7);
  for (let i = 0; i < 300; i++) sim.add(r() * gw, r() * gh, i % KINDS);
  for (let i = 0; i < 300; i++) {
    const brute: number[] = [];
    for (let j = 0; j < 300; j++) {
      let dx = sim.x[j] - sim.x[i], dy = sim.y[j] - sim.y[i];
      dx -= gw * Math.round(dx / gw); dy -= gh * Math.round(dy / gh);
      if (j !== i && dx * dx + dy * dy < 1) brute.push(j);
    }
    assert.deepEqual(sim.neighbours(i).sort((a: number, b: number) => a - b), brute, 'grid finds what brute force finds');
  }
}
console.log('small-rules: ok');
