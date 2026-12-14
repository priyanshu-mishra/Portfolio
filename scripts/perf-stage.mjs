#!/usr/bin/env node
/**
 * Perf harness for the stage (docs/research/phase2-blueprint.md, P4).
 *   node scripts/perf-stage.mjs [--engine=classic|sim|both] [--out=<dir>] [--sweep=<seconds>] [--phone=0]
 * Real GPU (--use-angle=metal), intro skipped, 10 s scroll sweep p 0->4->0 per configuration, then __stage.perf().
 * Sim configurations are skipped (reported) while __stage.engine !== 'sim'.
 * Budget (when sim exists): sim T2 dt p90 <= 1.3 x classic p90, GPU ms p50 <= 6, and sim pass <= 1 ms at T2. T3 is informational.
 */
import path from 'node:path';
import fs from 'node:fs';
import { parseArgs, outDir, launch, newPage, gotoStage, sleep, writeJson, pct, FULL_CHROME } from './qa/lib.mjs';

const args = parseArgs();
const OUT = outDir(args);
const SWEEP_S = Number(args.sweep || 10);
const which = typeof args.engine === 'string' ? args.engine : 'both';

const configs = [];
if (which === 'classic' || which === 'both') configs.push({ name: 'classic', mode: { engine: 'classic' } });
if (which === 'sim' || which === 'both') for (const t of [1, 2, 3]) configs.push({ name: `sim T${t}`, mode: { engine: 'sim', tier: t }, sim: true });

async function rendererOf(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const d = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
}

async function sweep(page, seconds) {
  return page.evaluate(async (seconds) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const dts = [];
    const simMs = [];
    let last = performance.now();
    const t0 = last;
    await new Promise((resolve) => {
      const tick = (now) => {
        const d = now - last; last = now;
        if (d < 250) {
          dts.push(d);
          const st = window.__sim?.stats?.();
          if (st?.timer && st.simMs > 0) simMs.push(st.simMs);
        }
        const u = (now - t0) / (seconds * 1000);
        if (u >= 1) { resolve(); return; }
        const tri = u < 0.5 ? u * 2 : 2 - u * 2;
        window.scrollTo(0, tri * max);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    window.scrollTo(0, 0);
    return { dts, simMs };
  }, seconds);
}

async function runOne(browser, cfg, viewport, dpr) {
  const page = await newPage(browser, { viewport, dpr, mobile: viewport.width < 600 });
  try {
    await gotoStage(page, '/', cfg.mode, { timeout: 40000 });
    const eng = await page.evaluate(() => ({ engine: window.__stage.engine, tier: window.__stage.tier, count: window.__stage.count }));
    if (cfg.sim && eng.engine !== 'sim') return { skipped: `engine is "${eng.engine}" (sim not available yet)` };
    await sleep(2500); // calibration / warm-up
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(500);
    const { dts, simMs } = await sweep(page, SWEEP_S);
    const perf = await page.evaluate(() => window.__stage.perf());
    const renderer = await rendererOf(page);
    return {
      engine: eng.engine, tier: eng.tier, count: eng.count, renderer, frames: dts.length,
      sweepDtP50: +pct(dts, 0.5).toFixed(2), sweepDtP90: +pct(dts, 0.9).toFixed(2),
      dtP50: +perf.dtP50.toFixed(2), dtP90: +perf.dtP90.toFixed(2),
      gpuMsP50: perf.gpuMsP50 == null ? null : +perf.gpuMsP50.toFixed(2),
      simMsP50: simMs.length ? +pct(simMs, 0.5).toFixed(3) : null,
      perfFrames: perf.frames,
    };
  } finally { await page.context().close(); }
}

async function launchGpu() {
  let browser = await launch({ gpu: true });
  let probe = await newPage(browser);
  await probe.goto('about:blank');
  let r = await rendererOf(probe);
  await probe.context().close();
  if (/swiftshader|llvmpipe|software/i.test(r) && fs.existsSync(FULL_CHROME) && !process.env.PW_CHROMIUM) {
    await browser.close();
    browser = await launch({ gpu: true, executablePath: FULL_CHROME, args: ['--headless=new'] , headless: false });
    probe = await newPage(browser);
    await probe.goto('about:blank');
    r = await rendererOf(probe);
    await probe.context().close();
    return { browser, renderer: r, note: 'headless shell had no hardware GL; used full Chrome for Testing' };
  }
  return { browser, renderer: r, note: '' };
}

const { browser, renderer, note } = await launchGpu();
console.log(`renderer: ${renderer}${note ? ` (${note})` : ''}`);
const report = { renderer, note, sweepSeconds: SWEEP_S, startedAt: new Date().toISOString(), passes: {} };
const passes = [{ name: 'desktop 1440x900 dpr1', viewport: { width: 1440, height: 900 }, dpr: 1 }];
if (args.phone !== '0') passes.push({ name: 'phone 390x844 dpr3', viewport: { width: 390, height: 844 }, dpr: 3 });

try {
  for (const ps of passes) {
    report.passes[ps.name] = {};
    for (const cfg of configs) {
      process.stdout.write(`[${ps.name}] ${cfg.name} ... `);
      let res;
      try { res = await runOne(browser, cfg, ps.viewport, ps.dpr); } catch (e) { res = { error: String(e.message || e).split('\n')[0] }; }
      report.passes[ps.name][cfg.name] = res;
      console.log(res.skipped ? `skip (${res.skipped})` : res.error ? `error ${res.error}` : `dt p50 ${res.dtP50} p90 ${res.dtP90} ms, gpu ${res.gpuMsP50 ?? 'n/a'}`);
    }
  }
} finally { await browser.close(); }

// budget
const fails = [];
for (const [pname, rows] of Object.entries(report.passes)) {
  const c = rows.classic, t2 = rows['sim T2'];
  if (c && t2 && !t2.skipped && !t2.error && !c.error) {
    if (t2.dtP90 > 1.3 * c.dtP90) fails.push(`${pname}: sim T2 dt p90 ${t2.dtP90} > 1.3 x classic ${c.dtP90}`);
    if (t2.gpuMsP50 != null && t2.gpuMsP50 > 6) fails.push(`${pname}: sim T2 gpu ${t2.gpuMsP50} ms > 6`);
    if (t2.simMsP50 != null && t2.simMsP50 > 1) fails.push(`${pname}: sim T2 sim pass ${t2.simMsP50} ms > 1`);
  }
  for (const [n, r] of Object.entries(rows)) if (r.error) fails.push(`${pname}/${n}: ${r.error}`);
}
report.failures = fails;

const pad = (s, n) => String(s).padEnd(n);
console.log('\n' + pad('pass', 24) + pad('config', 10) + pad('dt p50', 9) + pad('dt p90', 9) + pad('gpu ms p50', 12) + pad('sim ms p50', 12) + 'frames');
for (const [pname, rows] of Object.entries(report.passes)) {
  for (const [n, r] of Object.entries(rows)) {
    console.log(pad(pname, 24) + pad(n, 10) + (r.skipped ? `skipped: ${r.skipped}` : r.error ? `error: ${r.error}` : pad(r.dtP50, 9) + pad(r.dtP90, 9) + pad(r.gpuMsP50 ?? 'n/a', 12) + pad(r.simMsP50 ?? 'n/a', 12) + r.perfFrames));
  }
}
writeJson(path.join(OUT, 'perf-report.json'), report);
if (fails.length) { console.log('\nBUDGET/ERRORS:\n' + fails.join('\n')); process.exit(1); }
console.log(`\nreport: ${path.join(OUT, 'perf-report.json')}`);
