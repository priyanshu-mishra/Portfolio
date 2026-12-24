// node --experimental-strip-types components/kit/kit.check.mts
import assert from 'node:assert/strict';
// @ts-expect-error node needs the .ts extension
import { aperture, LENSES, sharp } from './optics.ts';
// @ts-expect-error node needs the .ts extension
import { PANELS, SHELF, USED } from '../../content/kit.ts';
const [a, b] = sharp(LENSES.prime, 0.5);
assert(b - a < 0.01 && b - a > 0.005, `50mm f/1.8 at half a metre: ${((b - a) * 1000).toFixed(1)} mm sharp`); // the page says "less than a centimetre"
assert.equal(sharp(LENSES.prime, 1000)[1], Infinity);
for (let i = 0, x = 0, y = 0; i < 900; i++) { const [p, q] = aperture(i); assert(Math.hypot(p, q) <= 1.0001); x += p; y += q; if (i === 899) assert(Math.hypot(x, y) / 900 < 0.01, 'the opening is centred'); }
const names = SHELF.flatMap((r) => r.tools.map((t) => t.name)); assert.equal(new Set(names).size, names.length);
assert(SHELF.every((r) => r.tools.every((t) => t.at.length && t.at.every((u) => u in USED))));
assert.deepEqual(PANELS.flatMap((p) => p.rows ?? []), [0, 1, 2, 3, 4, 5]);
console.log(`kit: ok, ${names.length} tools`);
