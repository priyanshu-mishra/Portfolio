import { THREE, stage, rail, clock, clamp, ease, thread, pin, Q } from './common.js';
import { rootsOf, IS, GX, pw, ph, top, ly } from './shapes.js';
// One real memo run from the public snapshot: 23 claims, 18 calculations, 57 pieces of evidence, three issuers.
const D = await (await fetch('data/credit.json')).json(), S = stage({ bg: '#EEECE6', env: .38, ao: .12, fov: 30 }), { scene, cam } = S, V = (...a) => new THREE.Vector3(...a), INK = '#14151A', BLUE = '#1d3fd1';
const NAME = { UPS: 'UPS', VOD: 'Vodafone', CMCSA: 'Comcast' }, C = Object.entries(D.calcs);
S.r.toneMapping = THREE.NoToneMapping;
// Memo page: the real statements, drawn as type.
const cv = document.createElement('canvas'); cv.width = 1530; cv.height = 1980; const c = cv.getContext('2d'); await document.fonts.load('60px Instrument');
c.fillStyle = '#fdfcf9'; c.fillRect(0, 0, 1530, 1980); c.fillStyle = INK; c.font = '84px Instrument'; c.fillText('Peer credit comparison', 90, 150); c.font = '30px Helvetica Neue'; c.fillStyle = '#5d5c57'; c.fillText('Draft, waiting for approval', 90, 205);
c.font = '31px Helvetica Neue'; c.fillStyle = INK; D.claims.forEach((k, i) => c.fillText(k.s, 90, ly(i), 1350));
const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
const page = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, .012), [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ color: '#fff' }))); page.position.set(0, top, 0); scene.add(page);
const { claimAt, calcAt, evAt, evIs, fileAt, curve } = rootsOf(D);
// All roots in thin ink, drawn downwards layer by layer.
const P = [], U = [], roots = (pts, l) => { for (let i = 0; i < pts.length - 1; i++) { P.push(...pts[i].toArray(), ...pts[i + 1].toArray()); U.push(l + i / 40, l + (i + 1) / 40); } };
D.claims.forEach((k, i) => k.c.forEach((x) => roots(curve(claimAt[i], calcAt[x]), 0))); C.forEach(([id, v]) => v.e.forEach((e) => roots(curve(calcAt[id], evAt[e]), 1))); evAt.forEach((p, e) => roots(curve(p, fileAt[evIs[e]]), 2));
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 1)); const uD = { value: 0 }, uF = { value: 1 };
scene.add(new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uD, uF }, vertexShader: 'attribute float aU; varying float v; void main(){ v = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; uniform float uD, uF; void main(){ if (v > uD) discard; gl_FragColor = vec4(.08, .085, .1, .42 * uF); }' })));
const ink = new THREE.MeshStandardMaterial({ color: INK, roughness: .5 }), disc = new THREE.InstancedMesh(new THREE.CylinderGeometry(.045, .045, .014, 32), ink, C.length), bead = new THREE.InstancedMesh(new THREE.SphereGeometry(.019, 16, 12), ink, evAt.length), M = new THREE.Matrix4();
C.forEach(([id], i) => disc.setMatrixAt(i, M.makeTranslation(calcAt[id]))); evAt.forEach((p, i) => bead.setMatrixAt(i, M.makeTranslation(p))); disc.castShadow = bead.castShadow = true; disc.frustumCulled = bead.frustumCulled = false; scene.add(disc, bead);
IS.forEach((s, k) => { for (let j = 0; j < D.sources[s]; j++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.78, .07, 1.0), new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: .9 })); b.position.set(GX[k], -1.76 - j * .085, 0); b.rotation.y = (j % 2 ? 1 : -1) * .05 * (j + 1); b.castShadow = b.receiveShadow = true; scene.add(b); } });
const floor = new THREE.Mesh(new THREE.CircleGeometry(5.5, 64), new THREE.ShadowMaterial({ opacity: .2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.1; floor.receiveShadow = true; scene.add(floor);
const sun = new THREE.DirectionalLight('#fff3df', 1.9); sun.castShadow = true; sun.position.set(-3, 8, 5); sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -5, near: 1, far: 20 }); sun.shadow.radius = 6; sun.shadow.normalBias = .01; scene.add(sun);
const files = IS.map((s, k) => pin(`${NAME[s]}: ${D.sources[s]} source files`, V(GX[k] - .45, -2.1, .85)));
let sel, move, group = new THREE.Group(); scene.add(group); const pick = document.querySelector('#pick'); D.claims.forEach((k, i) => pick.add(new Option(k.s, i)));
const fmt = (v) => v.u === 'x' ? `${(+v.v).toFixed(2)}x` : `${v.u} ${Math.round(v.v / 1e6).toLocaleString('en-GB')}m`, words = (s) => s.replace('fcf_ltm', 'free cash flow').replaceAll('_', ' ');
const choose = (i) => { sel?.pins.forEach((p) => p.e.remove()); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); group.clear(); const k = D.claims[i], L = [[], [], []], es = [...new Set(k.c.flatMap((x) => D.calcs[x].e))], add = (l, a, b) => { const t = thread(curve(a, b), BLUE, 2.6); L[l].push(t); group.add(t); };
  k.c.forEach((x) => { add(0, claimAt[i], calcAt[x]); D.calcs[x].e.forEach((e) => add(1, calcAt[x], evAt[e])); }); es.forEach((e) => add(2, evAt[e], fileAt[evIs[e]]));
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(pw - .06, .072), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: .16 })); bar.position.set(0, claimAt[i].y, .014); group.add(bar);
  sel = { L, es, k, pins: k.c.map((x) => pin(`${NAME[D.calcs[x].i]} ${words(D.calcs[x].m)}: ${fmt(D.calcs[x])}`, calcAt[x], 'tag')) }; pick.value = i;
  const q = calcAt[k.c[0]], gx = GX[IS.indexOf(D.calcs[k.c[0]].i)], y = claimAt[i].y, sx = Math.sign(gx || 1);
  move = rail([{ t: 0, eye: [-2, 1.9, 13.6], at: [0, 1.15, 0], fov: 32 }, { t: .2, eye: [-.35, y - .1, 3.1], at: [0, y - .15, 0], fov: 30 }, { t: .45, eye: [q.x * .7 + .5 * sx, 1.75, 3.1], at: [q.x, 1.1, q.z], fov: 32 }, { t: .68, eye: [gx + 1.7 * sx, .35, 2.7], at: [gx, -.4, 0], fov: 34 }, { t: .84, eye: [gx + 1.5 * sx, -.7, 3.3], at: [gx, -1.35, 0], fov: 34 }, { t: 1, eye: [3.9, 2.6, 12.6], at: [0, 1.05, 0], fov: 32 }]); };
choose(Q.has('k') ? +Q.get('k') : D.claims.findIndex((k) => k.s.startsWith('UPS') && k.s.includes('gross leverage'))); pick.onchange = () => { choose(+pick.value); window.__set(.2); document.querySelector('#play').click(); };
const ray = new THREE.Raycaster(); S.r.domElement.addEventListener('click', (e) => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const h = ray.intersectObject(page)[0]; if (h?.uv) { const i = Math.round(((1 - h.uv.y) * 1980 + 10 - 300) / 70); if (D.claims[i]) { pick.value = i; pick.onchange(); } } });
const n = document.querySelector('#n'), cap = document.querySelector('#cap'), copy = document.querySelector('#copy'); window.__count = { claims: D.claims.length, calcs: C.length, evidence: evAt.length };
clock(18, (t) => {
  uD.value = ease(t / .12) * 3; uF.value = 1 - .72 * ease((t - .14) / .08) * (1 - ease((t - .86) / .12)); const a = (t - .22) / .6; sel.L.forEach((l, j) => l.forEach((x) => x.draw((a - [0, .34, .68][j]) / .32)));
  copy.style.opacity = t < .1 ? 1 : 0; const s = t < .16 ? ['23 claims', 'in one draft memo comparing UPS, Vodafone and Comcast'] : t < .5 ? [sel.k.c.length === 1 ? fmt(D.calcs[sel.k.c[0]]) : `${sel.k.c.length} calculations`, sel.k.s] : t < .76 ? [`${sel.es.length} pieces of evidence`, 'behind this one claim'] : t < .9 ? ['Back to the filings', 'each thread ends in that company\'s source files'] : ['18 calculations', '57 pieces of evidence, no loose ends']; n.textContent = s[0]; cap.textContent = s[1];
  move(t, cam, S.ptr, .06); cam.setViewOffset(innerWidth, innerHeight, innerWidth > 800 ? -innerWidth * .1 : 0, 0, innerWidth, innerHeight); sel.pins.forEach((p) => p.put(cam, t > .4 && t < .66 ? 1 : 0)); files.forEach((p, i) => p.put(cam, t > .78 && (innerWidth > 800 || sel.k.c.some((x) => D.calcs[x].i === IS[i])) ? 1 : 0)); S.comp.render();
});
