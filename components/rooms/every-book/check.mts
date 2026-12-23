import assert from 'node:assert/strict';

const t0 = performance.now();
const L = (await import(String(new URL('./library.ts', import.meta.url)))) as typeof import('./library');
const setup = performance.now() - t0;
const { M, A, A_INV, ALPHABET, LEN, addressOf, pageAt, place, addressFrom, randomAddress, compose, normalise, mod } = L;

assert.equal((A * A_INV) % M, 1n);
assert.equal(Math.floor(3200 * Math.log10(29)), 4679);
assert.equal(M.toString().length, 4680);

const rnd = () => ALPHABET[Math.floor(Math.random() * 29)];
let slow = 0;
for (let i = 0; i < 50; i++) {
  const text = i === 0 ? 'a'.repeat(LEN) : i === 1 ? '.'.repeat(LEN) : Array.from({ length: LEN }, rnd).join('');
  const s = performance.now();
  assert.equal(pageAt(addressOf(text)), text);
  slow = Math.max(slow, performance.now() - s);
  const a = i === 0 ? 0n : i === 1 ? M - 1n : randomAddress(`check ${i} ${Math.random()}`);
  assert.equal(addressOf(pageAt(a)), a);
  assert.equal(addressFrom(place(a)), a);
}
const typed = normalise('Héllo, World! 42');
assert.equal(typed.text, 'hello, world ');
assert.deepEqual(typed.dropped, ['!', '4', '2']);
const c = compose(typed.text);
assert.equal(pageAt(addressOf(c.page)).slice(c.start, c.start + typed.text.length), typed.text);
assert.equal(mod(-1n), M - 1n);
console.log(`setup ${setup.toFixed(0)} ms, slowest text round trip ${slow.toFixed(1)} ms`);
console.log('every-book: ok');
