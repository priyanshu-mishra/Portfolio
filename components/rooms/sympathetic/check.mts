import assert from 'node:assert/strict';

// Node needs the .ts extension and tsc refuses it, so the path is typed separately.
const { BASE_HZ, PLAYED, TUNINGS, coupling, frequencies, pluck, ratioName }: typeof import('./model') = await import('./model.ts' as string);

const f = 200;
assert(coupling(f, f) > coupling(f, f / 2), 'unison beats the octave');
assert(coupling(f, f / 2) > coupling(f, f * 45 / 32), 'octave beats a tritone');
assert(coupling(f, f * 2 / 3) > coupling(f, f * 32 / 45), 'fifth beats a tritone');
assert(coupling(f, f) > coupling(f, f * 2 / 3));

for (const t of TUNINGS) {
  assert.equal(t.ratios.length, 7);
  t.ratios.forEach((r, i) => assert(r >= 1 && r < 2 && (i === 0 || r > t.ratios[i - 1]), `${t.id} ascends inside an octave`));
  assert.equal(frequencies(t.id)[0], BASE_HZ);
}

const hits = pluck(frequencies('bilawal'), 0, 0.8, 1, 1);
assert(hits.some((x) => x.i >= PLAYED * 8), 'sympathetic strings answer');
assert(!pluck(frequencies('bilawal'), 0, 0.8, 1, 0).some((x) => x.add), 'no sympathy, no answer');
assert.equal(ratioName(300, 200), '3:2');
assert.equal(ratioName(100, 200), '2:1');
console.log('sympathetic: ok');
