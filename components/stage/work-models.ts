/**
 * The solid half of each project: lit models that stand inside the particle shapes and are built from the
 * same data (form-data.ts). WorkDeck's controls and the project rooms drive them through live.workCtrl.
 * 2 a ship, 3 capital stacks, 4 ledgers, 5 evidence tree, 7 five pages (2 and 7 are in work-solids.ts); 0 the risk vessel, 1 the arena,
 * 6 the receipt reader (work-scenes.ts). Every project has one, so none is empty when the dots fall back to the simpler engine.
 */
import * as THREE from 'three';
import { live, setWorkCtrl, verb } from './bridge';
import { apexRecord, creditGraph, varRecord } from './forms';
import { creditTree, stacks } from './form-data';
import type { HeroState } from './living-drive';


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

export interface Model { root: THREE.Group; update(vis: number, dt: number, t: number, still: boolean, h: HeroState): void; dispose(): void }
const C = (s: string) => new THREE.Color(s);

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
  const make: ((() => Promise<Model>) | null)[] = [async () => (await import('./work-scenes')).vesselModel(await varRecord()), async () => (await import('./work-scenes')).arenaModel(await apexRecord()), async () => (await import('./work-solids')).shipModel(), async () => stacksModel(), async () => railsModel(), async () => rootsModel(await creditGraph() as Graph), async () => (await import('./work-scenes')).readerModel(), async () => (await import('./work-solids')).pagesModel()];
  const models: (Model | null)[] = make.map(() => null), asked = new Set<number>(), vis = make.map(() => 0); let dead = false;
  const want = (i: number) => { const f = make[i]; if (!f || asked.has(i)) return; asked.add(i); f().then((m) => { if (dead) { m.dispose(); return; } m.root.visible = false; root.add(m.root); models[i] = m; }).catch(() => { asked.delete(i); }); };
  return {
    update(w2: number, dt: number, t: number, still: boolean, h: HeroState) {
      if (w2 > 0.05 && live.proj >= 0) want(live.proj);
      models.forEach((m, i) => {
        const to = live.proj === i ? w2 : 0;
        // the dots move first; the solid follows them in, and leaves before they go
        vis[i] = still ? to : vis[i] + (to - vis[i]) * (1 - Math.exp(-(to > vis[i] ? 1.9 : 7) * dt));
        if (!m) return;
        m.root.visible = vis[i] > 0.01; if (m.root.visible || vis[i] > 0) m.update(vis[i], dt, t, still, h);
      });
    },
    dispose() { dead = true; models.forEach((m) => m?.dispose()); parent.remove(root); },
  };
}
