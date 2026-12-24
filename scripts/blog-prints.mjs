// Photographs the live yarn of every post, for lists and share pictures. The blog's dev server must be running.
//   node scripts/blog-prints.mjs ../loose-threads [slug]
// Writes public/prints in the blog, and a small copy for this site's lists in public/blog.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { launch } from './qa/lib.mjs';
const [blog, only] = process.argv.slice(2);
if (!blog) { console.error('usage: node scripts/blog-prints.mjs <blog folder> [slug]'); process.exit(1); }
const { ART, BALL } = await import(pathToFileURL(resolve(blog, 'src/lib/art.ts')).href), out = resolve(blog, 'public/prints');
mkdirSync(out, { recursive: true }); mkdirSync('public/blog', { recursive: true });
const browser = await launch({ gpu: true }), all = Object.entries({ ...ART, thread: BALL }).filter(([slug]) => !only || slug === only), files = []; // written at the end: the dev server reloads when a file changes
for (const [w, h, s, end] of [[1200, 960, 1.2, ''], [1200, 630, 0.7875, '-share']]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })).newPage();
  await page.goto('http://localhost:4321/loose-threads/about/'); await page.waitForTimeout(1500);
  for (const [slug, look] of all) {
    await page.evaluate(async ([look, w, h, s]) => {
      const { thread } = await import('/loose-threads/src/scripts/thread.ts');
      document.body.innerHTML = '<div class="stage"><canvas style="position:fixed;inset:0;width:100vw;height:100vh;opacity:1"></canvas></div>'; document.querySelectorAll('astro-dev-toolbar').forEach((e) => e.remove());
      thread(document.querySelector('canvas'), [look], () => ({ x: (w - 1000 * s) / 2, y: (h - 800 * s) / 2, s })); await new Promise((r) => setTimeout(r, 350));
    }, [look, w, h, s]);
    const shot = await page.screenshot({ type: 'png' });
    files.push([sharp(shot).webp({ quality: 80 }), `${out}/${slug}${end}.webp`]);
    if (!end && slug !== 'thread') files.push([sharp(shot).resize(720).webp({ quality: 78 }), `public/blog/${slug}.webp`]);
  }
}
await browser.close(); await Promise.all(files.map(([img, to]) => img.toFile(to))); console.log(`${all.length} printed`); process.exit(0);
