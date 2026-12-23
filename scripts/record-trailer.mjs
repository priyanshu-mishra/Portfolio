#!/usr/bin/env node
/**
 * Records a 30-second site trailer from the live WebGL stage against an already running dev server,
 * then transcodes it with ffmpeg into public/trailer.mp4 (+ public/trailer-poster.jpg).
 *
 * Usage:
 *   NO_PROXY=localhost,127.0.0.1 node scripts/record-trailer.mjs [--soft] [--out=public/trailer.mp4]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, FULL_CHROME, launch, parseArgs, sleep } from './qa/lib.mjs';

const args = parseArgs();
const ROOT = process.cwd();
const OUT_MP4 = path.resolve(ROOT, typeof args.out === 'string' ? args.out : 'public/trailer.mp4');
const OUT_POSTER = path.resolve(ROOT, 'public/trailer-poster.jpg');
const USE_SOFT = Boolean(args.soft);

function findFfmpeg() {
  for (const cand of [process.env.FFMPEG, '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg']) {
    if (!cand) continue;
    try {
      execFileSync(cand, ['-version'], { stdio: 'ignore' });
      return cand;
    } catch { /* try next */ }
  }
  throw new Error('ffmpeg not found. Install ffmpeg or set FFMPEG=/path/to/ffmpeg.');
}

async function smoothScrollTo(page, targetY, durationMs) {
  await page.evaluate(({ targetY, durationMs }) => new Promise((resolve) => {
    const startY = window.scrollY;
    const delta = targetY - startY;
    const t0 = performance.now();
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    function step(now) {
      const k = Math.min(1, (now - t0) / durationMs);
      window.scrollTo(0, startY + delta * ease(k));
      if (k < 1) requestAnimationFrame(step); else resolve();
    }
    requestAnimationFrame(step);
  }), { targetY, durationMs });
}

async function scrollToSectionId(page, id, durationMs) {
  const y = await page.evaluate((id) => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + window.scrollY : 0;
  }, id);
  await smoothScrollTo(page, y, durationMs);
}

async function main() {
  const ffmpeg = findFfmpeg();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-trailer-'));
  console.log(`Recording trailer against ${BASE} (${USE_SOFT ? 'SwiftShader' : 'Metal GPU'})...`);

  const browser = await launch({
    gpu: !USE_SOFT,
    executablePath: fs.existsSync(FULL_CHROME) ? FULL_CHROME : undefined,
  });

  let videoPath = null;
  let trimSec = 0;

  try {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
      recordVideo: { dir: tmpDir, size: { width: 1280, height: 720 } },
    });
    const page = await ctx.newPage();
    const tRec0 = performance.now();

    await page.goto(`${BASE}/?qa`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__stage && window.__stage.live.running, null, { timeout: 30000, polling: 50 });
    trimSec = Math.max(0, (performance.now() - tRec0) / 1000 - 0.15);

    // 1. Cold open intro -> Hero settle (~8s)
    await page.waitForFunction(
      () => {
        const ph = window.__stage?.live.intro.phase;
        return ph === 'done' || ph === 'fallback' || ph === 'off';
      },
      null,
      { timeout: 12000, polling: 80 },
    );
    await sleep(300);

    // 2. Path: Abu Dhabi -> New York -> Frankfurt (~7.5s)
    await scrollToSectionId(page, 'path', 1000);
    for (const city of [1, 2, 4]) { await page.evaluate((c) => window.__stage.flyTo(c), city); await sleep(1900); }

    // 3. Three project screens (~6.5s)
    // Work is pinned: a project's own link opens it
    for (const slug of ['naval-telemetry', 'aegis', 'apex-arena']) { await page.evaluate((h) => { window.location.hash = h; }, `work-${slug}`); await sleep(2000); }

    // 4. The playground: the iris, then a hand along the shelf of rooms (~6s)
    await scrollToSectionId(page, 'side', 800);
    await sleep(400);
    const click = async (sel) => { const r = await page.locator(sel).first().boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); };
    await click('.toy-names li:nth-child(3) button'); await sleep(700);
    await click('.toy .btn'); await sleep(700);
    const top = await page.evaluate(() => document.querySelector('.shelf').getBoundingClientRect().top + window.scrollY - 70);
    await smoothScrollTo(page, top, 800);
    for (const x of [230, 420, 760, 930]) { await page.mouse.move(x, 420, { steps: 10 }); await sleep(560); }

    // 5. Contact (~2.5s)
    await scrollToSectionId(page, 'contact', 1000);
    await sleep(3000);

    const video = page.video();
    await ctx.close();
    videoPath = video ? await video.path() : null;
  } finally {
    await browser.close();
  }

  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error('Playwright failed to produce a recorded .webm file.');
  }

  fs.mkdirSync(path.dirname(OUT_MP4), { recursive: true });
  execFileSync(
    ffmpeg,
    [
      '-ss', trimSec.toFixed(2),
      '-i', videoPath,
      '-t', '30',
      '-r', '30',
      '-c:v', 'libx264',
      '-profile:v', 'main',
      '-pix_fmt', 'yuv420p',
      '-preset', 'slow',
      '-crf', '28',
      '-maxrate', '1600k',
      '-bufsize', '3200k',
      '-movflags', '+faststart',
      '-an',
      '-y',
      OUT_MP4,
    ],
    { stdio: 'inherit' },
  );

  execFileSync(
    ffmpeg,
    ['-ss', '10', '-i', OUT_MP4, '-frames:v', '1', '-q:v', '4', '-update', '1', '-y', OUT_POSTER],
    { stdio: 'inherit' },
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });

  const mp4Size = fs.statSync(OUT_MP4).size;
  const posterSize = fs.statSync(OUT_POSTER).size;
  console.log(`Saved ${path.relative(ROOT, OUT_MP4)} (${(mp4Size / 1024 / 1024).toFixed(2)} MB) and ${path.relative(ROOT, OUT_POSTER)} (${(posterSize / 1024).toFixed(1)} KB).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
