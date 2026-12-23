import assert from 'node:assert/strict';
import type { State } from './logic';

// Node needs the .ts extension and tsc refuses it, so the path is typed separately.
const { GROOVES, decode, encode, hitTime, offsetMs, stepSeconds, swingSeconds }: typeof import('./logic') = await import('./logic.ts' as string);

assert.equal(swingSeconds(1, 50, 120), 0, '50% is straight');
const dur = stepSeconds(120);
assert(Math.abs((dur + swingSeconds(1, 200 / 3, 120)) / (2 * dur) - 2 / 3) < 1e-9, '66.7% puts the offbeat at two thirds');
assert.equal(swingSeconds(2, 70, 120), 0, 'downbeats never swing');

for (const g of GROOVES) {
  const s: State = g.state();
  s.chain = [0, 1, 0, 2];
  assert.deepEqual(decode(encode(s)), s, `${g.name} round trips`);
  for (let p = 0; p < 4; p++) for (let v = 0; v < 5; v++) for (let i = 0; i < 16; i++) {
    assert.equal(offsetMs(s, p, v, i, false), 0);
    assert.equal(offsetMs(s, p, v, i, true), offsetMs(s, p, v, i, true), 'human repeats');
    assert(hitTime(0, i, s.tempo, offsetMs(s, p, v, i, true)) >= 0, 'never negative');
  }
}
assert.equal(hitTime(0, 0, 120, -40), 0);
for (const junk of ['', 'nonsense', btoa('[1,2]'), btoa('null')]) assert.equal(decode(junk), null);
console.log('offbeat: ok');
