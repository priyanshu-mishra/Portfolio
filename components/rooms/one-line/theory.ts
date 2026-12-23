/** Pitch, scales, chords and a seeded random. Everything is a MIDI number or a pitch class (0 = C). */
export type Mode = 'ionian' | 'lydian' | 'mixolydian' | 'dorian' | 'aeolian';
export const SCALE: Record<Mode, readonly number[]> = {
  ionian: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
};
export const MODE_NAME: Record<Mode, string> = { ionian: 'major', lydian: 'Lydian', mixolydian: 'Mixolydian', dorian: 'Dorian', aeolian: 'minor' };
export const minorish = (m: Mode) => m === 'dorian' || m === 'aeolian';
export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Scale step to MIDI: step 0 is `tonic`, step 7 the octave above. */
export const step = (tonic: number, mode: Mode, d: number) => tonic + 12 * Math.floor(d / 7) + SCALE[mode][mod(d, 7)];

const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
/** Spell a pitch class the way its key would: flat keys use flats. */
export function pcName(pc: number, tonic: number, mode: Mode) {
  const major = mod(tonic - { ionian: 0, lydian: 5, mixolydian: 7, dorian: 2, aeolian: 9 }[mode], 12);
  return ([0, 2, 4, 7, 9, 11].includes(major) && major !== 0 ? SHARP : FLAT)[mod(pc, 12)];
}

export type Fn = 'T' | 'S' | 'D';
export interface Chord {
  root: number; iv: readonly number[]; fn: Fn; name: string;
  /** Outside the key: why it is allowed to be there. */
  why?: 'borrowed' | 'leading';
  /** Pitch class a leading chord has to fall to. */
  to?: number;
  cost: number;
}
export const pcs = (c: Chord) => c.iv.map((i) => mod(c.root + i, 12));
export const isTone = (c: Chord, m: number) => c.iv.some((i) => mod(c.root + i - m, 12) === 0);

const QUAL: Record<string, string> = { '4,7': '', '3,7': 'm', '3,6': '°', '4,8': '+' };
function make(root: number, iv: number[], fn: Fn, cost: number, tonic: number, mode: Mode, extra: Partial<Chord> = {}): Chord {
  const q = QUAL[`${iv[1]},${iv[2]}`], s = iv[3] === undefined ? '' : iv[1] === 4 && iv[3] === 11 ? 'maj7' : q === '°' ? (iv[3] === 9 ? '°7' : 'ø7') : '7';
  return { root: mod(root, 12), iv, fn, cost, name: pcName(root, tonic, mode) + (s.includes('°') || s.includes('ø') ? s : q + (iv.length > 4 ? s.replace('7', '9') : s)), ...extra };
}

export interface Harmony { functional: boolean; sevenths: boolean; ninths: boolean; roots?: readonly number[] }

/** Every chord the search may use in this key: its own, the dominants that lead somewhere, and a few borrowed ones. */
export function palette(tonic: number, mode: Mode, h: Harmony): Chord[] {
  const S = SCALE[mode], out: Chord[] = [], minor = minorish(mode), fnOf: Fn[] = ['T', 'S', 'T', 'S', 'D', 'T', 'D'];
  const ext = (d: number, iv: number[]) => { if (h.sevenths) iv.push(mod(S[(d + 6) % 7] - S[d], 12)); if (h.ninths && mod(S[(d + 1) % 7] - S[d], 12) === 2) iv.push(14); return iv; };
  for (let d = 0; d < 7; d++) {
    if (h.roots && !h.roots.includes(S[d])) continue;
    const iv = [0, mod(S[(d + 2) % 7] - S[d], 12), mod(S[(d + 4) % 7] - S[d], 12)], dim = iv[2] !== 7;
    const flat7 = d === 6 && S[6] === 10;
    out.push(make(tonic + S[d], dim ? iv : ext(d, iv), flat7 && !h.functional ? 'S' : fnOf[d], dim ? 1.6 : (h.functional ? [0.1, 0.15, 0.4, 0, minor ? 1.3 : 0.1, 0, 0.3] : [0.15, 0.2, 0.1, 0, 0.1, 0, 0.15])[d], tonic, mode));
  }
  if (h.roots) return out;
  // The real dominant of a minor key borrows the raised seventh.
  if (minor || mode === 'mixolydian') out.push(make(tonic + 7, [0, 4, 7, 10], 'D', h.functional ? 0 : 0.9, tonic, mode, { why: 'leading', to: mod(tonic, 12) }));
  for (const d of [1, 2, 3, 4, 5]) {
    const third = mod(S[(d + 2) % 7] - S[d], 12), fifth = mod(S[(d + 4) % 7] - S[d], 12);
    if (fifth !== 7 || (d === 3 && !minor && mode !== 'lydian' && S[6] === 10)) continue;
    out.push(make(tonic + S[d] + 7, [0, 4, 7, 10], 'D', 1.5 + (third === 4 ? 0.1 : 0), tonic, mode, { why: 'leading', to: mod(tonic + S[d], 12) }));
  }
  const lent: [number, number[], number][] = minor ? [[1, [0, 4, 7], 2.1], ...(mode === 'aeolian' ? [[5, [0, 4, 7], 1.7] as [number, number[], number]] : [[8, [0, 4, 7], 1.7] as [number, number[], number]])]
    : [[5, [0, 3, 7], 1.6], [8, [0, 4, 7], 1.7], [10, [0, 4, 7], mode === 'mixolydian' ? 9 : 1.6], [3, [0, 4, 7], 2.2]];
  for (const [r, iv, cost] of lent) if (cost < 9) out.push(make(tonic + r, h.sevenths && iv[1] === 4 && r !== 10 ? [...iv, 11] : [...iv], 'S', cost, tonic, mode, { why: 'borrowed' }));
  return out;
}
/** The dominant seventh that opens the door to another key. */
export const door = (tonic: number, mode: Mode): Chord => make(tonic + 7, [0, 4, 7, 10], 'D', 0, tonic, mode, { why: 'leading', to: mod(tonic, 12) });

/** Smallest total movement that turns one chord's notes into another's. */
export function distance(a: Chord, b: Chord) {
  const A = pcs(a), B = pcs(b), gap = (x: number, y: number) => { const g = mod(x - y, 12); return Math.min(g, 12 - g); };
  return B.reduce((s, y) => s + Math.min(...A.map((x) => gap(x, y))), 0);
}

export type Rnd = () => number;
export function seeded(...parts: number[]): Rnd {
  let a = 0x9e3779b9;
  for (const p of parts) a = Math.imul(a ^ (p | 0), 0x85ebca6b) ^ (a >>> 13);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
