import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { build, dayAt, angleOf, radiusOf, dayOfRadius, moments } = (await import(String(new URL('./data.ts', import.meta.url)))) as typeof import('./data');
const raw = JSON.parse(readFileSync(new URL('../../../public/data/aegis-var.json', import.meta.url), 'utf8'));
const n = raw.dates.length;
assert.equal(n, 1741);
assert.equal(raw.r.length, n);
assert.equal(raw.levels['99'].var.aci.length, n);
assert.equal(raw.levels['99'].breach.aci.length, n);
const rec = build(raw);
assert.equal(rec.breach.filter(Boolean).length, 17);
for (let d = 0; d < n; d++) {
  assert.ok(Math.abs(dayAt(rec, radiusOf(rec, d), angleOf(d)) - d) < 1e-6, `day ${d} via angle`);
  assert.ok(Math.abs(dayOfRadius(rec, radiusOf(rec, d)) - d) < 0.6, `day ${d} via radius`);
  if (d) assert.ok(rec.rad[d] < rec.rad[d - 1]);
}
console.log(moments(rec).map((m) => `${m.name}: ${m.detail}`).join('\n'));
console.log('the-record: ok');
