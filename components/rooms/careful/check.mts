import assert from 'node:assert/strict';
// @ts-expect-error the installed @types/node predates registerHooks
import { registerHooks } from 'node:module';
registerHooks({ resolve: (spec: string, ctx: unknown, next: (s: string, c: unknown) => unknown) => next(/^\.\/[\w-]+$/.test(spec) ? `${spec}.ts` : spec, ctx) });
const { LEVELS, defaults, train } = await import('./sim');

for (const level of LEVELS) {
  const row: string[] = [];
  for (const which of ['def', 'fix'] as const) for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const t0 = performance.now();
    const { final } = train(level, defaults(level, which), seed);
    const last = final.frames[final.frames.length - 1], [got, of] = level.wanted(last.s), ms = performance.now() - t0;
    assert.ok(ms < 3000, `${level.id}: ${ms} ms`);
    const what = `${level.id} ${which} seed ${seed}: wanted ${got}/${of}, gamed ${level.gamed(last.s)}, asked ${last.total.toFixed(1)}`;
    if (which === 'def') assert.ok(got < of && level.gamed(last.s), `loophole expected. ${what}`);
    else assert.ok(got === of && !level.gamed(last.s), `intended behaviour expected. ${what}`);
    if (seed === 1) row.push(`${which}: ${got}/${of}, ${last.total.toFixed(1)} points, ${Math.round(ms)} ms`);
  }
  console.log(`ok ${level.id}. ${row.join(' | ')}`);
}
