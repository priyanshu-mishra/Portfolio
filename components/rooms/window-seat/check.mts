import assert from 'node:assert/strict';

// Node needs the .ts extension and tsc refuses it, so the path is typed separately.
const { CHUNK, INK, INK_DIM, cabin, chunk, contrast, makeJourney, readHash, skyBody }: typeof import('./journey') = await import('./journey.ts' as string);

const a = makeJourney(1234), b = makeJourney(1234), c = makeJourney(99);
// Reading one far ahead first must not change what the other finds near the start.
b.extend(90_000); a.extend(90_000); c.extend(90_000);
assert.deepEqual(a.events, b.events, 'same seed, same line');
assert.notDeepEqual(a.events, c.events, 'another seed, another line');
for (let i = 0; i < 400; i += 7) assert.deepEqual(chunk(a, i), chunk(makeJourney(1234), i), `chunk ${i} is deterministic`);
for (let i = 0; i < 1200; i++) assert.deepEqual(chunk(a, i).right, chunk(a, i + 1).left, `chunks ${i} and ${i + 1} meet`);
assert(CHUNK > 0);

for (const j of [a, c]) for (let i = 1; i < j.events.length; i++) {
  const p = j.events[i - 1], e = j.events[i];
  assert.notEqual(e.kind, p.kind, 'no two events alike in a row');
  assert(e.start >= p.end, 'events do not overlap');
  const gap = (e.start - p.start) / 38;
  assert(gap >= 20 && gap <= 42, `an event every 20 to 40 seconds at cruising speed, got ${gap}`);
}

for (let h = 0; h <= 24; h += 0.05) {
  const wall = cabin(h);
  assert(contrast(INK, wall) >= 4.5, `ink on the wall at ${h}: ${wall}`);
  assert(contrast(INK_DIM, wall) >= 4.5, `small text on the wall at ${h}: ${wall}`);
  const s = skyBody(h);
  assert(s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 0.5);
}
assert.deepEqual(readHash('#s=42&k=1.5&h=19&w=snow'), { seed: 42, km: 1.5, hour: 19, weather: 'Snow' });
assert.deepEqual(readHash('#s=nope&w=hail'), { seed: null, km: null, hour: null, weather: null });
console.log('window seat: ok');
