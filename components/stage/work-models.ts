/**
 * The solid half of each project: lit models that stand inside the particle shapes and are built from the
 * same data (form-data.ts). WorkDeck's controls and the project rooms drive them through live.workCtrl.
 * 0 record, 1 order book, 2 ship, 3 capital stacks, 4 ledgers, 5 evidence tree.
 */
import * as THREE from 'three';
import { live, setWorkCtrl, verb } from './bridge';
import { apexRecord, creditGraph, varRecord, type VarRecord } from './forms';
import { BOOK, READINGS, RECORD, bookBoxes, bookX, bookZ, creditTree, shipBeam, stacks, type ApexRecord, type P3 } from './form-data';

const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

// ── one material for every solid: a warm key light, a cool sky and drawn edges ──
const solidVert = /* glsl */ `
attribute float aT; uniform float uHead, uUp;
varying vec3 vN; varying vec3 vC; varying vec2 vUv; varying float vT; varying vec3 vV;
void main() {
  vec3 p = position; float g = clamp((uHead - aT) * 14., 0., 1.); g = 1. - pow(1. - g, 3.);
  p.y *= g * uUp;
  vec4 w = instanceMatrix * vec4(p, 1.);
  vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vT = aT;
  vC = vec3(1.);
  #ifdef USE_INSTANCING_COLOR
  vC = instanceColor;
  #endif
  vec4 mv = modelViewMatrix * w; vV = mv.xyz; gl_Position = projectionMatrix * mv;
}
`;
const solidFrag = /* glsl */ `
uniform float uOpacity, uHead, uEdge, uFlash;
varying vec3 vN; varying vec3 vC; varying vec2 vUv; varying float vT; varying vec3 vV;
void main() {
  float key = max(0., dot(vN, vec3(.46, .72, .52))), sky = .5 + .5 * vN.y;
  vec3 c = vC * (.10 + .20 * sky + .62 * key) + vC * vC * .12;
  vec2 e = min(vUv, 1. - vUv) / max(fwidth(vUv), vec2(1e-4));
  c += vC * uEdge * (1. - smoothstep(.4, 1.6, min(e.x, e.y)));
  float h = (uHead - vT) * 60.;
  c += (vC * .6 + .4) * exp(-h * h) * step(vT, uHead) * step(uHead, .999);
  c += vC * uFlash;
  gl_FragColor = vec4(c, uOpacity * (1. - smoothstep(9., 15., -vV.z)));
}
`;

export type Box = { x: number; y: number; z: number; w: number; h: number; d: number; t: number; c: THREE.Color };
export function solids(list: Box[], edge = 0.35, geo: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)) {
  const aT = new Float32Array(list.length);
  const U = { uHead: { value: 2 }, uUp: { value: 1 }, uOpacity: { value: 0 }, uEdge: { value: edge }, uFlash: { value: 0 } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: solidVert, fragmentShader: solidFrag, transparent: true }), list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const set = (i: number, b: Box) => { mesh.setMatrixAt(i, m.compose(P.set(b.x, b.y, b.z), q, S.set(b.w, Math.max(1e-4, b.h), b.d))); mesh.setColorAt(i, b.c); aT[i] = b.t; };
  list.forEach((b, i) => set(i, b));
  geo.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 1));
  mesh.frustumCulled = false; mesh.renderOrder = -4;
  return { mesh, U, list, set, touch() { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }, dispose() { geo.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); } };
}
const flat = (color: string, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, ...o });

interface Model { root: THREE.Group; update(vis: number, dt: number, t: number, still: boolean): void; dispose(): void }
const C = (s: string) => new THREE.Color(s);

// ── 0: one method's limit as a lit curtain, with the losses that went through it ──
function recordModel(V: VarRecord): Model {
  const root = new THREE.Group(), T = V.dates.length, METHODS = ['gaussian', 'hist', 'garch', 'gjr', 'fhs', 'split', 'rolling', 'aci', 'dtaci'];
  const X = (i: number) => (i / (T - 1) - 0.5) * RECORD.w, Y = (v: number) => v * RECORD.h + RECORD.y;
  const pos = new Float32Array(T * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const side = new Float32Array(T * 2).map((_, i) => i % 2); geo.setAttribute('aS', new THREE.BufferAttribute(side, 1));
  geo.setIndex(Array.from({ length: T - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const U = { uC: { value: C('#45E0BC') }, uO: { value: 0 }, uDraw: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float aS; varying float vS; varying float vX; void main(){ vS = aS; vX = position.x / ${RECORD.w.toFixed(2)} + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uO, uDraw; varying float vS; varying float vX; void main(){ if (vX > uDraw) discard; float lip = 1. - smoothstep(0., .02, vS); float head = exp(-(uDraw - vX) * 40.) * step(uDraw, .999); gl_FragColor = vec4(mix(uC, vec3(1.), lip * .5 + head * .5), uO * (lip * .95 + pow(1. - vS, 2.4) * .42 + head * .5)); }` });
  const curtain = new THREE.Mesh(geo, mat); curtain.frustumCulled = false; curtain.renderOrder = -5; root.add(curtain);
  const red = C('#FF5A45'), bars = solids(Array.from({ length: 220 }, () => ({ x: 0, y: 0, z: 0, w: 0, h: 0, d: 0, t: 5, c: red })), 0.2); root.add(bars.mesh);
  let key = '', draw = 0;
  function build() {
    const { varConf, varMethod } = live.workCtrl, L = V.levels[String(varConf) as '95' | '99'], v = L.var[varMethod], b = L.breach[varMethod];
    const z = (METHODS.indexOf(varMethod) / 8 - 0.5) * RECORD.d + (varConf === 99 ? 0.05 : 0); let k = 0;
    for (let i = 0; i < T; i++) { pos.set([X(i), Y(v[i]), z, X(i), Y(v[i]) - 0.62, z], i * 6); if (b[i] === '1' && k < 220) { const y = Y(Math.min(V.r[i], v[i] - 25)); bars.set(k++, { x: X(i), y, z: z + 0.012, w: 0.012, h: Y(v[i]) - y, d: 0.012, t: (i / T), c: red }); } }
    for (; k < 220; k++) bars.set(k, { x: 0, y: 0, z: 0, w: 0, h: 0, d: 0, t: 5, c: red });
    geo.attributes.position.needsUpdate = true; (bars.mesh.geometry.getAttribute('aT') as THREE.BufferAttribute).needsUpdate = true; bars.touch(); draw = 0;
  }
  return { root, update(vis, dt, _t, still) {
    const k = `${live.workCtrl.varConf}${live.workCtrl.varMethod}`; if (k !== key) { key = k; build(); }
    if (vis < 0.05) draw = 0;
    draw = still ? 1 : Math.min(1, draw + dt * 0.42 * (vis > 0.5 ? 1 : 0)); const e = ease(draw);
    U.uO.value = vis * 0.9; U.uDraw.value = e; bars.U.uHead.value = e >= 1 ? 2 : e; bars.U.uOpacity.value = vis;
  }, dispose() { geo.dispose(); mat.dispose(); bars.dispose(); } };
}

// ── 1: the recorded book, replayed tick by tick ──
function bookModel(A: ApexRecord): Model {
  const root = new THREE.Group(), bid = C('#1FA98A'), ask = C('#D9402E');
  const S = solids(bookBoxes(A).map((b) => ({ x: b.x, y: b.y, z: b.z, w: b.w, h: b.h * 0.985, d: b.d, t: b.t / 300, c: b.s < 0 ? bid : ask })), 0.1); root.add(S.mesh);
  const lg = new THREE.BufferGeometry().setFromPoints(A.f.map(([m], i) => new THREE.Vector3(bookX(m), BOOK.y + 0.02, bookZ(i + 1)))), lm = new THREE.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false });
  const mid = new THREE.Line(lg, lm); mid.renderOrder = 3; root.add(mid);
  let seq = -1, head = 0, flash = 0, was = false;
  return { root, update(vis, dt, _t, still) {
    const w = live.workCtrl;
    if (seq !== w.apexSeq) { if (seq >= 0) { if (w.apexAction === 'crash') { head = 140 / 300; verb('splash', { strength: 1 }); } else if (w.apexAction === 'replay') head = 0; else { flash = 1; verb('splash', { strength: 0.5 }); } } seq = w.apexSeq; }
    if (vis > 0.3 && !was) { was = true; head = 0; } else if (vis < 0.02) was = false;
    head = still ? 1.05 : Math.min(1.05, head + dt * 0.24); flash *= Math.exp(-3 * dt);
    S.U.uHead.value = head; S.U.uOpacity.value = vis; S.U.uFlash.value = flash * 0.7; lm.opacity = vis * 0.9; lg.setDrawRange(0, Math.floor(Math.min(1, head) * 300));
  }, dispose() { S.dispose(); lg.dispose(); lm.dispose(); } };
}

// ── 2: a drawn ship and a made-up field of 28 readings ──
function shipModel(): Model {
  const root = new THREE.Group(), Y = -0.62, L = 1.55, P: number[] = [], N = 48, M = 8;
  const at = (i: number, j: number, s: number): P3 => { const u = (i / N) * 2 - 1, v = j / M; return [u * L * (0.94 + 0.06 * v), Y + v * (0.2 + 0.1 * Math.max(0, u)), s * shipBeam(u) * (0.72 + 0.28 * v) * 0.985]; };
  for (const s of [1, -1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = at(i, j, s), b = at(i + 1, j, s), c = at(i + 1, j + 1, s), d = at(i, j + 1, s); P.push(...(s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]).flat()); }
  for (let i = 0; i < N; i++) { const a = at(i, M, 1), b = at(i + 1, M, 1), c = at(i + 1, M, -1), d = at(i, M, -1); P.push(...[a, b, c, a, c, d].flat()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const hullU = { uO: { value: 0 } }, hm = new THREE.ShaderMaterial({ uniforms: hullU, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normalize(mat3(modelMatrix) * normal); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uO; varying vec3 vN; varying float vY; void main(){ float k = max(0., dot(vN, vec3(.46,.72,.52))), b = max(0., dot(vN, vec3(-.6,.2,-.6))); gl_FragColor = vec4(vec3(.05,.09,.13) + vec3(.34,.46,.54) * k + vec3(.05,.28,.34) * b, uO); }' });
  const hull = new THREE.Mesh(g, hm); hull.renderOrder = -4; root.add(hull);
  const grey = C('#6F8894'), S = solids(([[0.18, 0.21, 0.72, 0.18, 0.3], [0.3, 0.39, 0.36, 0.15, 0.24], [-0.42, 0.21, 0.36, 0.2, 0.24], [-0.9, 0.21, 0.34, 0.1, 0.26], [0.86, 0.27, 0.2, 0.08, 0.14], [0.3, 0.54, 0.025, 0.56, 0.025], [0.3, 0.8, 0.05, 0.02, 0.4], [-0.42, 0.41, 0.09, 0.12, 0.09]] as const).map(([x, y, w, h, d]) => ({ x, y: Y + y, z: 0, w, h, d, t: 0, c: grey })), 0.25); root.add(S.mesh);
  const calm = C('#3CC9D9'), hot = C('#FF5A45'), R = solids(READINGS.map((a, i) => { const th = (i / READINGS.length) * Math.PI * 2; return { x: 0.3 + Math.cos(th) * 1.5, y: Y + 1.22, z: Math.sin(th) * 1.5, w: 0.035, h: a * 0.5, d: 0.035, t: 0, c: calm.clone() }; }), 0.5); root.add(R.mesh);
  const sg = new THREE.CircleGeometry(1.5, 96), su = { uO: { value: 0 }, uA: { value: 0 } }, sm = new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy / 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uO, uA; varying vec2 vP; void main(){ float a = fract((uA - atan(vP.y, vP.x)) / 6.28318), d = length(vP); gl_FragColor = vec4(.24, .78, .85, uO * (exp(-a * 9.) * .5 + exp(-a * 160.) * .7) * (1. - smoothstep(.98, 1., d))); }' });
  const sweep = new THREE.Mesh(sg, sm); sweep.rotation.x = -Math.PI / 2; sweep.position.set(0.3, Y + 1.21, 0); sweep.renderOrder = 2; root.add(sweep);
  const cut = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.004, 6, 160), flat('#FFFFFF')); cut.rotation.x = Math.PI / 2; root.add(cut);
  return { root, update(vis, _dt, t, still) {
    const th = live.workCtrl.navalThreshold, a = still ? 1.2 : t * 0.9;
    READINGS.forEach((v, i) => { const lag = (((a + (i / READINGS.length) * Math.PI * 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), echo = still ? 0.6 : Math.exp(-lag * 0.5); R.list[i].c.copy(v >= th ? hot : calm).multiplyScalar(0.45 + 0.9 * echo); R.set(i, R.list[i]); }); R.touch();
    cut.position.set(0.3, Y + 1.22 + th * 0.5, 0); (cut.material as THREE.MeshBasicMaterial).opacity = vis * 0.6;
    root.position.y = still ? 0 : Math.sin(t * 0.7) * 0.012; root.rotation.z = still ? 0 : Math.sin(t * 0.55) * 0.008;
    hullU.uO.value = S.U.uOpacity.value = R.U.uOpacity.value = su.uO.value = vis; su.uA.value = -a;
  }, dispose() { g.dispose(); hm.dispose(); S.dispose(); R.dispose(); sg.dispose(); sm.dispose(); cut.geometry.dispose(); (cut.material as THREE.Material).dispose(); } };
}

// ── 3: thirteen illustrative capital stacks; below cover, the equity slips and falls ──
function stacksModel(): Model {
  const root = new THREE.Group(), tone = [C('#3E6FD9'), C('#E0A53A'), C('#E9E2D0')], red = C('#FF4A36'), slip = new Float32Array(13);
  const make = (bp: number, t: number): Box[] => stacks(bp).flatMap((s, i) => { let y = -0.95; const k = slip[i]; return s.parts.map((h, p) => { const b = { x: s.x + (p === 2 ? k * 0.2 : 0), y: y - (p === 2 ? k * k * 0.12 : 0), z: s.z, w: 0.27, h: h - 0.012, d: 0.27, t: i / 26, c: tone[p].clone().lerp(red, k * (p === 2 ? 1 : 0.35) * (0.8 + 0.2 * Math.sin(t * 5 + i))) }; y += h; return b; }); });
  const S = solids(make(0, 0), 0.4); root.add(S.mesh); let head = 0;
  return { root, update(vis, dt, t, still) {
    const L = stacks(live.workCtrl.dcShockBp); L.forEach((s, i) => { const to = s.broken ? 1 : 0; slip[i] = still ? to : slip[i] + (to - slip[i]) * (1 - Math.exp(-5 * dt)); });
    make(live.workCtrl.dcShockBp, still ? 0 : t).forEach((b, i) => S.set(i, b)); S.touch();
    if (vis < 0.03) head = 0; head = still ? 2 : Math.min(2, head + dt * 0.55); S.U.uHead.value = head; S.U.uOpacity.value = vis;
  }, dispose() { S.dispose(); } };
}

// ── 4: two ledgers; every transfer lands as an equal credit ──
function railsModel(): Model {
  const root = new THREE.Group(), N = 24, X = (k: number) => (k / (N - 1) - 0.5) * 4.4, a = C('#7A6BFF'), b = C('#3FE0A8'), LIVE = 40;
  const S = solids([-1, 1].flatMap((s) => Array.from({ length: N }, (_, k) => ({ x: X(k), y: -0.95, z: s * 1.38, w: 0.125, h: 0.235, d: 0.235, t: k / 60, c: (s < 0 ? a : b).clone() }))), 0.45); root.add(S.mesh);
  const D = solids(Array.from({ length: LIVE }, () => ({ x: 0, y: 0, z: 0, w: 0.05, h: 0.05, d: 0.05, t: 0, c: a.clone() })), 0.9); root.add(D.mesh);
  const way = Array.from({ length: LIVE }, (_, i) => ({ k: (i * 7) % N, u: (i * 0.618) % 1, v: 0.11 + ((i * 13) % 10) * 0.012 })), glow = new Float32Array(N * 2); let seq = -1, burst = 0;
  return { root, update(vis, dt, _t, still) {
    if (seq !== live.workCtrl.koduSeq) { if (seq >= 0) { burst = 1; verb('splash', { strength: 0.7 }); way.forEach((w, i) => { if (i < 12) { w.u = -i * 0.03; w.v = 0.5; w.k = (seq * 5 + i * 2) % N; } }); } seq = live.workCtrl.koduSeq; }
    burst *= Math.exp(-2 * dt);
    way.forEach((w, i) => { if (!still) w.u += dt * w.v; if (w.u >= 1) { glow[N + w.k] = 1; w.u = 0; w.v = 0.11 + ((i * 13) % 10) * 0.012; w.k = (w.k + 5) % N; glow[w.k] = 1; }
      const u = Math.max(0, w.u), lift = 0.5 + 0.34 * Math.sin(w.k * 1.7) + 0.1 * Math.cos(w.k * 3.1), m = D.list[i]; m.x = X(w.k) + 0.22 * Math.sin(u * Math.PI) * Math.sin(w.k); m.y = -0.745 + lift * 1.5 * Math.sin(u * Math.PI); m.z = (u - 0.5) * 2.5; m.c.copy(a).lerp(b, u).multiplyScalar(1.7); D.set(i, m); }); D.touch();
    for (let i = 0; i < N * 2; i++) { glow[i] *= Math.exp(-2.2 * dt); const m = S.list[i]; m.c.copy(i < N ? a : b).multiplyScalar(0.75 + glow[i] * 1.3); S.set(i, m); } S.touch();
    S.U.uOpacity.value = D.U.uOpacity.value = vis; S.U.uFlash.value = burst * 0.5;
  }, dispose() { S.dispose(); D.dispose(); } };
}

// ── 5: the memo, its calculations, its evidence and the filings under it ──
type Graph = Parameters<typeof creditTree>[0];
function rootsModel(G: Graph): Model {
  const root = new THREE.Group(), T = creditTree(G), W = 1.7 * 0.62, H = 2.2 * 0.55, c = document.createElement('canvas'); c.width = 1100; c.height = Math.round((1100 * H) / W);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#10131c'; x.textBaseline = 'middle';
  const yOf = (v: number) => ((3.3 * 0.55 - 1.25 * 0.55 + H / 2 - v) / H) * c.height;
  x.font = '600 34px Georgia, serif'; x.fillText('Credit memo: UPS, VOD, CMCSA', 64, yOf(T.claimAt[0][1]) - 62);
  x.font = '21px Georgia, serif'; G.claims.forEach((k, i) => { let s = k.s; while (x.measureText(s).width > c.width - 128 && s.length > 4) s = `${s.slice(0, -4)}...`; x.fillText(s, 64, yOf(T.claimAt[i][1])); });
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
  const U = { uM: { value: tex }, uO: { value: 0 }, uRun: { value: 2 }, uInk: { value: C('#FFFFFF') } };
  const pm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D uM; uniform float uO, uRun; uniform vec3 uInk; varying vec2 vU; void main(){ float ink = 1. - texture2D(uM, gl_FrontFacing ? vU : vec2(1. - vU.x, vU.y)).r, y = 1. - vU.y; float q = (y - uRun) * 26.; vec3 paper = vec3(.93, .95, .99) * (.86 + .14 * vU.y), c = mix(paper, vec3(.05, .07, .12), ink); c = mix(c, uInk, exp(-q * q) * .55 * step(uRun, 1.2)); vec2 e = min(vU, 1. - vU); c = mix(uInk, c, smoothstep(.004, .008, min(e.x, e.y))); gl_FragColor = vec4(c, uO); }' });
  const page = new THREE.Mesh(new THREE.PlaneGeometry(W, H), pm); page.position.set(0, (3.3 - 1.25) * 0.55, -0.004); page.renderOrder = -4; root.add(page);
  const blue = C('#3D7BFF'), mint = C('#7FE8C4'), paper = C('#C9D3E6'), calcs = Object.values(T.calcAt).map(T.fit), ev = T.evAt.filter(Boolean).map(T.fit);
  const S = solids([
    ...calcs.map((p) => ({ x: p[0], y: p[1] - 0.03, z: p[2], w: 0.06, h: 0.06, d: 0.06, t: 0.45, c: mint.clone() })),
    ...ev.map((p) => ({ x: p[0], y: p[1] - 0.012, z: p[2], w: 0.034, h: 0.024, d: 0.034, t: 0.7, c: blue.clone() })),
    ...['UPS', 'VOD', 'CMCSA'].flatMap((s, k) => Array.from({ length: G.sources[s] ?? 0 }, (_, j) => ({ x: T.fileAt[k][0], y: (-1.79 - j * 0.085 - 1.25) * 0.55, z: 0, w: 0.48, h: 0.036, d: 0.62, t: 0.9, c: paper.clone() }))),
  ], 0.5); root.add(S.mesh);
  let seq = -1, run = 9, held = false; const goal = C('#FFFFFF');
  return { root, update(vis, dt, _t, still) {
    const w = live.workCtrl;
    if (seq !== w.creditRunSeq) { if (seq >= 0) { run = 0; setWorkCtrl({ creditState: 'verifying' }); } seq = w.creditRunSeq; }
    // the check walks down the memo, stops once to repair, then finishes
    if (run < 4) { const was = run; run += still ? 4 : dt; if (was < 1.6 && run >= 1.6) setWorkCtrl({ creditState: 'repair' }); if (was < 2.4 && run >= 2.4) setWorkCtrl({ creditState: 'verifying' }); if (run >= 4) setWorkCtrl({ creditState: 'idle' }); }
    if (w.creditHold >= 0.98 && !held) { held = true; if (w.creditStale) { setWorkCtrl({ creditState: 'stale409', creditHold: 0 }); verb('splash', { strength: 1 }); } else { setWorkCtrl({ creditState: 'approved' }); verb('gather', { strength: 0.6 }); } } else if (w.creditHold < 0.2) held = false;
    const y = run < 1.6 ? run * 0.4 : run < 2.4 ? 0.64 : 0.64 + (run - 2.4) * 0.3; U.uRun.value = run < 4 ? y : 2;
    goal.set(w.creditState === 'approved' ? '#2FCB8E' : w.creditState === 'stale409' ? '#FF4A36' : w.creditState === 'repair' ? '#FFB13D' : run < 4 ? '#5FA0FF' : '#FFFFFF'); U.uInk.value.lerp(goal, 1 - Math.exp(-8 * dt));
    U.uO.value = vis; S.U.uOpacity.value = vis; S.U.uFlash.value = run < 4 ? 0.25 : 0;
  }, dispose() { tex.dispose(); pm.dispose(); page.geometry.dispose(); S.dispose(); } };
}

export function createWorkModels(parent: THREE.Object3D) {
  const root = new THREE.Group(); parent.add(root);
  const make: (() => Promise<Model>)[] = [async () => recordModel(await varRecord()), async () => bookModel(await apexRecord()), async () => shipModel(), async () => stacksModel(), async () => railsModel(), async () => rootsModel(await creditGraph() as Graph)];
  const models: (Model | null)[] = make.map(() => null), asked = new Set<number>(), vis = make.map(() => 0); let dead = false;
  const want = (i: number) => { if (asked.has(i)) return; asked.add(i); make[i]().then((m) => { if (dead) { m.dispose(); return; } m.root.visible = false; root.add(m.root); models[i] = m; }).catch(() => { asked.delete(i); }); };
  return {
    update(w2: number, dt: number, t: number, still: boolean) {
      if (w2 > 0.05 && live.proj >= 0) want(live.proj);
      models.forEach((m, i) => {
        const to = live.proj === i ? w2 : 0;
        // the dots move first; the solid follows them in, and leaves before they go
        vis[i] = still ? to : vis[i] + (to - vis[i]) * (1 - Math.exp(-(to > vis[i] ? 1.9 : 7) * dt));
        if (!m) return;
        m.root.visible = vis[i] > 0.01; if (m.root.visible || vis[i] > 0) m.update(vis[i], dt, t, still);
      });
    },
    dispose() { dead = true; models.forEach((m) => m?.dispose()); parent.remove(root); },
  };
}
