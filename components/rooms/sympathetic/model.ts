/** Pure logic for Sympathetic: scales, partials, coupling and the mode envelopes. No DOM, no audio. */

export const TUNINGS = [
  { id: 'bilawal', name: 'Bilawal', note: 'the major scale', ratios: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8] },
  { id: 'kafi', name: 'Kafi', note: 'flat third and seventh', ratios: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5] },
  { id: 'bhairavi', name: 'Bhairavi', note: 'flat second, third, sixth and seventh', ratios: [1, 16 / 15, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5] },
  { id: 'yaman', name: 'Yaman', note: 'raised fourth', ratios: [1, 9 / 8, 5 / 4, 45 / 32, 3 / 2, 5 / 3, 15 / 8] },
] as const;
export type TuningId = (typeof TUNINGS)[number]['id'];

export const NOTES = ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'] as const;
export const BASE_HZ = 146.83; // D3
export const PLAYED = 7, SYMP = 13, STRINGS = PLAYED + SYMP, PARTIALS = 8;
const SYMP_DEGREES = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export const degree = (ratios: readonly number[], d: number) => ratios[((d % 7) + 7) % 7] * 2 ** Math.floor(d / 7);
/** Frequencies for strings 0..19: seven played, then thirteen sympathetic. */
export function frequencies(id: TuningId): number[] {
  const r = TUNINGS.find((t) => t.id === id)!.ratios;
  return [...r.map((x) => x * BASE_HZ), ...SYMP_DEGREES.map((d) => degree(r, d) * BASE_HZ)];
}
export const noteName = (string: number) => {
  const d = string < PLAYED ? string : SYMP_DEGREES[string - PLAYED];
  return `${d < 0 ? 'low ' : d >= 7 ? 'high ' : ''}${NOTES[((d % 7) + 7) % 7]}`;
};

/** How well two partials line up: 1 when identical, gone within a few cents. */
export const match = (f: number, g: number) => Math.exp(-(((1200 * Math.log2(f / g)) / 6) ** 2));
export function coupling(driver: number, other: number): number {
  let sum = 0;
  for (let n = 1; n <= PARTIALS; n++) for (let m = 1; m <= PARTIALS; m++) sum += match(n * driver, m * other) / (n * m);
  return sum;
}
/** The simplest whole-number ratio between two pitches, larger number first, or null. */
export function ratioName(a: number, b: number): string | null {
  const r = a > b ? a / b : b / a;
  for (let q = 1; q <= 32; q++) {
    const p = Math.round(r * q);
    if (Math.abs(1200 * Math.log2((r * q) / p)) < 3) return `${p}:${q}`;
  }
  return null;
}

/** One excitation of one partial of one string. The sound and the picture both obey exactly these numbers. */
export interface Excite { i: number; f: number; a: number; tau: number; rise: number; pan: number; add: boolean }

/** Excitations for a pluck of string s at position pos (0 to 1) with strength amp (0 to 1). */
export function pluck(freqs: number[], s: number, pos: number, amp: number, sympathy: number): Excite[] {
  const out: Excite[] = [], pan = (k: number, of: number) => (k / (of - 1)) * 1.4 - 0.7;
  const drive: number[] = [];
  for (let n = 1; n <= PARTIALS; n++) {
    // sin(n pi p) is how much a pluck at p excites harmonic n; near an end the high ones are relatively stronger.
    const a = (amp * Math.abs(Math.sin(n * Math.PI * pos))) / n ** 1.25;
    drive.push(a);
    out.push({ i: s * PARTIALS + n - 1, f: freqs[s] * n, a, tau: 1.7 / (1 + 0.45 * (n - 1)), rise: 0.002, pan: pan(s, PLAYED), add: false });
  }
  for (let j = PLAYED; j < STRINGS; j++) for (let m = 1; m <= PARTIALS; m++) {
    let e = 0;
    for (let n = 1; n <= PARTIALS; n++) e += drive[n - 1] * match(n * freqs[s], m * freqs[j]);
    e *= (sympathy * 0.55) / Math.sqrt(m);
    if (e > 0.002) out.push({ i: j * PARTIALS + m - 1, f: freqs[j] * m, a: e, tau: 3.4 / (1 + 0.35 * (m - 1)), rise: 0.22, pan: pan(j - PLAYED, SYMP), add: true });
  }
  return out;
}

/** Each mode is (e - r): e decays slowly, r fast, so it swells without a click. */
export class Modes {
  e = new Float32Array(STRINGS * PARTIALS); r = new Float32Array(STRINGS * PARTIALS);
  te = new Float32Array(STRINGS * PARTIALS).fill(1); tr = new Float32Array(STRINGS * PARTIALS).fill(0.002);
  excite(x: Excite) {
    const i = x.i, now = this.e[i] - this.r[i];
    if (x.add) { this.e[i] += x.a; this.r[i] += x.a; } else { this.e[i] = x.a; this.r[i] = x.a - now; }
    this.te[i] = x.tau; this.tr[i] = x.rise;
  }
  decay(dt: number) {
    for (let i = 0; i < this.e.length; i++) { this.e[i] *= Math.exp(-dt / this.te[i]); this.r[i] *= Math.exp(-dt / this.tr[i]); }
  }
  /** True while any mode is still ringing, including one that has only just been struck and reads zero. */
  ringing() { return this.e.some((v) => v > 0.002); }
  level(i: number) { return this.e[i] - this.r[i]; }
}
