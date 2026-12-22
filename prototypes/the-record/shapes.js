import { THREE } from './common.js';
// Geometry shared by the single rooms and the journey. Everything here is built from the data files.
export const cityGeo = (J) => { const s = 1 / J.r;
  const P = [], NR = [], DD = [], LP = [], LD = [];
  const push = (x, y, z, a, b, c, d) => { P.push(x * s, y * s, z * s); NR.push(a, b, c); DD.push(d); };
  for (const [h, m, ...f] of J.b) { let v = []; for (let i = 0; i < f.length; i += 2) v.push(new THREE.Vector2(f[i], -f[i + 1])); if (THREE.ShapeUtils.isClockWise(v)) v.reverse();
    const cx = v.reduce((a, p) => a + p.x, 0) / v.length, cy = v.reduce((a, p) => a + p.y, 0) / v.length, d = Math.hypot(cx, cy) * s;
    if (v.some((p) => p.length() > J.r)) continue;
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of [a, c, b]) push(v[i].x, h, v[i].y, 0, 1, 0, d);
    v.forEach((p, i) => { const q = v[(i + 1) % v.length], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = (q.y - p.y) / l, nz = -(q.x - p.x) / l; for (const [w, y] of [[p, m], [q, h], [q, m], [p, m], [p, h], [q, h]]) push(w.x, y, w.y, nx, 0, nz, d);
      LP.push(p.x * s, h * s, p.y * s, q.x * s, h * s, q.y * s, p.x * s, m * s, p.y * s, p.x * s, h * s, p.y * s); LD.push(d, d, d, d); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(DD, 1));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); lg.setAttribute('aD', new THREE.Float32BufferAttribute(LD, 1));
  return { g, lg, LP }; };
export const X = (p) => (p - 2150) / 11, Z = (t) => (150 - t) * .06, H = .03, W = .06 * .74;
export const canyon = (F) => { const rows = [];
  
F.forEach(([mid, b, a], i) => { for (const [L, s] of [[b, -1], [a, 1]]) { let c = 0; for (let k = 0; k < L.length; k += 2) { c += L[k + 1]; const x0 = X(L[k]), x1 = k + 2 < L.length ? X(L[k + 2]) : x0 + s * .28; rows.push([i + 1, (x0 + x1) / 2, Math.max(.012, Math.abs(x1 - x0)), c * H, s]); } } });
  return rows; };
export const IS = ['UPS', 'VOD', 'CMCSA'], GX = [-1.75, 0, 1.75], pw = 1.7, ph = 2.2, top = 3.3, ly = (i) => 300 + i * 70;
export const rootsOf = (D) => { const V = (...a) => new THREE.Vector3(...a), C = Object.entries(D.calcs);
  const claimAt = D.claims.map((_, i) => V(-pw / 2 + .1 + (90 + 0) / 1530 * 0, top + ph / 2 - (ly(i) - 10) / 1980 * ph, .02)).map((v, i) => V((i % 2 ? 1 : -1) * (pw / 2 - .02), v.y, .012));
const calcAt = {}, evAt = [], evIs = []; IS.forEach((s, g) => { const m = C.filter(([, v]) => v.i === s); m.forEach(([id], j) => { const a = j / m.length * 6.283 + g; calcAt[id] = V(GX[g] + Math.cos(a) * .52, 1.12 + (j % 3) * .11, Math.sin(a) * .5); });
  const e = [...new Set(m.flatMap(([, v]) => v.e))]; e.forEach((x, j) => { const r = .16 + .66 * Math.sqrt((j + .5) / e.length), a = j * 2.39996; evIs[x] = g; evAt[x] = V(GX[g] + Math.cos(a) * r, -.35 + Math.sin(j * 1.7) * .1, Math.sin(a) * r); }); });
const fileAt = IS.map((_, g) => V(GX[g], -1.72, 0)), curve = (a, b, k = .5) => new THREE.CubicBezierCurve3(a, V(a.x + Math.sign(a.x) * (a.y > 2 ? .35 : 0), a.y - (a.y > 2 ? .15 : (a.y - b.y) * k), a.z + (a.y > 2 ? .25 : 0)), V(b.x, b.y + (a.y - b.y) * k, b.z), b).getPoints(40);
  return { claimAt, calcAt, evAt, evIs, fileAt, curve, C }; };
