import assert from 'node:assert/strict';
import { SPAN, gap, progress } from './rsi.ts';

assert.equal(progress(0, 3), 0);
assert.equal(gap(3, 1), 3);
assert.equal(gap(0, 5), 0);
assert.equal(progress(SPAN, 1.0000001).toFixed(3), '24.000');
// The essay’s footnote: a 2 month lag with progress 10 times faster is near 20 months of old progress.
assert.equal(Math.round(gap(2, Math.sqrt(10))), 18);
assert.equal(Math.round(gap(3, 2)), 11);
console.log('rsi: ok');
