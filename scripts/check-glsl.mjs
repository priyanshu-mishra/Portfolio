#!/usr/bin/env node
/**
 * Fails the build if any GLSL smoothstep(a, b, x) has numeric-literal edges with a >= b.
 * A reversed smoothstep is undefined behaviour in GLSL; in the v3 prototype it produced NaN
 * and invisible particles on one GPU. Write reverse fades as 1.0 - smoothstep(lo, hi, x).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const DIRS = ['components/stage', 'components/kit'];
const NUM = String.raw`[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?`;
const CALL = new RegExp(String.raw`smoothstep\s*\(\s*(${NUM})\s*,\s*(${NUM})\s*,`, 'g');

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|mjs|js|glsl)$/.test(name)) files.push(p);
  }
};
DIRS.forEach((d) => walk(join(ROOT, d)));

let checked = 0;
const bad = [];
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(CALL)) {
    checked++;
    const a = Number(m[1]), b = Number(m[2]);
    if (!(a < b)) {
      const line = src.slice(0, m.index).split('\n').length;
      bad.push(`${relative(ROOT, file)}:${line}  ${m[0]}  (edge0 ${a} >= edge1 ${b})`);
    }
  }
}

if (bad.length) {
  console.error(`check-glsl: ${bad.length} reversed smoothstep call(s). Use 1.0 - smoothstep(lo, hi, x).\n  ${bad.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-glsl: ${checked} smoothstep call(s) with literal edges in ${files.length} file(s), all edge0 < edge1.`);
