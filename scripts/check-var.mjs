#!/usr/bin/env node
/**
 * Checks the VaR maths in components/widgets/var/stats.ts against public/data/aegis-var.json and the
 * reference table in docs/research/phase1-blueprint.md (P4), then prints every number the essay may quote.
 *
 *   node scripts/check-var.mjs            (npm run check:var)
 *
 * Node 22 strips the types from stats.ts natively. Exits 1 on any failed assertion.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// stats.ts is typeless ESM to Node (package.json has no "type"); silence that one reparse warning, then import it.
process.removeAllListeners('warning');
const { kupiec, christoffersen, baselExceptions, baselSummary, multiplier } = await import('../components/widgets/var/stats.ts');

const read = (p) => JSON.parse(readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8'));
const D = read('../public/data/aegis-var.json');
const LOCAL = read('../content/data/aegis-var-2020.json');

const METHODS = ['split', 'rolling', 'aci', 'dtaci', 'gaussian', 'hist', 'garch', 'gjr', 'fhs'];
const LABEL = {
  split: 'Split conformal', rolling: 'Rolling conformal', aci: 'Adaptive conformal (ACI)', dtaci: 'DtACI', gaussian: 'RiskMetrics',
  hist: 'Historical simulation', garch: 'GARCH(1,1)-t', gjr: 'GJR-GARCH-t', fhs: 'Filtered historical simulation',
};
const P = { 99: 0.01, 95: 0.05 };
const n = D.dates.length;

let failed = 0;
const fail = (msg) => { failed++; console.error(`FAIL  ${msg}`); };
const near = (got, want, tol, what) => { if (!(Math.abs(got - want) <= tol)) fail(`${what}: got ${got}, want ${want} ± ${tol}`); };
const eq = (got, want, what) => { if (got !== want) fail(`${what}: got ${got}, want ${want}`); };

// ── shape ──
eq(n, 1741, 'rows');
eq(D.dates[0], '2020-01-02', 'first date');
eq(D.dates.at(-1), '2026-12-04', 'last date');
eq(D.r.length, n, 'r length');
for (const L of ['99', '95']) for (const m of METHODS) {
  eq(D.levels[L].var[m].length, n, `${L} ${m} var length`);
  eq(D.levels[L].breach[m].length, n, `${L} ${m} breach length`);
  if (!/^[01]+$/.test(D.levels[L].breach[m])) fail(`${L} ${m} breach flags not 0/1`);
}

// ── the local 2020 file (VarWidget) must equal the snapshot's first rows ──
{
  const k = LOCAL.dates.length;
  let diff = 0;
  for (let i = 0; i < k; i++) {
    if (LOCAL.dates[i] !== D.dates[i]) diff++;
    if (Math.round(LOCAL.r_next[i] * D.scale) !== D.r[i]) diff++;
    for (const m of ['aci', 'gaussian']) {
      if (Math.round(LOCAL[`${m}_var`][i] * D.scale) !== D.levels['99'].var[m][i]) diff++;
      if (Number(LOCAL[`${m}_var_breach`][i]) !== Number(D.levels['99'].breach[m][i])) diff++;
    }
  }
  eq(diff, 0, `content/data/aegis-var-2020.json vs snapshot, first ${k} rows (mismatching cells)`);
}

const flags = (L, m) => Uint8Array.from(D.levels[L].breach[m], (c) => (c === '1' ? 1 : 0));
const count = (b, s = 0, e = b.length) => { let x = 0; for (let i = s; i < e; i++) x += b[i]; return x; };

function stats(L, m, s = 0, e = n) {
  const b = flags(L, m);
  const x = count(b, s, e);
  const k = kupiec(e - s, x, P[L]);
  const c = christoffersen(b, P[L], s, e);
  const ex = baselExceptions(b);
  const bs = baselSummary(ex, s, e);
  return { b, x, n: e - s, k, c, bs };
}

// ── reference table (blueprint §3), tolerance 1e-3 ──
const T = 1e-3;
{
  const s = stats('99', 'aci');
  eq(s.x, 17, '99 aci x');
  near(s.k.lr, 0.010, T, '99 aci Kupiec LR'); near(s.k.pValue, 0.9210, T, '99 aci Kupiec p');
  near(s.c.lrInd, 6.703, T, '99 aci Christoffersen LR'); near(s.c.pInd, 0.0096, T, '99 aci Christoffersen p');
  eq(`${s.c.n00}/${s.c.n01}/${s.c.n10}/${s.c.n11}`, '1708/15/15/2', '99 aci n00/n01/n10/n11');
  near(s.c.pCc, 0.0349, T, '99 aci cc p');
}
{
  const s = stats('99', 'gaussian');
  eq(s.x, 34, '99 gaussian x');
  near(s.k.lr, 12.494, T, '99 gaussian Kupiec LR'); near(s.k.pValue, 0.0004, T, '99 gaussian Kupiec p');
  near(s.c.lrInd, 1.847, T, '99 gaussian Christoffersen LR'); near(s.c.pInd, 0.1742, T, '99 gaussian Christoffersen p');
}
{
  const s = stats('99', 'fhs');
  eq(s.x, 19, '99 fhs x');
  near(s.k.lr, 0.142, T, '99 fhs Kupiec LR'); near(s.k.pValue, 0.7059, T, '99 fhs Kupiec p');
  near(s.c.lrInd, 1.629, T, '99 fhs Christoffersen LR'); near(s.c.pInd, 0.2019, T, '99 fhs Christoffersen p');
}
{
  const s = stats('99', 'hist');
  eq(s.x, 29, '99 hist x');
  near(s.k.lr, 6.493, T, '99 hist Kupiec LR'); near(s.k.pValue, 0.0108, T, '99 hist Kupiec p');
  near(s.c.lrInd, 21.498, T, '99 hist Christoffersen LR');
  if (!(s.c.pInd < 1e-4)) fail(`99 hist Christoffersen p: got ${s.c.pInd}, want < 0.0001`);
}
{
  const s = stats('95', 'aci');
  eq(s.x, 89, '95 aci x');
  near(s.k.pValue, 0.8308, T, '95 aci Kupiec p'); near(s.c.pInd, 0.0494, T, '95 aci Christoffersen p');
}

// ── Basel (99%): green share ± 0.1 pt, max exceptions ──
for (const [m, green, max] of [['aci', 98.9, 5], ['gaussian', 57.3, 9], ['hist', 66.2, 12]]) {
  const { bs } = stats('99', m);
  eq(bs.days, 1491, `Basel ${m} days with a full window`);
  near((100 * bs.green) / bs.days, green, 0.1 + 1e-9, `Basel ${m} green %`);
  eq(bs.max, max, `Basel ${m} max exceptions`);
}
// the convention: t−250..t−1 (brute force against the rolling sum)
for (const m of METHODS) {
  const b = flags('99', m), ex = baselExceptions(b);
  for (let t = 0; t < n; t++) {
    const want = t >= 250 ? count(b, t - 250, t) : -1;
    if (ex[t] !== want) { fail(`Basel ${m} exceptions[${t}]: got ${ex[t]}, want ${want}`); break; }
  }
}
// the non-rejection range is exactly the set where LR < 3.841459
{
  const k = kupiec(n, 17, 0.01);
  const [a, b] = k.range;
  if (!(a <= 17 && 17 <= b)) fail(`Kupiec range [${a}, ${b}] should contain 17`);
  let mass = 0; for (const v of k.pmf) mass += v;
  near(mass, 1, 1e-9, 'binomial pmf sums to 1');
}

// ── print ──
const f = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : String(v));
const pv = (v) => (v < 1e-4 ? '<0.0001' : v.toFixed(4));
const pad = (s, w, left = false) => (left ? String(s).padEnd(w) : String(s).padStart(w));
const fmtDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

console.log(`Aegis: risk VaR backtest, ${n} trading days, ${D.dates[0]} to ${D.dates.at(-1)} (next-day returns)`);
console.log(`source export ${D.exported}, git ${D.git_sha}, licence ${D.license}`);
console.log('Kupiec: LR_POF ~ chi2(1), rejects at 5% when LR >= 3.841459. Christoffersen: LR_ind ~ chi2(1); cc: LR_POF + LR_ind ~ chi2(2).');
console.log('Kupiec range = breach counts the test accepts at 5%. Basel: exceptions on day t = breaches over t-250..t-1, 99% only,');
console.log(`  over the ${n - 250} days from ${D.dates[250]} with a full 250-day history; green 0-4, yellow 5-9, red 10+.\n`);

const head = [
  pad('level', 5), pad('method', 40, true), pad('x', 4), pad('n', 5), pad('exp', 6), pad('rate%', 6), pad('Kup.range', 10),
  pad('Kup.LR', 8), pad('Kup.p', 8), pad('Chr.LR', 8), pad('Chr.p', 8), pad('pi0', 7), pad('pi1', 7), pad('cc.LR', 8), pad('cc.p', 8),
  pad('n00/n01/n10/n11', 17), pad('green%', 7), pad('yellow%', 8), pad('red%', 6), pad('maxEx', 6), pad('maxMult', 8), pad('first max', 12),
].join(' ');

function row(L, m, s, e, labelOverride) {
  const r = stats(L, m, s, e);
  const c = r.c.testable ? r.c : null;
  const basel = L === '99' && r.bs.days > 0;
  return [
    pad(`${L}%`, 5), pad(labelOverride ?? `${m} · ${LABEL[m]}`, 40, true), pad(r.x, 4), pad(r.n, 5), pad(f(r.k.expected, 2), 6),
    pad(f((100 * r.x) / r.n, 2), 6), pad(`${r.k.range[0]}-${r.k.range[1]}`, 10),
    pad(f(r.k.lr, 3), 8), pad(pv(r.k.pValue), 8),
    pad(c ? f(c.lrInd, 3) : 'n/a', 8), pad(c ? pv(c.pInd) : 'n/a', 8), pad(c ? f(c.pi0, 4) : 'n/a', 7), pad(c ? f(c.pi1, 4) : 'n/a', 7),
    pad(c ? f(c.lrCc, 3) : 'n/a', 8), pad(c ? pv(c.pCc) : 'n/a', 8),
    pad(c ? `${c.n00}/${c.n01}/${c.n10}/${c.n11}` : 'n/a', 17),
    pad(basel ? f((100 * r.bs.green) / r.bs.days, 1) : '-', 7), pad(basel ? f((100 * r.bs.yellow) / r.bs.days, 1) : '-', 8),
    pad(basel ? f((100 * r.bs.red) / r.bs.days, 1) : '-', 6), pad(basel ? r.bs.max : '-', 6),
    pad(basel ? multiplier(r.bs.max).toFixed(2) : '-', 8), pad(basel ? D.dates[r.bs.maxAt] : '-', 12),
  ].join(' ');
}

console.log('FULL PERIOD, all nine methods at both levels');
console.log(head);
for (const L of ['99', '95']) {
  for (const m of METHODS) console.log(row(L, m, 0, n));
  console.log('');
}

console.log('PER YEAR at 99% (Basel columns: days of that year with a full 250-day history)');
console.log(head);
const years = [...new Set(D.dates.map((d) => d.slice(0, 4)))];
for (const m of ['aci', 'gaussian']) {
  for (const y of years) {
    const s = D.dates.findIndex((d) => d.startsWith(y));
    let e = s; while (e < n && D.dates[e].startsWith(y)) e++;
    console.log(row('99', m, s, e, `${m} ${y} (${D.dates[s]}..${D.dates[e - 1]})`));
  }
  console.log('');
}

console.log('BREACH DAYS at 99% (Aegis flags), aci and gaussian. Each row is indexed by the forecast date; the return is the next');
console.log('trading day\'s (shown after the arrow). Format: forecast date -> return date, return vs limit; * = also breached the row before');
for (const m of ['aci', 'gaussian']) {
  const b = flags('99', m);
  const days = [];
  for (let i = 0; i < n; i++) if (b[i]) days.push(`${D.dates[i]} -> ${D.dates[i + 1] ?? 'next trading day'}  ${f((100 * D.r[i]) / D.scale, 2)}% vs ${f((100 * D.levels['99'].var[m][i]) / D.scale, 2)}%${i > 0 && b[i - 1] ? '*' : ''}`);
  console.log(`  ${m} (${days.length}):`);
  for (const d of days) console.log(`    ${d}`);
}

console.log(`\nBasel multiplier: 3 + plus factor; 0-4 -> 3.00, 5 -> 3.40, 6 -> 3.50, 7 -> 3.65, 8 -> 3.75, 9 -> 3.85, 10+ -> 4.00`);
console.log(`Export date for prose: ${fmtDate(D.exported.slice(0, 10))}`);

if (failed) { console.error(`\ncheck-var: ${failed} assertion(s) failed`); process.exit(1); }
console.log('\ncheck-var: all assertions passed');
