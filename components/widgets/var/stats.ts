/**
 * VaR backtest statistics: Kupiec POF, Christoffersen independence and conditional coverage, Basel traffic light.
 * Pure, no imports, erasable TypeScript only: `node scripts/check-var.mjs` imports this file directly.
 * Every formula is the one in docs/research/phase1-blueprint.md (P4); change them there first.
 */

/** 95% critical value of chi-squared with one degree of freedom. */
export const CHI2_1_95 = 3.841459;

/** a·ln(b), with 0·ln(anything) = 0, so that 0·ln 0 = 0. */
export const xlogy = (a: number, b: number): number => (a === 0 ? 0 : a * Math.log(b));

/** Complementary error function for z ≥ 0 (Numerical Recipes Chebyshev form, relative error below 1.2e-7). */
export function erfc(z: number): number {
  const t = 1 / (1 + 0.5 * z);
  return t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806
    + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
}

/** Survival function of chi-squared, one degree of freedom. */
export const chi2sf1 = (L: number): number => erfc(Math.sqrt(Math.max(L, 0) / 2));
/** Survival function of chi-squared, two degrees of freedom. */
export const chi2sf2 = (L: number): number => Math.exp(-Math.max(L, 0) / 2);

/** ln k! for k = 0..n, as a prefix sum of logs. */
export function lnFactorials(n: number): Float64Array {
  const f = new Float64Array(n + 1);
  for (let k = 1; k <= n; k++) f[k] = f[k - 1] + Math.log(k);
  return f;
}

/** Kupiec likelihood ratio for x breaches in n days against a breach probability p. */
export function lrPof(n: number, x: number, p: number): number {
  const pi = x / n;
  return -2 * (xlogy(n - x, 1 - p) + xlogy(x, p)) + 2 * (xlogy(n - x, 1 - pi) + xlogy(x, pi));
}

export interface Kupiec {
  n: number;
  x: number;
  /** Breach probability, 1 − confidence. */
  p: number;
  /** n·p, the count a perfect model expects. */
  expected: number;
  lr: number;
  pValue: number;
  /** Rejected at the 5% level. */
  reject: boolean;
  /** Every k with LR_POF(k) < 3.841459: the counts Kupiec accepts. */
  range: [number, number];
  /** Binomial pmf P(k), k = 0..n. */
  pmf: Float64Array;
}

export function kupiec(n: number, x: number, p: number): Kupiec {
  const lr = lrPof(n, x, p);
  const pValue = chi2sf1(lr);
  let a = -1, b = -1;
  for (let k = 0; k <= n; k++) {
    if (lrPof(n, k, p) < CHI2_1_95) { if (a < 0) a = k; b = k; }
  }
  const lf = lnFactorials(n);
  const lp = Math.log(p), lq = Math.log(1 - p);
  const pmf = new Float64Array(n + 1);
  for (let k = 0; k <= n; k++) pmf[k] = Math.exp(lf[n] - lf[k] - lf[n - k] + k * lp + (n - k) * lq);
  return { n, x, p, expected: n * p, lr, pValue, reject: pValue < 0.05, range: [a, b], pmf };
}

export interface Christoffersen {
  testable: true;
  n00: number; n01: number; n10: number; n11: number;
  /** P(breach | no breach the day before). */
  pi0: number;
  /** P(breach | breach the day before). */
  pi1: number;
  /** Unconditional transition rate. */
  pi: number;
  lrInd: number;
  pInd: number;
  /** LR_POF + LR_ind. */
  lrCc: number;
  pCc: number;
  /** Kupiec over the same window, for the combined test. */
  pof: number;
}

/**
 * Christoffersen independence and conditional coverage over breach flags b[start..end).
 * Transitions are counted between consecutive days inside the window.
 */
export function christoffersen(b: ArrayLike<number>, p: number, start = 0, end = b.length): Christoffersen | { testable: false } {
  let x = 0;
  for (let i = start; i < end; i++) x += b[i] ? 1 : 0;
  if (x === 0) return { testable: false };
  let n00 = 0, n01 = 0, n10 = 0, n11 = 0;
  for (let i = start + 1; i < end; i++) {
    const s = b[i - 1] ? 1 : 0, t = b[i] ? 1 : 0;
    if (s === 0) { if (t === 0) n00++; else n01++; } else if (t === 0) n10++; else n11++;
  }
  const pi0 = n00 + n01 > 0 ? n01 / (n00 + n01) : 0;
  const pi1 = n10 + n11 > 0 ? n11 / (n10 + n11) : 0;
  const tot = n00 + n01 + n10 + n11;
  const pi = tot > 0 ? (n01 + n11) / tot : 0;
  const lrInd = -2 * (xlogy(n00 + n10, 1 - pi) + xlogy(n01 + n11, pi))
    + 2 * (xlogy(n00, 1 - pi0) + xlogy(n01, pi0) + xlogy(n10, 1 - pi1) + xlogy(n11, pi1));
  const pof = lrPof(end - start, x, p);
  const lrCc = pof + lrInd;
  return { testable: true, n00, n01, n10, n11, pi0, pi1, pi, lrInd, pInd: chi2sf1(lrInd), lrCc, pCc: chi2sf2(lrCc), pof };
}

/** Basel window: exceptions over the previous 250 trading days. */
export const BASEL_WINDOW = 250;

/**
 * exceptions[t] = breaches over days t−250..t−1, for t ≥ 250; −1 before that (no full year of history).
 * Aegis's convention, verified against its basel.json.
 */
export function baselExceptions(b: ArrayLike<number>): Int16Array {
  const n = b.length;
  const out = new Int16Array(n).fill(-1);
  let run = 0;
  for (let t = 0; t < n; t++) {
    if (t >= BASEL_WINDOW) out[t] = run;
    run += b[t] ? 1 : 0;
    if (t >= BASEL_WINDOW) run -= b[t - BASEL_WINDOW] ? 1 : 0;
  }
  return out;
}

export type Zone = 'green' | 'yellow' | 'red';
export const zoneOf = (k: number): Zone => (k <= 4 ? 'green' : k <= 9 ? 'yellow' : 'red');
/** Basel plus factor for k exceptions in 250 days. */
export function plusFactor(k: number): number {
  if (k <= 4) return 0;
  if (k >= 10) return 1;
  return [0.4, 0.5, 0.65, 0.75, 0.85][k - 5];
}
export const multiplier = (k: number): number => 3 + plusFactor(k);

export interface BaselSummary {
  /** Days with a full 250-day history inside the range. */
  days: number;
  green: number; yellow: number; red: number;
  max: number;
  /** Index of the first day reaching max. */
  maxAt: number;
  /** Days at each exception count 0..max. */
  hist: number[];
}

export function baselSummary(ex: ArrayLike<number>, start = 0, end = ex.length): BaselSummary {
  let days = 0, green = 0, yellow = 0, red = 0, max = -1, maxAt = -1;
  const hist: number[] = [];
  for (let t = start; t < end; t++) {
    const k = ex[t];
    if (k < 0) continue;
    days++;
    const z = zoneOf(k);
    if (z === 'green') green++; else if (z === 'yellow') yellow++; else red++;
    if (k > max) { max = k; maxAt = t; }
    hist[k] = (hist[k] ?? 0) + 1;
  }
  for (let k = 0; k <= max; k++) hist[k] = hist[k] ?? 0;
  return { days, green, yellow, red, max, maxAt, hist };
}
