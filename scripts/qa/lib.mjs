/**
 * Shared helpers for scripts/qa-stage.mjs and scripts/perf-stage.mjs.
 * Playwright against the already running dev server (never starts one).
 */
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const BASE = process.env.QA_BASE || 'http://localhost:3000';
export const DEFAULT_OUT = path.join(os.tmpdir(), 'portfolio-qa');
export const DEFAULT_CHROMIUM = `${os.homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
export const FULL_CHROME = `${os.homedir()}/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;

export const SOFT_GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--proxy-bypass-list=localhost,127.0.0.1'];
export const GPU_ARGS = ['--use-angle=metal', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--proxy-bypass-list=localhost,127.0.0.1'];

// ── args ──
export function parseArgs(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (m) o[m[1]] = m[2] === undefined ? true : m[2]; else o._.push(a);
  }
  return o;
}

export function outDir(args) {
  const d = typeof args.out === 'string' ? args.out : DEFAULT_OUT;
  fs.mkdirSync(d, { recursive: true });
  return d;
}

// ── browser ──
/**
 * Launch Chromium. opts: { gpu: false (software GL) | true (real GPU), executablePath, args: [], headless }.
 * Returns a Playwright Browser. Reused by qa-stage and perf-stage.
 */
export async function launch(opts = {}) {
  const { chromium } = require('playwright');
  const executablePath = opts.executablePath || process.env.PW_CHROMIUM || DEFAULT_CHROMIUM;
  const args = [...(opts.gpu ? GPU_ARGS : SOFT_GL_ARGS), ...(opts.args || [])];
  return chromium.launch({ executablePath, headless: opts.headless ?? true, args });
}

/** A fresh context + page. Intro is skipped unless `intro: true`. */
export async function newPage(browser, o = {}) {
  const ctx = await browser.newContext({
    viewport: o.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: o.dpr || 1,
    reducedMotion: o.reduced ? 'reduce' : 'no-preference',
    isMobile: !!o.mobile,
    hasTouch: !!o.mobile,
  });
  if (!o.intro) await ctx.addInitScript(() => { try { sessionStorage.setItem('intro:seen', '1'); } catch { /* ignore */ } });
  for (const s of o.init || []) await ctx.addInitScript(s);
  const page = await ctx.newPage();
  const logs = { errors: [], warnings: [], pageErrors: [] };
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'error') logs.errors.push(m.text());
    else if (t === 'warning') logs.warnings.push(m.text());
  });
  page.on('pageerror', (e) => logs.pageErrors.push(String(e && e.message || e)));
  page.logs = logs;
  return page;
}

/** URL builder; everything carries ?qa. mode: { engine: 'classic'|'sim', tier } */
export function url(route, mode = {}, extra = '') {
  const q = ['qa'];
  if (mode.engine) q.push(`engine=${mode.engine}`);
  if (mode.tier) q.push(`tier=${mode.tier}`);
  if (extra) q.push(extra);
  return `${BASE}${route}${route.includes('?') ? '&' : '?'}${q.join('&')}`;
}

export async function gotoStage(page, route, mode, o = {}) {
  await page.goto(url(route, mode, o.extra), { waitUntil: o.waitUntil || 'domcontentloaded', timeout: 60000 });
  if (o.noWait) return;
  await waitStage(page, o.timeout || 30000);
}

export async function waitStage(page, timeout = 30000) {
  await page.waitForFunction(() => window.__stage && window.__stage.live.running, null, { timeout, polling: 100 });
}

/** The engine the page actually ended up with. */
export const engineOf = (page) => page.evaluate(() => ({ engine: window.__stage?.engine, tier: window.__stage?.tier, count: window.__stage?.count }));

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Section scroll: p 0..4 → about, path, work, side, contact. */
export async function scrollToSection(page, p) {
  const id = ['about', 'path', 'work', 'side', 'contact'][p];
  await page.evaluate((id) => { const el = document.getElementById(id); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'instant' }); }, id);
}

/** Wait for goalP/p to settle after a scroll. */
export async function waitP(page, timeout = 8000) {
  await page.waitForFunction(() => { const l = window.__stage.live; return Math.abs(l.p - l.goalP) < 0.01; }, null, { timeout, polling: 100 }).catch(() => {});
}

// ── places ──
/** PLACES from content/path.ts, in order. Parsed from source so this stays plain node. */
export function loadPlaces() {
  const src = fs.readFileSync(path.join(ROOT, 'content/path.ts'), 'utf8');
  const out = [];
  const re = /id: '([^']+)', name: '([^']+)'/g;
  let m;
  while ((m = re.exec(src))) out.push({ id: m[1], name: m[2] });
  return out;
}

/** Notes this server actually shows. Drafts exist in development and are left out of a production build. */
const NOTES = fs.readdirSync(path.join(ROOT, 'content/writing')).filter((x) => x.endsWith('.mdx') && !x.startsWith('_')).sort()
  .map((x) => ({ slug: x.replace(/\.mdx$/, ''), draft: /^draft:\s*true/m.test(fs.readFileSync(path.join(ROOT, 'content/writing', x), 'utf8')) }));
export async function allWritingSlugs() {
  const d = NOTES.find((n) => n.draft), shown = d && (await fetch(`${BASE}/writing/${d.slug}`)).ok;
  return NOTES.filter((n) => shown || !n.draft).map((n) => n.slug);
}
export const firstWritingSlug = () => NOTES.find((n) => !n.draft)?.slug ?? null;

// ── images (sharp decodes PNG; no browser round trip) ──
async function raw(buf) {
  const sharp = require('sharp');
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** Fraction (0..1) of pixels whose max channel delta exceeds `tol`. */
export async function diffFrac(a, b, tol = 10) {
  const A = await raw(a), B = await raw(b);
  if (A.w !== B.w || A.h !== B.h) return 1;
  let n = 0;
  for (let i = 0; i < A.data.length; i += 3) {
    if (Math.abs(A.data[i] - B.data[i]) > tol || Math.abs(A.data[i + 1] - B.data[i + 1]) > tol || Math.abs(A.data[i + 2] - B.data[i + 2]) > tol) n++;
  }
  return n / (A.w * A.h);
}

/** Fraction of pixels that differ from the dominant (background) colour by more than `tol`. */
export async function inkFrac(buf, tol = 14) {
  const A = await raw(buf);
  const hist = new Map();
  for (let i = 0; i < A.data.length; i += 3) {
    const k = ((A.data[i] >> 3) << 10) | ((A.data[i + 1] >> 3) << 5) | (A.data[i + 2] >> 3);
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  let bk = 0, bn = -1;
  for (const [k, n] of hist) if (n > bn) { bn = n; bk = k; }
  const br = ((bk >> 10) & 31) << 3, bg = ((bk >> 5) & 31) << 3, bb = (bk & 31) << 3;
  let n = 0;
  for (let i = 0; i < A.data.length; i += 3) {
    if (Math.abs(A.data[i] - br) > tol + 7 || Math.abs(A.data[i + 1] - bg) > tol + 7 || Math.abs(A.data[i + 2] - bb) > tol + 7) n++;
  }
  return n / (A.w * A.h);
}

/** Boolean cell grid: a cell is on when any pixel differs from `bg` by > tol. */
export async function cellMask(buf, cell = 8, bg = [238, 236, 230], tol = 40) {
  const A = await raw(buf);
  const cw = Math.ceil(A.w / cell), ch = Math.ceil(A.h / cell);
  const m = new Uint8Array(cw * ch);
  for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
    const i = (y * A.w + x) * 3;
    if (Math.abs(A.data[i] - bg[0]) > tol || Math.abs(A.data[i + 1] - bg[1]) > tol || Math.abs(A.data[i + 2] - bg[2]) > tol) m[((y / cell) | 0) * cw + ((x / cell) | 0)] = 1;
  }
  return { m, cw, ch };
}

export function iou(a, b) {
  let i = 0, u = 0;
  for (let k = 0; k < a.length; k++) { const x = a[k], y = b[k]; if (x && y) i++; if (x || y) u++; }
  return u ? i / u : 0;
}

// ── check runner / report ──
export async function runCheck(name, fn, ctx) {
  const t0 = Date.now();
  const res = { name, status: 'pass', ms: 0, notes: [], data: {} };
  const check = (cond, msg) => { if (!cond) { res.status = 'fail'; res.notes.push(`FAIL: ${msg}`); } return !!cond; };
  const info = (msg) => res.notes.push(msg);
  const skip = (why) => { res.status = 'skip'; res.notes.push(`SKIP: ${why}`); };
  try { await fn({ ...ctx, check, info, skip, data: res.data, res }); }
  catch (e) { res.status = 'fail'; res.notes.push(`ERROR: ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`); }
  res.ms = Date.now() - t0;
  return res;
}

export function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2));
}

export const pct = (a, q) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
