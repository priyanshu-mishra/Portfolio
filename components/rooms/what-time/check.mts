import assert from 'node:assert/strict';
process.env.TZ = 'Europe/London';
// Node needs the .ts extension and tsc refuses it, so the path is typed separately.
const L: typeof import('./logic') = await import('./logic.ts' as string);

const at = (h: number, m: number, s = 0) => L.read(new Date(2026, 5, 10, h, m, s).getTime());
const cases: [number, number, string, string, string, string][] = [
  [0, 0, '0000', '1200', 'It is midnight.', 'It is midnight.'],
  [0, 1, '0001', '1201', 'It is oh zero oh one.', 'It is one minute past midnight.'],
  [9, 59, '0959', ' 959', 'It is oh nine fifty-nine.', 'It is one minute to ten in the morning.'],
  [12, 0, '1200', '1200', 'It is noon.', 'It is noon.'],
  [23, 59, '2359', '1159', 'It is twenty-three fifty-nine.', 'It is one minute to midnight.'],
  [20, 45, '2045', ' 845', 'It is twenty forty-five.', 'It is a quarter to nine in the evening.'],
];
for (const [h, m, d24, d12, s24, s12] of cases) {
  const n = at(h, m, 59);
  assert.equal(L.digits(n.h, n.m, false), d24);
  assert.equal(L.digits(n.h, n.m, true), d12);
  assert.equal(L.sentence(h, m, false), s24.replace('oh zero', 'oh zero'));
  assert.equal(L.sentence(h, m, true), s12);
  for (const c of d24) assert.equal(L.DIAL[c].length, 6);
}
assert.equal(new Set(Object.values(L.DIAL).map(String)).size, 11, 'every dial digit is different');
assert.equal(new Set('0123456789'.split('').map((c) => String(L.cells(c)))).size, 10, 'every block digit is different');

// daylight saving starts in London at 01:00 GMT on 29 March 2026
const b = Date.UTC(2026, 2, 29, 1, 0, 0);
assert.deepEqual([L.read(b - 1000).h, L.read(b - 1000).m, L.read(b - 1000).s], [0, 59, 59]);
assert.deepEqual([L.read(b).h, L.read(b).m], [2, 0]);
assert.equal(L.read(b).minute - L.read(b - 1000).minute, 1);
assert.deepEqual(L.roughPlace(2026), { lat: 40, lon: -0 });

// the sun: due south and about 50 degrees up at noon on an equinox at 40 north; east-ish in the morning
const noon = L.sun(Date.UTC(2026, 2, 20, 12, 7), 40, 0);
assert.ok(Math.abs(noon.az - Math.PI) < 0.05 && Math.abs(noon.alt - (50 * Math.PI) / 180) < 0.03);
assert.ok(L.sun(Date.UTC(2026, 2, 20, 8), 40, 0).az < Math.PI);

// gears: exact
const r = L.trainRatios();
const is = ([n, d]: [number, number], p: number, q = 1) => assert.equal(n * q, p * d);
is(r.seconds, 60); is(r.third, -8); is(r.hour, 1, 12); is(r.motion, -1, 3);
const T = L.TEETH;
assert.equal((T.cannon + T.motion) * 25, (T.motionPinion + T.hour) * 24, 'motion work shares one centre distance with module ratio 24/25');

for (let seed = 1; seed < 500; seed++) {
  const p = L.shuffled(seed);
  assert.deepEqual(L.passes(p, 60), [...Array(L.SLICES).keys()]);
  assert.notDeepEqual(L.passes(p, 59), [...Array(L.SLICES).keys()]);
  assert.equal(new Set(L.passes(p, 30)).size, L.SLICES);
}
console.log('what-time: ok');
