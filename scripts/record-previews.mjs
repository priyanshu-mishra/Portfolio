/**
 * Records the hover previews: the public project sites and, for projects without one, the scene on their page here.
 *   node scripts/record-previews.mjs [slug ...]
 * The scenes need this site running (QA_BASE, http://localhost:3000 by default).
 * Writes public/previews/<slug>.mp4 (960x600, muted H.264) and <slug>.webp, and stamps the date
 * in components/hub/preview/recorded.json. Needs ffmpeg and cwebp on the PATH.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, launch, sleep } from './qa/lib.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/previews');
const STAMP = path.join(ROOT, 'components/hub/preview/recorded.json');
const SITE = 'https://priyanshu-mishra.github.io/';

/** A drawn pointer: the headless browser has none, and without one a slider seems to move itself. */
const CURSOR = () => addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.style.cssText = 'position:fixed;left:-40px;top:-40px;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:rgba(255,90,69,.35);border:2px solid #FF5A45;z-index:2147483647;pointer-events:none;transition:transform .15s';
  document.body.append(c);
  addEventListener('mousemove', (e) => { c.style.left = `${e.clientX}px`; c.style.top = `${e.clientY}px`; }, true);
  addEventListener('mousedown', () => { c.style.transform = 'scale(.6)'; }, true);
  addEventListener('mouseup', () => { c.style.transform = ''; }, true);
});

const smooth = (page, top, ms) => page.evaluate(([top, ms]) => new Promise((done) => {
  const from = scrollY, t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    scrollTo({ top: from + (top - from) * e, behavior: 'instant' });
    if (k < 1) requestAnimationFrame(step); else done();
  };
  requestAnimationFrame(step);
}), [top, ms]);

/** Playwright's own `steps` all land at once; this moves the pointer over real time. */
let pointer = [600, 700];
async function glide(page, x, y, ms) {
  const [x0, y0] = pointer, n = Math.max(1, Math.round(ms / 16));
  for (let i = 1; i <= n; i++) {
    const k = i / n, e = k * k * (3 - 2 * k);
    await page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e);
    await sleep(16);
  }
  pointer = [x, y];
}
const jump = (page, top) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top);
const topOf = async (loc, offset) => (await loc.evaluate((el) => el.getBoundingClientRect().top + scrollY)) - offset;
const centre = async (loc) => { const b = await loc.boundingBox(); if (!b) throw new Error('element not on screen'); return { ...b, cx: b.x + b.width / 2, cy: b.y + b.height / 2 }; };

/** A scene from this site with the page around it hidden. `live` is the stage's own state (?qa), `tween` moves one of its numbers. */
const scene = (slug, poster, run, crop = '1200:750:400:110') => ({
  poster, page: `${BASE}/work/${slug}?qa`, viewport: { width: 1600, height: 1000 }, crop, crf: '34', plain: true,
  async set(page) { await page.addStyleTag({ content: 'body > *:not(canvas):not(:has(canvas)), main, header, nav, nextjs-portal { opacity: 0 !important; }' }); await sleep(4500); }, run,
});
const tween = (page, key, from, to, ms) => page.evaluate(([key, from, to, ms]) => new Promise((done) => {
  const t0 = performance.now(), step = (now) => { const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k); window.__stage.live.workCtrl[key] = from + (to - from) * e; if (k < 1) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step);
}), [key, from, to, ms]);

/** Each take: `set` happens off camera, `run` is the 6 to 9 seconds that are kept. `poster` is seconds into the take. */
const TAKES = {
  // 2020 again: drag the step size and watch the range learn faster or slower.
  aegis: {
    url: 'aegis/', poster: 4.2,
    async set(page) {
      const sliders = page.locator('input[type=range]');
      await jump(page, await topOf(sliders.nth(1), 190));
      await sleep(2000);
    },
    async run(page) {
      const s = await centre(page.locator('input[type=range]').nth(2));
      const at = (k) => [s.x + s.width * k, s.cy];
      await glide(page, s.x + 260, s.cy + 140, 0);
      await sleep(300);
      await glide(page, ...at(0.33), 700);
      await page.mouse.down();
      await glide(page, ...at(0.96), 1900);
      await sleep(500);
      await glide(page, ...at(0.04), 2300);
      await sleep(500);
      await glide(page, ...at(0.33), 800);
      await page.mouse.up();
      await sleep(700);
    },
  },
  // From the run graph down to the ratios, then open one number to its formula and inputs.
  'aegis-credit': {
    url: 'agentic-credit-platform/#research', poster: 3.4,
    async set(page) {
      await jump(page, await topOf(page.getByText('Multi-Agent Execution Graph', { exact: false }).first(), 130));
      await sleep(1500);
    },
    async run(page) {
      await glide(page, 700, 480, 0);
      await sleep(900);
      const cell = page.getByRole('button', { name: /^4\.72x/ }).first();
      await smooth(page, await topOf(cell, 420), 2200);
      await sleep(400);
      const c = await centre(cell);
      await glide(page, c.cx, c.cy, 900);
      await sleep(500);
      await page.mouse.down(); await page.mouse.up();
      await sleep(3000);
    },
  },
  // The threshold drops until almost everything is an alarm, then rises until only the worst are.
  'naval-telemetry': scene('naval-telemetry', 3, async (page) => { await sleep(700); await tween(page, 'navalThreshold', 0.52, 0.26, 1700); await sleep(900); await tween(page, 'navalThreshold', 0.26, 0.84, 2600); await sleep(1800); }),
  // All five pages, then three of them one at a time.
  veritas: scene('veritas', 2.6, async (page) => { await sleep(1300); for (const k of [0, 2, 4, -1]) { await page.evaluate((k) => { window.__stage.live.workCtrl.veritasPick = k; }, k); await sleep(k < 0 ? 900 : 1900); } }, '1040:650:540:70'),
  kodu: scene('kodu', 2.2, async (page) => { for (let i = 0; i < 3; i++) { await sleep(900); await page.evaluate(() => { window.__stage.live.workCtrl.koduSeq++; }); await sleep(1500); } }),
  // Interest rates go up by 2.5 points and the thinnest deals give way.
  'data-centre-finance': scene('data-centre-finance', 4.4, async (page) => { await sleep(900); await tween(page, 'dcShockBp', 0, 250, 3200); await sleep(1500); await tween(page, 'dcShockBp', 250, 0, 1500); await sleep(600); }),
  // The market, then the button that crashes it.
  'apex-arena': {
    url: 'Apex-Arena/', poster: 5.2,
    async set() { await sleep(2000); },
    async run(page) {
      const b = await centre(page.getByRole('button', { name: 'Crash the market' }));
      // click early: left alone, the site soon starts a crash of its own
      await glide(page, b.cx - 160, b.cy - 120, 0);
      await sleep(500);
      await glide(page, b.cx, b.cy, 600);
      await sleep(150);
      await page.mouse.down(); await page.mouse.up();
      await sleep(6200);
    },
  },
  // The demo reads two quiz receipts: one it gets right, then the one it gets wrong.
  'better-with-less': {
    url: 'better-with-less-demo/?present#/open', poster: 7.6,
    viewport: { width: 1280, height: 800 }, // the presenter stage needs at least 1280x720
    async set() { await sleep(2500); },
    async run(page) {
      await sleep(300);
      for (const wait of [900, 1900, 900, 4500]) { await page.keyboard.press('ArrowRight'); await sleep(wait); }
    },
  },
};

async function record(browser, slug) {
  const take = TAKES[slug];
  const viewport = take.viewport ?? { width: 1000, height: 625 };
  const ctx = await browser.newContext({ viewport });
  if (!take.plain) await ctx.addInitScript(CURSOR);
  const page = await ctx.newPage();
  await page.goto(take.page ?? SITE + take.url, { waitUntil: 'networkidle', timeout: 90000 });
  await page.evaluate(() => document.fonts.ready);
  await take.set(page);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `preview-${slug}-`));
  const frames = [];
  const cdp = await ctx.newCDPSession(page);
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = path.join(tmp, `${String(frames.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t: metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: viewport.width, maxHeight: viewport.height });
  await take.run(page);
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await ctx.close();
  if (frames.length < 10) throw new Error(`${slug}: only ${frames.length} frames`);

  // the screencast sends a frame only when something changes, so each one carries its own duration
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? Math.max(end, f.t + 0.04)) - f.t).toFixed(3)}`).join('\n');
  // the concat demuxer drops the last duration unless the last frame is listed again
  fs.writeFileSync(path.join(tmp, 'list.txt'), `${list}\nfile '${frames.at(-1).file}'`);
  const mp4 = path.join(OUT, `${slug}.mp4`), webp = path.join(OUT, `${slug}.webp`);
  const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
  ff('-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-t', '9', '-vf', `${take.crop ? `crop=${take.crop},` : ''}fps=25,scale=960:600:flags=lanczos,format=yuv420p`,
    '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', take.crf ?? '27', '-movflags', '+faststart', mp4);
  ff('-ss', String(take.poster), '-i', mp4, '-frames:v', '1', path.join(tmp, 'poster.png'));
  execFileSync('cwebp', ['-quiet', '-q', '78', path.join(tmp, 'poster.png'), '-o', webp]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(slug, `${frames.length} frames`, `${Math.round(fs.statSync(mp4).size / 1024)} KB mp4`, `${Math.round(fs.statSync(webp).size / 1024)} KB poster`);
}

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.dirname(STAMP), { recursive: true });
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TAKES);
const unknown = wanted.filter((s) => !TAKES[s]);
if (unknown.length) throw new Error(`unknown slug: ${unknown.join(', ')}`);
const browser = await launch({ gpu: true });
try {
  for (const slug of wanted) await record(browser, slug);
  const stamp = fs.existsSync(STAMP) ? JSON.parse(fs.readFileSync(STAMP, 'utf8')) : {};
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  for (const slug of wanted) stamp[slug] = today;
  fs.writeFileSync(STAMP, `${JSON.stringify(stamp, null, 2)}\n`);
} finally {
  await browser.close();
}
