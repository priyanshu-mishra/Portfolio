// node --experimental-strip-types components/kit/kit.check.mts
import assert from 'node:assert/strict';
// @ts-expect-error node needs the .ts extension
import { disc } from './sample.ts';
// @ts-expect-error node needs the .ts extension
import { PANELS, SHELF, USED } from '../../content/kit.ts';
for (let i = 0, x = 0, y = 0; i < 720; i++) { const [p, q] = disc(i); assert(Math.hypot(p, q) <= 1.0001); x += p; y += q; if (i === 719) assert(Math.hypot(x, y) / 720 < 0.01, 'the light is centred on the lamp'); }
const names = SHELF.flatMap((r) => r.tools.map((t) => t.name)); assert.equal(new Set(names).size, names.length);
assert(SHELF.every((r) => r.tools.every((t) => t.at.length && t.at.every((u) => u in USED))));
assert.deepEqual(PANELS.flatMap((p) => p.rows ?? []), [0, 1, 2, 3, 4, 5]);
console.log(`kit: ok, ${names.length} tools`);
