/** Pure numbers behind the essay figures. Checked by ../check.mjs. */

/** P(k exceptions in n days) when each day is an exception with probability p. */
export function binomial(n: number, p: number, kMax: number) {
  const out = [Math.pow(1 - p, n)];
  for (let k = 1; k <= kMax; k++) out.push((out[k - 1] * (n - k + 1) * p) / (k * (1 - p)));
  return out;
}

/** Chance of no loss at all in n periods when each has probability p of one. */
export const noLoss = (p: number, n: number) => Math.pow(1 - p, n);

// Loss multiples of the scale parameter: VaR is the quantile, ES the mean beyond it.
export const normalPdf = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
/** Student t with 4 degrees of freedom. */
export const t4Pdf = (x: number) => (3 / 8) * Math.pow(1 + (x * x) / 4, -2.5);
const Z = { p975: 1.959964, p99: 2.326348 };
const T4 = { p975: 2.776445, p99: 3.746947 };
export const tails = {
  normal: { var99: Z.p99, es975: normalPdf(Z.p975) / 0.025 },
  t4: { var99: T4.p99, es975: (t4Pdf(T4.p975) / 0.025) * ((4 + T4.p975 ** 2) / 3) },
};

/**
 * Long and short eighth notes in ms if the short one stays fixed while the beat shortens.
 * The fixed value is Friberg and Sundström’s "about 100 ms" for medium to fast tempi.
 */
export function swingAt(bpm: number, shortMs = 100) {
  const long = 60000 / bpm - shortMs;
  return { long, short: shortMs, ratio: long / shortMs };
}
