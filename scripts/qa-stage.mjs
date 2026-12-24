#!/usr/bin/env node
/**
 * QA harness for the stage (docs/research/phase2-blueprint.md, P4).
 *   node scripts/qa-stage.mjs [--engine=classic|sim|both] [--only=<check>[,<check>]] [--out=<dir>] [--baseline=<file>]
 * Runs against the dev server on http://localhost:3000 under software GL. Exit code 1 on any failure.
 * Sim runs request ?engine=sim&tier=1 and SKIP (reported, not failing) when __stage.engine !== 'sim'.
 */
import path from 'node:path';
import {
  parseArgs, outDir, launch, newPage, gotoStage, waitStage, engineOf, sleep, scrollToSection, waitP,
  loadPlaces, allWritingSlugs, firstWritingSlug, diffFrac, inkFrac, iou, runCheck, writeJson, url, BASE,
} from './qa/lib.mjs';

const args = parseArgs();
const OUT = outDir(args);
const PLACES = loadPlaces();
const CHECKS = ['intro', 'aim', 'pin', 'pickhold', 'reduced', 'routes', 'terrain', 'console', 'overflow', 'fallback'];
const only = typeof args.only === 'string' ? args.only.split(',').map((s) => (/^\d+$/.test(s) ? CHECKS[Number(s) - 1] : s)) : null;
if (only) for (const o of only) if (!CHECKS.includes(o)) { console.error(`unknown check "${o}"; have ${CHECKS.join(', ')}`); process.exit(2); }
const want = (n) => !only || only.includes(n);

// thresholds (blueprint)
const T = { introDoneMs: { classic: 8000, sim: 8000 }, iou: 0.85, aimRad: 0.03, terrainDiff: 0.01 };

// 28 picks: every place at least twice, with long-haul pairs (Bhubaneswar<->Istanbul, NYC<->Singapore, ...).
const N = PLACES.length;
const PICKS = [
  ...Array.from({ length: N - 1 }, (_, k) => k + 1),   // 1..10
  ...Array.from({ length: N - 1 }, (_, k) => N - 2 - k), // 9..0
  N - 1, 2, 9, 1, 8, 3, 7, 0,                           // long-haul tail
];
if (PICKS.length !== 28) throw new Error(`expected 28 picks, got ${PICKS.length}`);

// ── intro ──
// The opening has one name: the page's own heading. It must stay hidden until the dots have landed on it.
const DOUBLE_NAME_INIT = () => {
  window.__dbl = { samples: 0, viol: 0, at: [] };
  const opacity = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const loop = () => {
    const ph = window.__stage?.live?.intro?.phase, hero = document.querySelector('#about .hero-name');
    if (hero && (ph === 'wait' || ph === 'gather' || ph === 'hold' || ph === 'fly')) {
      const b = opacity(hero);
      window.__dbl.samples++;
      if (b > 0.1) { window.__dbl.viol++; if (window.__dbl.at.length < 5) window.__dbl.at.push({ ph, b }); }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};

// Captures the stage canvas inside the heading's box, and the heading's own glyphs, as cell masks on the first
// frame of `land` (screenshots are too slow for a ~200 ms phase).
const HOLD_CAPTURE_INIT = () => {
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    if (type === 'webgl2' || type === 'webgl') attrs = { ...(attrs || {}), preserveDrawingBuffer: true };
    return gc.call(this, type, attrs);
  };
  const CELL = 8;
  const loop = () => {
    const st = window.__stage;
    if (st && st.live.intro.phase === 'land' && !window.__hold) {
      window.__holdT = window.__holdT || performance.now();
      if (true) {
        try {
          const cv = document.querySelector('canvas.stage'), W = cv.width, H = cv.height;
          const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
          const g2 = c2.getContext('2d', { willReadFrequently: true }); g2.drawImage(cv, 0, 0);
          const d2 = g2.getImageData(0, 0, W, H).data;
          const sx = W / innerWidth, cw = Math.ceil(innerWidth / CELL), ch = Math.ceil(innerHeight / CELL);
          const cm = new Array(cw * ch).fill(0);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d2[(y * W + x) * 4 + 3] > 40) cm[Math.floor(y / sx / CELL) * cw + Math.floor(x / sx / CELL)] = 1;
          const t = document.querySelector('#about .hero-name'), cs = getComputedStyle(t), fs = parseFloat(cs.fontSize);
          const rg = document.createRange(); rg.selectNodeContents(t); const box = rg.getBoundingClientRect();
          for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (x * CELL < box.left - CELL || x * CELL > box.right || y * CELL < box.top - CELL || y * CELL > box.bottom) cm[y * cw + x] = 0;
          const c3 = document.createElement('canvas'); c3.width = innerWidth; c3.height = innerHeight;
          const g3 = c3.getContext('2d', { willReadFrequently: true });
          g3.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`; g3.letterSpacing = cs.letterSpacing; g3.textBaseline = 'alphabetic'; g3.fillStyle = '#000';
          const m = g3.measureText(t.textContent);
          g3.fillText(t.textContent, box.left, box.top + (box.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent);
          const d3 = g3.getImageData(0, 0, innerWidth, innerHeight).data, sm = new Array(cw * ch).fill(0);
          for (let y = 0; y < innerHeight; y++) for (let x = 0; x < innerWidth; x++) if (d3[(y * innerWidth + x) * 4 + 3] > 60) sm[Math.floor(y / CELL) * cw + Math.floor(x / CELL)] = 1;
          window.__hold = { canvas: cm, svg: sm, cw, ch, font: cs.fontFamily };
        } catch (e) { window.__hold = { error: String(e) }; }
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};

async function introOnce(browser, mode, { shot = false } = {}) {
  const page = await newPage(browser, { intro: true, init: shot ? [DOUBLE_NAME_INIT, HOLD_CAPTURE_INIT] : [DOUBLE_NAME_INIT] });
  const r = { page };
  await page.goto(url('/', mode), { waitUntil: 'commit', timeout: 60000 });
  if (shot) {
    await page.waitForFunction(() => window.__hold, null, { timeout: 15000, polling: 100 }).catch(() => {});
    const h = await page.evaluate(() => window.__hold || null);
    r.firstPhase = h ? 'land' : 'none';
    if (h && h.canvas) r.iou = iou(h.svg, h.canvas);
    else if (h) r.holdError = h.error;
  }
  await page.waitForFunction(() => window.__stage?.live.intro.phase === 'done', null, { timeout: 15000, polling: 100 }).catch(() => {});
  r.events = await page.evaluate(() => window.__stage ? window.__stage.events.map((e) => ({ phase: e.phase, t: Math.round(e.t) })) : []);
  r.dbl = await page.evaluate(() => window.__dbl);
  const done = r.events.find((e) => e.phase === 'done');
  r.doneMs = done ? done.t : null;
  r.logs = page.logs;
  return r;
}

async function checkIntro({ browser, mode, check, info, data }) {
  // run 1: untouched, for timing and the double-name probe. run 2: grab the land frame (screenshots perturb timing).
  await (await introOnce(browser, mode)).page.context().close(); // warm-up: dev compile and caches
  const r = await introOnce(browser, mode);
  await r.page.context().close();
  let r2 = await introOnce(browser, mode, { shot: true });
  for (let k = 0; k < 2 && r2.iou == null; k++) { await r2.page.context().close(); r2 = await introOnce(browser, mode, { shot: true }); } // hold is ~100-400 ms; a frame can miss it
  r.iou = r2.iou; r.firstPhase = r2.firstPhase; r.holdError = r2.holdError;
  await r2.page.context().close();
  data.events = r.events; data.doneMs = r.doneMs; data.iou = r.iou ?? null; data.double = r.dbl;
  const limit = T.introDoneMs[mode.engine];
  const phases = r.events.map((e) => `${e.phase}@${e.t}`).join(' ');
  info(`phases: ${phases}`);
  const ok = r.doneMs != null && r.doneMs <= limit;
  if (mode.engine === 'sim') info(`done ${r.doneMs} ms (limit ${limit}, reported only)`);
  else check(ok, `intro done at ${r.doneMs} ms, limit ${limit}`);
  check(!r.events.some((e) => e.phase === 'fallback'), 'intro hit the fallback phase (stage not ready in time)');
  check(r.dbl && r.dbl.viol === 0, `double name: ${r.dbl && r.dbl.viol} of ${r.dbl && r.dbl.samples} frames showed the heading before the dots landed ${JSON.stringify(r.dbl && r.dbl.at)}`);
  if (r.iou == null) check(false, `never captured the land frame (${r.firstPhase} ${r.holdError || ''})`);
  else check(r.iou >= T.iou, `landed name IoU ${r.iou.toFixed(3)} < ${T.iou}`);
}

// ── aim ──
const SETTLE = async (page, i) => page.evaluate(async (i) => {
  const s = window.__stage;
  s.flyTo(i);
  const t0 = performance.now();
  let prev = s.aimError(), since = t0;
  return new Promise((res) => {
    const tick = () => {
      const now = performance.now(), e = s.aimError();
      if (Math.abs(e - prev) > 2e-4 || s.live.transit >= 0.005) since = now;
      prev = e;
      if (now - since >= 300) res({ err: e, ms: Math.round(now - t0), settled: true });
      else if (now - t0 > 12000) res({ err: e, ms: Math.round(now - t0), settled: false });
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}, i);

async function checkAim({ browser, mode, check, info, data }) {
  for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }].filter((v) => !args.vp || args.vp === v.name)) { // --vp=desktop|mobile splits this two-minute check
    const page = await newPage(browser, { viewport: vp });
    await gotoStage(page, '/', mode);
    await scrollToSection(page, 1);
    await waitP(page);
    await sleep(500);
    const errs = [], rows = [];
    for (const i of PICKS) {
      const r = await SETTLE(page, i);
      errs.push(r.err); rows.push({ i, err: +r.err.toFixed(5), ms: r.ms, settled: r.settled });
    }
    const max = Math.max(...errs);
    data[vp.name] = { picks: rows, max: +max.toFixed(5), mean: +(errs.reduce((a, b) => a + b, 0) / errs.length).toFixed(5) };
    const bad = rows.filter((r) => r.err > T.aimRad || !r.settled);
    check(bad.length === 0, `${vp.name}: ${bad.length}/28 picks over ${T.aimRad} rad or unsettled; worst ${max.toFixed(4)} ${JSON.stringify(bad.slice(0, 6))}`);
    info(`${vp.name}: max aim error ${max.toFixed(4)} rad, mean ${data[vp.name].mean}`);
    await page.context().close();
  }
}

// ── pin hover / click ──
async function checkPin({ browser, mode, check, info, data }) {
  const page = await newPage(browser);
  await gotoStage(page, '/', mode);
  await scrollToSection(page, 1);
  await waitP(page);
  await SETTLE(page, 1);
  await sleep(400);
  const cand = await page.evaluate(() => {
    const s = window.__stage, n = s.live.city, out = [];
    const pts = [];
    for (let k = 0; k < 64; k++) { try { const p = s.pinScreen(k); const a = s.aimError(k); if (Number.isFinite(p.x) && Number.isFinite(a)) pts.push({ k, p, a }); else break; } catch { break; } }
    for (const q of pts) {
      if (q.k === n || q.a > 0.9 || q.p.x < 20 || q.p.y < 20 || q.p.x > innerWidth - 20 || q.p.y > innerHeight - 20) continue;
      const crowd = pts.some((o) => o.k !== q.k && o.a < 1.4 && Math.hypot(o.p.x - q.p.x, o.p.y - q.p.y) < 36);
      if (crowd) continue;
      out.push({ k: q.k, x: q.p.x, y: q.p.y, a: q.a, el: (document.elementFromPoint(q.p.x, q.p.y) || {}).tagName });
    }
    return out.sort((x, y) => x.a - y.a);
  });
  data.candidates = cand;
  if (!check(cand.length > 0, 'no isolated front-facing pin to test')) { await page.context().close(); return; }
  const c = cand[0];
  await page.mouse.move(c.x - 40, c.y - 30);
  await page.mouse.move(c.x, c.y, { steps: 6 });
  const hov = await page.waitForFunction(() => document.body.classList.contains('pin-hover'), null, { timeout: 4000, polling: 50 }).then(() => true).catch(() => false);
  check(hov, `body.pin-hover not set over pin ${c.k} (${PLACES[c.k].name}) at ${c.x.toFixed(0)},${c.y.toFixed(0)}`);
  const label = await page.evaluate(() => { const l = document.querySelector('.pinlabel'); return l && !l.hidden ? l.textContent : null; });
  check(label && label.startsWith(PLACES[c.k].name), `pinlabel "${label}" does not match ${PLACES[c.k].name}`);
  await page.mouse.down(); await page.mouse.up();
  const city = await page.waitForFunction((k) => window.__stage.live.city === k, c.k, { timeout: 4000, polling: 50 }).then(() => true).catch(() => false);
  check(city, `click did not set live.city to ${c.k}`);
  const id = PLACES[c.k].id;
  const vis = await page.waitForFunction((id) => {
    const el = [...document.querySelectorAll(`[data-place-target="${id}"]`)].find((x) => x.getClientRects().length > 0);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  }, id, { timeout: 8000, polling: 100 }).then(() => true).catch(() => false);
  check(vis, `[data-place-target="${id}"] not scrolled into view after click`);
  data.tested = { pin: c.k, name: PLACES[c.k].name, label };
  info(`pin ${PLACES[c.k].name}: hover ${hov}, label "${label}", city ${city}, in view ${vis}`);
  await page.context().close();
}

// ── pick-hold ──
async function checkPickHold({ browser, mode, check, info, data }) {
  // A: click a far ledger row, then smooth-scroll up through the Path while polling live.city.
  {
    const page = await newPage(browser);
    await gotoStage(page, '/', mode);
    await scrollToSection(page, 1);
    await waitP(page);
    await page.locator('[role=tab][id$="-tab-ledger"]').click();
    await sleep(600);
    const btns = page.locator('.ledger .placebtn');
    const count = await btns.count();
    check(count > 0, 'no ledger rows');
    const lastName = await btns.nth(count - 1).textContent();
    const j = PLACES.findIndex((p) => p.name === lastName.trim());
    const top = await page.evaluate(() => document.getElementById('path').getBoundingClientRect().top + scrollY);
    await btns.nth(count - 1).scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2); // keep the pointer off the table: rows under a still pointer re-pick (hover-fly) as the page scrolls
    await sleep(300);
    // click and start the smooth scroll in one tick: the pick hold only lasts ~0.9 s
    const seen = await page.evaluate(async ({ top, idx }) => {
      const s = window.__stage; const btn = document.querySelectorAll('.ledger .placebtn')[idx];
      btn.click();
      const city0 = s.live.city; const seq = [city0];
      window.scrollTo({ top, behavior: 'smooth' });
      let last = scrollY, still = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < 6000) {
        await new Promise((r) => setTimeout(r, 50));
        seq.push(s.live.city);
        if (Math.abs(scrollY - last) < 1) still++; else still = 0;
        last = scrollY;
        if (still >= 8) break;
      }
      return { seq, city0, scrolled: Math.round(scrollY) };
    }, { top, idx: count - 1 });
    const changed = seen.seq.some((c) => c !== seen.city0);
    data.ledger = { target: j, city0: seen.city0, samples: seen.seq.length };
    check(seen.city0 === j, `ledger click picked ${seen.city0}, expected ${j} (${lastName.trim()})`);
    check(!changed, `live.city changed during smooth scroll after ledger pick: ${[...new Set(seen.seq)].join(',')}`);
    info(`ledger pick ${lastName.trim()}, ${seen.seq.length} samples, city stable ${!changed}`);
    await page.context().close();
  }
  // B: direct pick of the farthest place, then a smooth scroll across the whole Path (journey view).
  {
    const page = await newPage(browser);
    await gotoStage(page, '/', mode);
    await scrollToSection(page, 1);
    await waitP(page);
    await sleep(500);
    const seen = await page.evaluate(async () => {
      const s = window.__stage, sec = document.getElementById('path');
      const top = sec.getBoundingClientRect().top + scrollY, end = top + sec.offsetHeight - innerHeight;
      s.flyTo(s.live.city === 10 ? 0 : 10);
      const want = s.live.city, seq = [want];
      window.scrollTo({ top: end, behavior: 'smooth' });
      let last = scrollY, still = 0; const t0 = performance.now();
      while (performance.now() - t0 < 8000) {
        await new Promise((r) => setTimeout(r, 50));
        seq.push(s.live.city);
        if (Math.abs(scrollY - last) < 1) still++; else still = 0;
        last = scrollY;
        if (still >= 8) break;
      }
      return { want, seq, travelled: Math.round(scrollY - top) };
    });
    data.journey = { want: seen.want, travelled: seen.travelled };
    check(seen.seq.every((c) => c === seen.want), `live.city drifted during smooth scroll after pick: ${[...new Set(seen.seq)].join(',')}`);
    check(seen.travelled > 200, `smooth scroll only travelled ${seen.travelled}px; test not meaningful`);
    info(`journey pick ${seen.want}: scrolled ${seen.travelled}px, ${seen.seq.length} samples`);
    await page.context().close();
  }
}

// ── reduced motion ──
async function checkReduced({ browser, mode, check, info, data }) {
  const page = await newPage(browser, { reduced: true, intro: true });
  await gotoStage(page, '/', mode);
  const play = await page.evaluate(() => document.querySelector('.intro')?.hasAttribute('data-play'));
  check(play === false, 'intro has data-play under reduced motion');
  data.frames = {};
  await page.addStyleTag({ content: ONLY_CANVAS }); // the canvas, not DOM text (the About page's DOM keeps changing under reduced motion)
  for (const p of [0, 2, 4]) {
    await scrollToSection(page, p);
    await waitP(page);
    await sleep(3500);
    const a = await page.screenshot();
    await sleep(1000);
    const b = await page.screenshot();
    const d = await diffFrac(a, b, 4);
    data.frames[`p${p}`] = d;
    check(d <= 0.0001, `p=${p}: ${(d * 100).toFixed(3)}% of pixels changed over 1 s under reduced motion`);
  }
  // splash/verb on a room: no pixels move
  await page.goto(url('/colophon', mode), { waitUntil: 'domcontentloaded' });
  await waitStage(page);
  await page.addStyleTag({ content: ONLY_CANVAS });
  await sleep(2000);
  const a = await page.screenshot();
  await page.evaluate(() => { window.__stage.splashAt(0.3); window.__stage.verb('scan'); window.__stage.verb('gather'); });
  await sleep(700);
  const b = await page.screenshot();
  const d = await diffFrac(a, b, 4);
  data.verbDiff = d;
  check(d <= 0.0001, `splashAt/verb changed ${(d * 100).toFixed(3)}% of pixels under reduced motion`);
  info(`frames ${JSON.stringify(data.frames)}, verb diff ${d}`);
  await page.context().close();
}

// ── inner routes ──
const ONLY_CANVAS = 'body *{opacity:0!important;transition:none!important}body canvas.stage{opacity:1!important}';
async function checkRoutes({ browser, mode, check, info, data }) {
  const slug = firstWritingSlug();
  const routes = ['/colophon', ...(slug ? [`/writing/${slug}`] : []), '/work/aegis'];
  for (const route of routes) {
    const page = await newPage(browser);
    await gotoStage(page, route, mode);
    await page.waitForFunction(() => window.__stage.live.roomK > 0.99, null, { timeout: 8000, polling: 100 }).catch(() => {});
    if (route.startsWith('/writing/')) { // reading pages hide the stage on purpose, and it must also stop drawing
      const s = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('canvas.stage')).visibility, hold: window.__stage.live.hold }));
      data[route] = s;
      check(s.vis === 'hidden' && s.hold === true, `${route}: stage should be hidden and asleep (${JSON.stringify(s)})`);
      info(`${route}: stage hidden and asleep`);
      await page.context().close();
      continue;
    }
    await sleep(1200);
    await page.addStyleTag({ content: ONLY_CANVAS });
    await sleep(300);
    const vh = 900, h = Math.floor(vh * 0.28), scene = route.startsWith('/work/'); // project rooms fill the screen, the rest keep a strip
    const strip = await page.screenshot({ clip: { x: 0, y: scene ? 300 : 0, width: 1440, height: h } });
    const ink = await inkFrac(strip);
    const below = await inkFrac(await page.screenshot({ clip: { x: 0, y: Math.ceil(vh * 0.3), width: 1440, height: 200 } }));
    // splash: left half
    const left = scene ? { x: 720, y: 300, width: 720, height: h } : { x: 0, y: 0, width: 720, height: h };
    const ctl0 = await page.screenshot({ clip: left });
    await sleep(300);
    const ctl1 = await page.screenshot({ clip: left });
    const ctl = await diffFrac(ctl0, ctl1, 10);
    await sleep(900); // let any ripple spacing elapse
    const before = await page.screenshot({ clip: left });
    await page.evaluate(() => window.__stage.splashAt(0.3));
    await sleep(300);
    const after = await page.screenshot({ clip: left });
    const dd = await diffFrac(before, after, 10);
    data[route] = { ink: +ink.toFixed(4), belowStrip: +below.toFixed(4), splashDiff: +dd.toFixed(5), control: +ctl.toFixed(5) };
    check(ink > 0.002, `${route}: strip looks empty (ink ${(ink * 100).toFixed(3)}%)`);
    if (route.startsWith('/work/')) check(below > 0.002, `${route}: the project scene should fill the first screen (${(below * 100).toFixed(2)}% ink below the top strip)`);
    else check(below < ink * 0.5 + 0.001, `${route}: canvas also drawing below the strip (${(below * 100).toFixed(2)}% vs ${(ink * 100).toFixed(2)}%)`);
    if (ctl > 0.03) info(`${route}: strip animates on its own (control ${(ctl * 100).toFixed(1)}%), splash not separable from motion; not asserted`);
    else check(dd > 0.0005 && dd > ctl * 2, `${route}: splashAt(0.3) left-half diff ${(dd * 100).toFixed(3)}% (control ${(ctl * 100).toFixed(3)}%)`);
    info(`${route}: ink ${(ink * 100).toFixed(2)}%, splash diff ${(dd * 100).toFixed(2)}% (control ${(ctl * 100).toFixed(2)}%)`);
    await page.context().close();
  }
}

// ── work terrain ──
async function checkTerrain({ browser, mode, check, info, data }) {
  const page = await newPage(browser);
  await gotoStage(page, '/', mode);
  await scrollToSection(page, 2);
  await waitP(page);
  await sleep(800);
  const n = await page.evaluate(() => [...document.querySelectorAll('.row[data-proj]')].map((r) => Number(r.dataset.proj)));
  check(n.length >= 6, `expected at least 6 .row[data-proj], found ${n.length}`);
  await page.addStyleTag({ content: ONLY_CANVAS });
  const diffs = {};
  for (const k of [...n].sort((a, b) => a - b)) {
    const sel = `.row[data-proj="${k}"]`;
    // Work is pinned: rest on the heading, where no project is open yet
    await page.evaluate(() => window.scrollTo({ top: document.querySelector('.work-track').getBoundingClientRect().top + window.scrollY + 20, behavior: 'instant' }));
    await page.mouse.move(4, 4);
    await sleep(500);
    await page.waitForFunction(() => window.__stage.live.proj === -1, null, { timeout: 3000, polling: 50 }).catch(() => {});
    await sleep(1500);
    const A = await page.screenshot();
    const box = await page.locator(sel).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await sleep(2200);
    const proj = await page.evaluate(() => window.__stage.live.proj);
    const B = await page.screenshot();
    const d = await diffFrac(A, B, 12);
    diffs[k] = { diff: +d.toFixed(4), proj };
    check(proj === k, `hover row ${k}: live.proj is ${proj}`);
    check(d > T.terrainDiff, `hover row ${k}: canvas changed only ${(d * 100).toFixed(2)}% (threshold ${T.terrainDiff * 100}%)`);
  }
  data.rows = diffs;
  if (!(5 in diffs)) check(false, 'no row with data-proj 5');
  info(`terrain diffs ${JSON.stringify(diffs)}`);
  await page.context().close();
}

// ── hydration / console ──
async function checkConsole({ browser, mode, check, info, data }) {
  const routes = ['/', '/cv', '/now', '/colophon', '/work/aegis-credit', ...(await allWritingSlugs()).map((s) => `/writing/${s}`)];
  for (const route of routes) {
    const page = await newPage(browser);
    await gotoStage(page, route, mode, { noWait: true });
    await sleep(3500);
    const errs = [...page.logs.errors, ...page.logs.pageErrors];
    const hyd = [...errs, ...page.logs.warnings].filter((t) => /hydrat/i.test(t));
    data[route] = { errors: errs.map((e) => e.slice(0, 200)), hydration: hyd.length };
    check(errs.length === 0, `${route}: ${errs.length} console error(s): ${errs.slice(0, 2).map((e) => e.slice(0, 160)).join(' || ')}`);
    check(hyd.length === 0, `${route}: hydration message`);
    await page.context().close();
  }
  info(`checked ${routes.join(', ')}`);
}

// ── overflow ──
async function checkOverflow({ browser, mode, check, data }) {
  for (const width of [320, 390, 768, 1440]) {
    const page = await newPage(browser, { viewport: { width, height: width === 1440 ? 900 : 844 } });
    for (const route of ['/', '/colophon']) {
      await gotoStage(page, route, mode, { noWait: true });
      await sleep(2000);
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bw: document.body.scrollWidth }));
      data[`${route}@${width}`] = m;
      check(m.sw <= m.cw && m.bw <= m.cw, `${route} @${width}: scrollWidth ${m.sw} / body ${m.bw} > clientWidth ${m.cw}`);
    }
    await page.context().close();
  }
}

// ── fallback ──
async function checkFallback({ browser, check, info, data }) {
  const noFloat = () => {
    const o = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function (n) { return n === 'EXT_color_buffer_float' ? null : o.call(this, n); };
  };
  const page = await newPage(browser, { intro: true, init: [noFloat] });
  await page.goto(url('/', { engine: 'sim' }), { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.__stage?.live.intro.phase === 'done', null, { timeout: 15000, polling: 100 }).catch(() => {});
  const e = await engineOf(page);
  const phase = await page.evaluate(() => window.__stage?.live.intro.phase);
  data.noFloat = { ...e, phase };
  check(e.engine === 'classic', `with EXT_color_buffer_float removed engine is "${e.engine}", expected classic`);
  check(phase === 'done', `with EXT_color_buffer_float removed intro phase is "${phase}", expected done`);
  await page.context().close();

  const p2 = await newPage(browser);
  await gotoStage(p2, '/', { engine: 'classic' });
  const e2 = await engineOf(p2);
  data.forced = e2;
  check(e2.engine === 'classic', `?engine=classic gave "${e2.engine}"`);
  info(`no-float -> ${JSON.stringify(data.noFloat)}; ?engine=classic -> ${JSON.stringify(e2)}`);
  await p2.context().close();
}

const FN = { intro: checkIntro, aim: checkAim, pin: checkPin, pickhold: checkPickHold, reduced: checkReduced, routes: checkRoutes, terrain: checkTerrain, console: checkConsole, overflow: checkOverflow, fallback: checkFallback };

// ── main ──
async function runMode(browser, label, mode) {
  const report = { engine: label, mode, base: BASE, startedAt: new Date().toISOString(), checks: [] };
  if (label === 'sim') {
    const probe = await newPage(browser);
    let eng = null, why = '';
    try { await gotoStage(probe, '/', mode, { timeout: 25000 }); eng = await engineOf(probe); } catch (e) { why = String(e.message || e).split('\n')[0]; }
    await probe.context().close();
    if (!eng || eng.engine !== 'sim') {
      report.skipped = `__stage.engine is "${eng && eng.engine}" after ?engine=sim (${why || 'sim engine not available yet'})`;
      for (const n of CHECKS) if (want(n)) report.checks.push({ name: n, status: 'skip', notes: [`SKIP: ${report.skipped}`], data: {}, ms: 0 });
      return report;
    }
    report.simTier = eng.tier;
  }
  for (const n of CHECKS) {
    if (!want(n)) continue;
    process.stdout.write(`[${label}] ${n} ... `);
    const res = await runCheck(n, FN[n], { browser, mode });
    // one retry on a failure that never produced a measurement (page timeout), to absorb dev-server hiccups
    if (res.status === 'fail' && res.notes.some((x) => x.startsWith('ERROR:'))) {
      process.stdout.write(`(${res.notes.find((x) => x.startsWith('ERROR:')).slice(0, 220)}, retrying) `);
      const again = await runCheck(n, FN[n], { browser, mode });
      again.retried = true; report.checks.push(again);
      console.log(`${again.status} (${again.ms} ms)`);
      continue;
    }
    report.checks.push(res);
    console.log(`${res.status} (${res.ms} ms)`);
  }
  return report;
}

const which = typeof args.engine === 'string' ? args.engine : 'both';
const runs = [];
if (which === 'classic' || which === 'both') runs.push(['classic', { engine: 'classic' }]);
if (which === 'sim' || which === 'both') runs.push(['sim', { engine: 'sim', tier: 1 }]);
if (!runs.length) { console.error('--engine must be classic, sim or both'); process.exit(2); }

const browser = await launch({ gpu: !!args.gpu }); // --gpu: use the real graphics chip
const reports = [];
let failed = false;
try {
  for (const [label, mode] of runs) {
    const rep = await runMode(browser, label, mode);
    reports.push(rep);
    writeJson(path.join(OUT, `qa-${label}.json`), rep);
    for (const c of rep.checks) {
      if (c.status === 'fail') failed = true;
      console.log(`  ${c.status.toUpperCase().padEnd(4)} ${label}/${c.name}`);
      for (const n of c.notes) console.log(`        ${n}`);
    }
    if (label === 'classic' && typeof args.baseline === 'string') {
      const intro = [];
      await (await introOnce(browser, mode)).page.context().close(); // warm-up (dev compile, caches)
      for (let k = 0; k < 3; k++) {
        const r = await introOnce(browser, mode);
        intro.push({ doneMs: r.doneMs, events: r.events });
        await r.page.context().close();
      }
      const aimC = rep.checks.find((c) => c.name === 'aim');
      const base = {
        recordedAt: new Date().toISOString(), engine: 'classic', renderer: 'software GL (swiftshader), headless', viewport: '1440x900',
        introDoneMs: intro.map((r) => r.doneMs), introRuns: intro,
        aimError: aimC && aimC.data.desktop ? {
          desktop: { max: aimC.data.desktop.max, mean: aimC.data.desktop.mean, picks: aimC.data.desktop.picks.map((p) => [p.i, p.err]) },
          mobile: { max: aimC.data.mobile.max, mean: aimC.data.mobile.mean, picks: aimC.data.mobile.picks.map((p) => [p.i, p.err]) },
        } : null,
      };
      writeJson(args.baseline, base);
      console.log(`baseline written to ${args.baseline}: intro done ms ${JSON.stringify(base.introDoneMs)}`);
    }
  }
} finally {
  await browser.close();
}
writeJson(path.join(OUT, 'qa-report.json'), { reports });
const sum = reports.flatMap((r) => r.checks.map((c) => `${r.engine}/${c.name}:${c.status}`)).join('  ');
console.log(`\n${sum}\nreport: ${path.join(OUT, 'qa-report.json')}`);
process.exit(failed ? 1 : 0);
