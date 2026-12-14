#!/usr/bin/env node
/**
 * Snapshot of Aegis: risk's published VaR backtest (MIT) into public/data/aegis-var.json.
 *
 *   node scripts/snapshot-var.mjs            (npm run snapshot:var)
 *
 * Fetches data/var.json and data/meta.json from the Aegis GitHub Pages site, validates them and writes a compact
 * file: values as integers in units of 1e-4 (the source is rounded to 4 decimals), breach flags as "0"/"1" strings.
 * The breach flags are Aegis's own; they are stored, never recomputed (re-deriving r_next < var from the rounded
 * values disagrees on 1–3 rows per method).
 * Lives in public/ so only the essay page fetches it. Network only here, never at build time.
 * On any failure the existing file is kept and the script exits 0 with a warning.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const BASE = 'https://priyanshu-mishra.github.io/aegis/data';
const OUT = fileURLToPath(new URL('../public/data/aegis-var.json', import.meta.url));
const METHODS = ['split', 'rolling', 'aci', 'dtaci', 'gaussian', 'hist', 'garch', 'gjr', 'fhs'];
const LEVELS = [['99', '0.01'], ['95', '0.05']];
const SCALE = 10000;
const BUDGET_RAW = 220 * 1024, BUDGET_GZ = 70 * 1024;

const warn = (msg) => { console.warn(`snapshot-var: ${msg}`); };

async function get(name) {
  const res = await fetch(`${BASE}/${name}`, { headers: { 'User-Agent': 'portfolio-snapshot', Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

function toInt(v, where) {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${where}: not a number (${v})`);
  const k = Math.round(v * SCALE);
  if (Math.abs(k - v * SCALE) > 1e-6) throw new Error(`${where}: ${v} is not on the 1e-4 grid`);
  return k;
}

function build(varJson, meta) {
  const ref = varJson['0.01'];
  if (!ref?.dates?.length) throw new Error('level 0.01 missing');
  const dates = ref.dates;
  const n = dates.length;
  for (let i = 1; i < n; i++) if (!(dates[i] > dates[i - 1])) throw new Error(`dates not increasing at ${i}`);
  const r = ref.series.r_next.map((v, i) => toInt(v, `r_next[${i}]`));
  const levels = {};
  for (const [key, src] of LEVELS) {
    const L = varJson[src];
    if (!L) throw new Error(`level ${src} missing`);
    if (L.dates.length !== n || L.dates.some((d, i) => d !== dates[i])) throw new Error(`level ${src}: dates differ`);
    const s = L.series;
    if (s.r_next.length !== n || s.r_next.some((v, i) => toInt(v, `${src} r_next[${i}]`) !== r[i])) throw new Error(`level ${src}: r_next differs`);
    const out = { var: {}, breach: {} };
    for (const m of METHODS) {
      const v = s[`${m}_var`], b = s[`${m}_var_breach`];
      if (!v || !b) throw new Error(`level ${src}: method ${m} missing`);
      if (v.length !== n || b.length !== n) throw new Error(`level ${src} ${m}: length ${v.length}/${b.length}, expected ${n}`);
      out.var[m] = v.map((x, i) => toInt(x, `${src} ${m}_var[${i}]`));
      out.breach[m] = b.map((x, i) => {
        if (x === 0 || x === false) return '0';
        if (x === 1 || x === true) return '1';
        throw new Error(`${src} ${m}_var_breach[${i}]: ${x}`);
      }).join('');
    }
    levels[key] = out;
  }
  if (!meta?.exported || !meta?.git_sha) throw new Error('meta.json: exported or git_sha missing');
  return {
    source: 'Aegis: risk (github.com/priyanshu-mishra/aegis), published backtest priyanshu-mishra.github.io/aegis/data/var.json; equal-weight SPY, TLT, GLD, USO; next-day return against each method\'s one-day VaR',
    license: 'MIT',
    exported: meta.exported,
    git_sha: meta.git_sha,
    scale: SCALE,
    methods: METHODS,
    dates,
    r,
    levels,
  };
}

/** Compact but diffable: one top-level key per line, arrays inline. */
function serialise(o) {
  const lines = Object.entries(o).map(([k, v]) => {
    if (k === 'levels') {
      const lv = Object.entries(v).map(([L, { var: vv, breach }]) => {
        const vs = Object.entries(vv).map(([m, a]) => `      ${JSON.stringify(m)}:${JSON.stringify(a)}`).join(',\n');
        const bs = Object.entries(breach).map(([m, a]) => `      ${JSON.stringify(m)}:${JSON.stringify(a)}`).join(',\n');
        return `  ${JSON.stringify(L)}:{\n    "var":{\n${vs}\n    },\n    "breach":{\n${bs}\n    }\n  }`;
      }).join(',\n');
      return `"levels":{\n${lv}\n}`;
    }
    return `${JSON.stringify(k)}:${JSON.stringify(v)}`;
  });
  return `{\n${lines.join(',\n')}\n}\n`;
}

try {
  const [varJson, meta] = await Promise.all([get('var.json'), get('meta.json')]);
  const data = build(varJson, meta);
  const text = serialise(data);
  JSON.parse(text);
  const raw = Buffer.byteLength(text), gz = gzipSync(text).length;
  if (raw > BUDGET_RAW || gz > BUDGET_GZ) warn(`over budget: ${raw} B raw, ${gz} B gzip (budget ${BUDGET_RAW} / ${BUDGET_GZ})`);
  const prev = existsSync(OUT) ? readFileSync(OUT, 'utf8') : null;
  if (prev === text) console.log('snapshot-var: unchanged');
  else writeFileSync(OUT, text);
  console.log(`snapshot-var: ${data.dates.length} days, ${data.dates[0]} to ${data.dates.at(-1)}, exported ${data.exported}, git ${data.git_sha}`);
  console.log(`snapshot-var: ${raw} B raw, ${gz} B gzip -> public/data/aegis-var.json`);
  for (const [L] of LEVELS) {
    console.log(`  ${L}%  ` + METHODS.map((m) => `${m} ${[...data.levels[L].breach[m]].filter((c) => c === '1').length}`).join('  '));
  }
} catch (err) {
  warn(`${err instanceof Error ? err.message : err}; ${existsSync(OUT) ? 'kept the existing file' : 'no file written'}`);
}
process.exit(0);
