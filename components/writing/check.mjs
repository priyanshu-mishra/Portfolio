import assert from 'node:assert/strict';
import { binomial, noLoss, swingAt, tails } from './figures/math.ts';
import { feedHtml, headings, numberCites, readingMinutes } from './text.ts';

const pct = (x) => Math.round(x * 1000) / 10;
const sum = (a) => a.reduce((x, y) => x + y, 0);
// BCBS January 1996, Tables 1 and 2.
const good = binomial(250, 0.01, 10);
assert.deepEqual(good.slice(0, 6).map(pct), [8.1, 20.5, 25.7, 21.5, 13.4, 6.7]);
assert.equal(Math.round(sum(good.slice(0, 5)) * 10000), 8922);
assert.equal(Math.round(sum(good) * 10000), 9999);
assert.equal(pct(sum(binomial(250, 0.03, 4))), 12.8);
assert.equal(pct(noLoss(0.01, 36)), 69.6);
assert.equal(tails.normal.es975.toFixed(3), '2.338');
assert.equal(tails.t4.es975.toFixed(3), '3.994');
assert.equal(swingAt(200).ratio, 2);
assert.equal(swingAt(300).ratio, 1);

assert.equal(numberCites('a<Cite id="x" /> b<Cite id="x"/>', ['x']), 'a<Cite id="x" k="1" /> b<Cite id="x" k="2" />');
assert.throws(() => numberCites('<Cite id="y" />', ['x']));
assert.deepEqual(headings('## The 4:15 report\n{/* ## hidden */}'), [{ text: 'The 4:15 report', id: 'the-4-15-report' }]);
assert.equal(readingMinutes('{/* OWNER: long note */} word'), 1);
const html = feedHtml('## H\n\nA <b> & [l](/side/careful)<Cite id="x" /><Sidenote>n</Sidenote>\n\n<Figure caption="c>d">\n  <X />\n</Figure>\n\n{/* OWNER: secret */}', ['x'], 'https://e.test/writing/a');
assert.match(html, /<h2>H<\/h2>/);
assert.match(html, /&lt;b&gt; &amp; <a href="https:\/\/e.test\/side\/careful">l<\/a>\[1\] \(n\)/);
assert.match(html, /A figure is on/);
assert.doesNotMatch(html, /OWNER|secret|<X|Figure caption/);
console.log('writing: ok');
