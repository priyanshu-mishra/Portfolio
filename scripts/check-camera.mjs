// Camera maths checks. Run: node --experimental-strip-types scripts/check-camera.mjs
import { readFileSync } from 'node:fs';
import { makeCurve, springV3, trackAt } from '../components/stage/spline.ts';
import { parseShots } from '../components/stage/shots.ts';

// Today's keyframes, copied verbatim from the pre-spline camera.ts.
const KEY = [
  { cam: [0, 0, 6.2], look: [0, 0, 0], fov: 38, rig: [1.3, 0, 0.15, 0] },
  { cam: [0, 0.25, 4.7], look: [0.45, 0, 0], fov: 32, rig: [1.25, 0, 0, 0] },
  { cam: [-1.3, 1.25, 3.9], look: [1.5, -0.55, -0.2], fov: 50, rig: [1.3, -0.85, 0.06, -0.35] },
  { cam: [0, 0.2, 6.0], look: [0, 0, 0], fov: 34, rig: [-2.1, 0, 1.0, 0] },
  { cam: [0, 0, 7.4], look: [0, 0, 0], fov: 38, rig: [0, -1.15, 0, 0] },
];

let failed = 0, passed = 0;
function ok(cond, msg) { if (cond) { passed++; console.log('ok   ' + msg); } else { failed++; console.error('FAIL ' + msg); } }

const shots = parseShots(JSON.parse(readFileSync(new URL('../components/stage/shots.json', import.meta.url), 'utf8')));
const ps = shots.knots.map((k) => k.p);
const intKnots = shots.knots.filter((k) => Number.isInteger(k.p));
const intPs = intKnots.map((k) => k.p);
const mk = (key, mode) => makeCurve(shots.knots.map((k) => k[key]), ps, mode ?? shots.interp, shots.alpha, shots.tension);
const cam = mk('cam'), look = mk('look');
const camLin = makeCurve(intKnots.map((k) => k.cam), intPs, 'linear', shots.alpha, shots.tension);
const rigVals = shots.knots.map((k) => [...k.rig]), lensVals = shots.knots.map((k) => [k.lens.fov, k.lens.roll, k.lens.dof, k.lens.focusBias]);
const intRigVals = intKnots.map((k) => [...k.rig]);

// 1. knots reproduce KEY at integer p
{
  let worst = 0;
  const o = [0, 0, 0], r = [0, 0, 0, 0], l = [0, 0, 0, 0];
  for (let p = 0; p <= 4; p++) {
    const K = KEY[p];
    for (const [c, ref] of [[cam, K.cam], [look, K.look], [camLin, K.cam]]) {
      c.at(p, o); for (let a = 0; a < 3; a++) worst = Math.max(worst, Math.abs(o[a] - ref[a]));
    }
    trackAt(ps, rigVals, p, r); for (let a = 0; a < 4; a++) worst = Math.max(worst, Math.abs(r[a] - K.rig[a]));
    trackAt(ps, lensVals, p, l); worst = Math.max(worst, Math.abs(l[0] - K.fov), Math.abs(l[1]), Math.abs(l[2] - 0.6), Math.abs(l[3]));
  }
  ok(worst <= 1e-6, `knots reproduce KEY at integer p (max error ${worst.toExponential(2)})`);
}

// 2. linear mode and the rig track are exactly today's lerp between keys
{
  let worst = 0;
  const o = [0, 0, 0], r = [0, 0, 0, 0];
  for (let j = 0; j <= 400; j++) {
    const p = j / 100, i = Math.min(Math.floor(p), 3), f = Math.min(p, 4) - i, A = KEY[i], B = KEY[i + 1];
    camLin.at(p, o); trackAt(intPs, intRigVals, p, r);
    for (let a = 0; a < 3; a++) worst = Math.max(worst, Math.abs(o[a] - (A.cam[a] + (B.cam[a] - A.cam[a]) * f)));
    for (let a = 0; a < 4; a++) worst = Math.max(worst, Math.abs(r[a] - (A.rig[a] + (B.rig[a] - A.rig[a]) * f)));
  }
  ok(worst === 0, `linear path and rig track equal legacy lerp exactly (max error ${worst})`);
}

// 3. arc length monotonic, and speed uniform inside each segment
for (const [name, c] of [['cam', cam], ['look', look]]) {
  const N = 400, a = [0, 0, 0], b = [0, 0, 0];
  let mono = true, worstDev = 0;
  for (let s = 0; s < ps.length - 1; s++) {
    const L = c.lengths[s];
    if (!(L > 0)) { mono = false; continue; }
    const p0 = ps[s], span = ps[s + 1] - p0;
    // cumulative travelled distance along the path as p advances: must grow, evenly
    c.at(p0, a);
    let cum = 0; const steps = [];
    for (let j = 1; j <= N; j++) {
      c.at(p0 + (j / N) * span, b);
      const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (d < 0) mono = false;
      steps.push(d); cum += d;
      a[0] = b[0]; a[1] = b[1]; a[2] = b[2];
    }
    const mean = cum / N;
    for (const d of steps) worstDev = Math.max(worstDev, Math.abs(d - mean) / mean);
    if (Math.abs(cum - L) / L > 0.01) mono = false;
  }
  ok(mono, `${name}: segment lengths positive and path length matches table`);
  ok(worstDev <= 0.05, `${name}: speed uniform inside each segment within 5% (worst ${(worstDev * 100).toFixed(2)}%)`);
}

// 4. no NaN over 10k random p
{
  let bad = 0, seed = 12345;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const o = [0, 0, 0], r = [0, 0, 0, 0];
  for (let j = 0; j < 10000; j++) {
    const p = rnd() * 4.4 - 0.2; // includes out-of-range, which must clamp
    cam.at(p, o); look.at(p, o); trackAt(ps, rigVals, p, r);
    if (![...o, ...r].every(Number.isFinite)) bad++;
  }
  ok(bad === 0, `no NaN over 10000 random p (${bad} bad)`);
}

// 5. spline stays well-formed with extra knots and a coincident pair (degenerate distance)
{
  const pts = [[0, 0, 0], [0, 0, 0], [1, 2, 3], [1, 2, 3.0000001], [4, 0, 1]];
  const c = makeCurve(pts, [0, 1, 2, 3, 4], 'catmull', 0.5, 0);
  const o = [0, 0, 0]; let bad = 0;
  for (let j = 0; j <= 1000; j++) { c.at(j / 250, o); if (!o.every(Number.isFinite)) bad++; }
  ok(bad === 0, 'degenerate (coincident) knots stay finite');
}

// 6. spring converges within 1e-4 in 3 s, with no overshoot
for (const dt of [1 / 60, 1 / 30, 1 / 144]) {
  const x = { x: 0, y: 1, z: -2 }, v = { x: 0, y: 0, z: 0 }, g = { x: 3, y: -1, z: 5 };
  let over = false;
  const start = { ...x };
  const n = Math.round(3 / dt);
  for (let j = 0; j < n; j++) {
    springV3(x, v, g, 7, dt);
    for (const k of ['x', 'y', 'z']) { const sgn = Math.sign(g[k] - start[k]); if ((x[k] - g[k]) * sgn > 1e-12) over = true; }
  }
  const err = Math.max(Math.abs(x.x - g.x), Math.abs(x.y - g.y), Math.abs(x.z - g.z));
  ok(err < 1e-4 && !over, `spring dt=${dt.toFixed(4)}: error ${err.toExponential(2)} after 3 s, overshoot ${over}`);
}
{ // a huge frame (hidden tab) must stay stable
  const x = { x: 0, y: 0, z: 0 }, v = { x: 0, y: 0, z: 0 };
  springV3(x, v, { x: 1, y: 1, z: 1 }, 7, 5);
  ok(Math.abs(x.x - 1) < 1e-6 && Number.isFinite(v.x), 'spring stable on a 5 s step');
}

// 7. validator
{
  let msg = '';
  try { parseShots({ ...shots, knots: shots.knots.filter((k) => k.p !== 3) }); } catch (e) { msg = String(e.message); }
  ok(/p=3/.test(msg), `parseShots rejects missing integer knot with a path message (${msg})`);
  msg = '';
  try { const bad = JSON.parse(JSON.stringify(shots)); bad.knots[2].cam[1] = 'x'; parseShots(bad); } catch (e) { msg = String(e.message); }
  ok(/knots\[2\]\.cam\[1\]/.test(msg), `parseShots names the bad field (${msg})`);
  ok(parseShots(JSON.parse(JSON.stringify(shots))).knots.length === shots.knots.length, 'parseShots round-trips');
  const withDetour = parseShots({ ...shots, detours: [{ id: 'd1', fromP: 1, cam: [0, 0, 4], look: [0, 0, 0] }] });
  ok(withDetour.detours?.length === 1, 'parseShots accepts valid detours');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
