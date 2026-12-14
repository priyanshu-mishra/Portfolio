// Validates content/now.ts. Node strips the types natively; run: node scripts/check-now.mjs
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { LOG, NOW, currentNow } from '../content/now.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (m) => errors.push(m);

const PARTIAL = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;
const FULL = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ['study', 'research', 'build', 'talk', 'move', 'site'];
const isRealDay = (s) => FULL.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const firstDay = (s) => { const [y, m = '01', d = '01'] = s.split('-'); return `${y}-${m}-${d}`; };

function checkSource(where, source) {
  if (!source || typeof source !== 'string') return fail(`${where}: missing source`);
  for (const token of source.split('; ')) {
    if (token.startsWith('https://')) continue;
    if (/^git [0-9a-f]{7,40}$/.test(token)) continue;
    const path = token.split(' ')[0];
    if (!existsSync(join(root, path))) fail(`${where}: source path does not exist: ${path}`);
  }
}
const checkHref = (where, href) => {
  if (href === undefined) return;
  if (href === '#' || href.startsWith('#') || href === '') fail(`${where}: bad href "${href}"`);
};

if (currentNow !== NOW[0]) fail('currentNow must be NOW[0]');
if (LOG.length === 0) fail('LOG is empty');

LOG.forEach((e, i) => {
  const w = `LOG[${i}] (${e.date})`;
  if (!PARTIAL.test(e.date)) fail(`${w}: bad date`);
  if (e.end !== undefined) {
    if (!PARTIAL.test(e.end)) fail(`${w}: bad end`);
    else if (e.end < e.date) fail(`${w}: end before date`);
  }
  if (!KINDS.includes(e.kind)) fail(`${w}: bad kind ${e.kind}`);
  if (!e.text) fail(`${w}: empty text`);
  if (!isRealDay(e.added)) fail(`${w}: added is not a real date: ${e.added}`);
  checkHref(w, e.href);
  checkSource(w, e.source);
  if (/—/.test(e.text)) fail(`${w}: em dash in text`);
  if (i > 0 && firstDay(e.date) > firstDay(LOG[i - 1].date)) fail(`${w}: not newest first`);
});

NOW.forEach((v, i) => {
  const w = `NOW[${i}] (${v.asOf})`;
  if (!isRealDay(v.asOf)) fail(`${w}: asOf is not a real date`);
  if (!v.headline) fail(`${w}: empty headline`);
  if (i > 0 && v.asOf >= NOW[i - 1].asOf) fail(`${w}: not newest first`);
  v.lines.forEach((l, j) => { checkHref(`${w} line ${j}`, l.href); checkSource(`${w} line ${j}`, l.source); });
});

if (errors.length) {
  console.error(errors.map((e) => `check-now: ${e}`).join('\n'));
  process.exit(1);
}
console.log(`check-now: ok (${LOG.length} log entries, ${NOW.length} versions)`);
