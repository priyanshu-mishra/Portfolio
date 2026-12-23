import assert from 'node:assert/strict';
// @ts-expect-error Node's type stripping needs the extension; tsc does not allow it
import { DMIN, DMAX, density, developed, filmDensity, stops, STD_DEV } from './curve.ts';

const logE = Array.from({ length: 121 }, (_, i) => -3 + i * 0.05);
for (let g = 0; g < 6; g++) {
  for (let i = 1; i < logE.length; i++) {
    assert.ok(density(logE[i], g) > density(logE[i - 1], g), 'characteristic curve rises with exposure');
    assert.ok(developed(logE[i], g, STD_DEV) >= developed(logE[i - 1], g, STD_DEV), 'more exposure, more density');
  }
  for (let t = 1; t <= 300; t++) assert.ok(developed(0.3, g, t) >= developed(0.3, g, t - 1) - 1e-12, 'longer bath never lightens');
  for (const e of logE) assert.equal(developed(e, g, 0), DMIN, 'no development, paper white');
  assert.ok(density(3, g) <= DMAX);
}
const mid = (g: number) => (density(0.01, g) - density(-0.01, g)) / 0.02;
for (let g = 1; g < 6; g++) assert.ok(mid(g) > mid(g - 1), 'higher grade, steeper middle');
assert.ok(developed(0.8, 2, 8) > developed(-0.3, 2, 8), 'dark tones come up first');
assert.ok(developed(-0.3, 2, 120) > developed(-0.3, 2, STD_DEV) + 0.05, 'left too long it goes dark');
assert.ok(developed(0.3, 2, 10) < developed(0.3, 2, STD_DEV) - 0.4, 'pulled early it is thin');
assert.ok(filmDensity(1) > filmDensity(0.1) && filmDensity(0.1) > filmDensity(0.01));
assert.equal(stops(5.6, 0.25), 0);
assert.ok(Math.abs(stops(8, 0.5)) < 0.05);
console.log('darkroom: ok');
