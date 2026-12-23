/** The library's arithmetic. Every page of 3,200 symbols has exactly one address, and back again. No DOM, no imports. */

export const ALPHABET = 'abcdefghijklmnopqrstuvwxyz ,.';
export const COLS = 80, LINES = 40, LEN = COLS * LINES;
export const WALLS = 4, SHELVES = 5, VOLUMES = 32, PAGES = 410;
export const MAX_INPUT = 400;
const PER_GALLERY = BigInt(WALLS * SHELVES * VOLUMES * PAGES);
/** The number of possible pages: 29 to the 3,200th. */
export const M = 29n ** BigInt(LEN);

/** Small seeded generator (mulberry32 over an FNV-1a hash): the same words always give the same noise. */
function random(seed: string) {
  let s = 2166136261;
  for (let i = 0; i < seed.length; i++) s = Math.imul(s ^ seed.charCodeAt(i), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function noise(seed: string) {
  const rnd = random(seed);
  return Array.from({ length: LEN }, () => ALPHABET[Math.floor(rnd() * 29)]);
}

const powers = new Map<number, bigint>();
const pow = (n: number) => powers.get(n) ?? (powers.set(n, 29n ** BigInt(n)), powers.get(n)!);
/** Base-29 text to a number, by halves. Ten symbols at a time still fit a double exactly. */
function toNumber(t: string, lo = 0, hi = t.length): bigint {
  if (hi - lo <= 10) {
    let n = 0;
    for (let i = lo; i < hi; i++) n = n * 29 + ALPHABET.indexOf(t[i]);
    return BigInt(n);
  }
  const mid = (lo + hi) >> 1;
  return toNumber(t, lo, mid) * pow(hi - mid) + toNumber(t, mid, hi);
}
const toPage = (n: bigint) => Array.from(n.toString(29).padStart(LEN, '0'), (c) => ALPHABET[parseInt(c, 29)]).join('');

/** address = A × page + C (mod M). A must not be a multiple of 29, so that it has an inverse. */
function constant(seed: string, unit: boolean) {
  const t = noise(seed);
  if (unit && t[LEN - 1] === ALPHABET[0]) t[LEN - 1] = ALPHABET[1];
  return toNumber(t.join(''));
}
export const A = constant('the multiplier of the library', true);
const C = constant('the offset of the library', false);

/** Hensel lifting: an inverse mod 29 doubles its precision each step. */
function invert(a: bigint) {
  let x = 1n;
  while ((a * x) % 29n !== 1n) x++;
  for (let k = 1; k < LEN; ) {
    k = Math.min(LEN, k * 2);
    const m = pow(k);
    x = (x * (2n - (a % m) * x)) % m;
    if (x < 0n) x += m;
  }
  return x;
}
export const A_INV = invert(A);

export const mod = (n: bigint) => ((n % M) + M) % M;
export const addressOf = (page: string) => (A * toNumber(page) + C) % M;
export const pageAt = (address: bigint) => toPage((mod(address - C) * A_INV) % M);

export interface Place { gallery: bigint; wall: number; shelf: number; volume: number; page: number }
/** Counted from 1, as a reader would, except the gallery. */
export function place(address: bigint): Place {
  let r = Number(address % PER_GALLERY);
  const page = (r % PAGES) + 1; r = Math.floor(r / PAGES);
  const volume = (r % VOLUMES) + 1; r = Math.floor(r / VOLUMES);
  const shelf = (r % SHELVES) + 1;
  return { gallery: address / PER_GALLERY, wall: Math.floor(r / SHELVES) + 1, shelf, volume, page };
}
export const addressFrom = (p: Place) =>
  p.gallery * PER_GALLERY + BigInt((((p.wall - 1) * SHELVES + p.shelf - 1) * VOLUMES + p.volume - 1) * PAGES + p.page - 1);

/** What the library can hold of what was typed: a to z, space, comma, full stop. */
export function normalise(input: string) {
  const plain = input.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s/g, ' ');
  const lower = plain.toLowerCase();
  const dropped = [...new Set(lower.replace(/[a-z ,.]/g, ''))];
  const text = lower.replace(/[^a-z ,.]/g, '').slice(0, MAX_INPUT);
  return { text: text.trim() ? text : '', dropped, lowered: plain !== lower, accents: plain !== input.replace(/\s/g, ' ') };
}

/** A page of noise with the words somewhere in it. */
export function compose(text: string) {
  const chars = noise(`page:${text}`), start = Math.floor(random(`place:${text}`)() * (LEN - text.length));
  for (let i = 0; i < text.length; i++) chars[start + i] = text[i];
  return { page: chars.join(''), start };
}
export const randomAddress = (seed: string) => toNumber(noise(`book:${seed}`).join(''));
export const lines = (page: string) => Array.from({ length: LINES }, (_, i) => page.slice(i * COLS, (i + 1) * COLS));
