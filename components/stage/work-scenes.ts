/**
 * The solid halves of Aegis: risk, Apex Arena and Better with Less. Until December 2026 these three were only dots, so a
 * machine that fell back to the simpler engine showed nothing there. Each uses the same data and places as its dots (motion.ts).
 */
import * as THREE from 'three';
import { live } from './bridge';
import type { ApexRecord } from './form-data';
import type { VarRecord } from './forms';
import { gloss, shape } from './gloss';
import { bookTexture, RECEIPTS, SMALL, BIG } from './living';
import { solids, type Box, type Model } from './work-models';

const C = (s: string) => new THREE.Color(s), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler();

/** A glass vessel as wide as the loss the model allowed for, a core as wide as what was lost, and a thorn for each day that broke through. */
export function vesselModel(V: VarRecord): Model {
  const root = new THREE.Group(), T = V.r.length, STEP = 8, X = (i: number) => (i / (T - 1) - 0.5) * 5.4, rad = (v: number) => 0.13 + 1.55 * (1 - Math.exp(-v * 0.00115));
  const lathe = (r: (i: number) => number) => { const p: THREE.Vector2[] = []; for (let i = 0; i < T; i += STEP) p.push(new THREE.Vector2(r(i), X(i))); return new THREE.LatheGeometry(p, 48).rotateZ(-Math.PI / 2); };
  const worst = (i: number) => { let w = 0; for (let k = i; k < Math.min(T, i + STEP); k++) w = Math.max(w, -V.r[k]); return w; };
  const core = shape(lathe((i) => Math.max(0.03, rad(worst(i)) * 0.62)), 'float d = .5 + .5 * dot(N, vec3(.36, .80, .48)); c = mix(vec3(.02, .10, .09), vec3(.10, .62, .48), d * d) + vec3(.2, .9, .7) * pow(f, 3.) * .6;', true);
  (core.mesh.material as THREE.Material).depthWrite = true; core.mesh.renderOrder = -4; root.add(core.mesh);
  const glass = shape(new THREE.BufferGeometry(), 'float s = pow(max(0., dot(R, unit(vec3(.3, .8, .55)))), 26.); c = vec3(.16, .78, .62) * (.25 + 1.1 * f) + s; a = .07 + .5 * f * f * f + .5 * s;'); root.add(glass.mesh);
  const MAX = 160, thorn = gloss(new THREE.ConeGeometry(0.022, 1, 7).translate(0, 0.5, 0), MAX, 'porcelain'), red = C('#FF4A34'); root.add(thorn.mesh);
  let key = '';
  const build = () => {
    const w = live.workCtrl, k = `${w.varMethod}${w.varConf}`; if (k === key) return; key = k;
    const v = V.levels[w.varConf === 99 ? '99' : '95'].var[w.varMethod]; if (!v) return;
    glass.mesh.geometry.dispose(); glass.mesh.geometry = lathe((i) => { let s = 0, n = 0; for (let j = i; j < Math.min(T, i + STEP); j++) { s -= v[j]; n++; } return rad(s / n); });
    let n = 0;
    for (let i = 0; i < T && n < MAX; i++) if (V.r[i] < v[i]) {
      const s = Math.sin(i * 1.7 * 12.9898 + 4.1) * 43758.5453, an = (s - Math.floor(s)) * 2 * Math.PI, a = rad(-v[i]) * 0.9;
      M.compose(P.set(X(i), Math.cos(an) * a, Math.sin(an) * a), Q.setFromEuler(E.set(an, 0, 0)), Z.set(1, rad(-V.r[i]) + 0.34 - a, 1)); thorn.mesh.setMatrixAt(n, M); thorn.mesh.setColorAt(n++, red);
    }
    thorn.mesh.count = n; thorn.touch();
  };
  return { root, update(vis, _dt, t, still) { build(); root.rotation.x = still ? 0 : t * 0.12; for (const g of [core, glass, thorn]) g.U.uO.value = vis; },
    dispose() { [core, glass, thorn].forEach((g) => g.dispose()); } };
}

/** The recorded order book as stands: buyers on one side, sellers on the other, the newest moment nearest the pit. */
export function arenaModel(A: ApexRecord): Model {
  const root = new THREE.Group(), book = bookTexture(A), TIERS = 13, LV = 8, N = TIERS * LV * 2, seat = gloss(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), N, 'porcelain');
  const buy = [C('#0F7A62'), C('#3CF0BE')], sell = [C('#8F1F14'), C('#FF5A45')], col = new THREE.Color(), PLAY = 20; root.add(seat.mesh);
  const mast = gloss(new THREE.CylinderGeometry(0.016, 0.016, 1, 12).translate(0, 0.5, 0), 1, 'metal'), ball = gloss(new THREE.SphereGeometry(0.075, 24, 16), 1, 'porcelain'); root.add(mast.mesh, ball.mesh);
  const pit = shape(new THREE.CircleGeometry(0.33, 48).rotateX(-Math.PI / 2).translate(0, -1, 0), 'c = vec3(.35, .22, .16); a = .55;'); root.add(pit.mesh);
  const tall = new Float32Array(N); let clock = 0.12, seq = -1;
  return { root, update(vis, dt, _t, still, h) {
    const w = live.workCtrl; if (seq !== w.apexSeq) { if (seq >= 0) clock = w.apexAction === 'crash' ? 146 / 299 : w.apexAction === 'replay' ? 0 : clock; seq = w.apexSeq; }
    clock = still ? 0.6 : clock + dt / 17; if (clock * 17 > PLAY) clock = 0.02;
    const head = h.head >= 0 ? h.head : Math.min(1, clock), k = still ? 1 : 1 - Math.exp(-9 * dt);
    for (let i = 0; i < N; i++) {
      const s = i % 2, lv = (i >> 1) % LV, tier = Math.floor(i / (LV * 2)) / TIERS, tk = head * 299 - tier * 96, an = (((lv + 0.5) / LV) * 0.94 + 0.03) * Math.PI, R = 0.42 + tier * 2.15, side = s ? 1 : -1;
      const up = tk < 0 ? 0 : book.d[((1 + lv + s * 8) * book.w + Math.floor(clamp(tk, 0, 299))) * 4], shock = Math.exp(-(((tk - 151) * 0.16) ** 2)); tall[i] += (0.03 + up * 0.021 - tall[i]) * k;
      const x = side * Math.sin(an) * R, z = Math.cos(an) * R;
      seat.mesh.setMatrixAt(i, M.compose(P.set(x, -1 + tier * tier * 0.7 + shock * 0.12, z), Q.setFromEuler(E.set(0, Math.atan2(x, z), 0)), Z.set(R * 0.33, tall[i], 0.13)));
      const [a, b] = s ? sell : buy; seat.mesh.setColorAt(i, col.copy(a).lerp(b, clamp(up / 45) * 0.8 + shock * 0.6));
    }
    seat.touch();
    const mid = book.d[Math.floor(head * 299) * 4], top = 0.1 + clamp((mid - 2050) / 200) * 1.5;
    mast.mesh.setMatrixAt(0, M.compose(P.set(0, -1, 0), Q.identity(), Z.set(1, top, 1))); mast.mesh.setColorAt(0, col.set('#FFE9D6')); mast.touch();
    ball.mesh.setMatrixAt(0, M.compose(P.set(0, -1 + top, 0), Q.identity(), Z.setScalar(1))); ball.mesh.setColorAt(0, col.set('#FFD9A0')); ball.touch();
    for (const g of [seat, mast, ball, pit]) g.U.uO.value = vis;
  }, dispose() { [seat, mast, ball, pit].forEach((g) => g.dispose()); } };
}

/** Three real receipts go into the small cube and come out as names. The frame behind it is the large model, to scale. */
export function readerModel(): Model {
  const root = new THREE.Group(), W = 760, H = 190, n = RECEIPTS.length, cv = document.createElement('canvas'); cv.width = W; cv.height = H * n * 2; const x = cv.getContext('2d')!; x.textBaseline = 'middle';
  RECEIPTS.forEach(([from, to], i) => {
    const y = i * 2 * H, bad = i === 2;
    x.fillStyle = '#F4EFE3'; x.fillRect(0, y, W, H); x.fillStyle = '#17120E'; x.font = '600 58px ui-monospace, Menlo, monospace'; x.fillText(from, 40, y + H / 2 + 4); x.fillRect(40, y + 26, W - 80, 3); x.fillRect(40, y + H - 28, W - 80, 3);
    x.fillStyle = bad ? '#FE7C3E' : '#C3D0FF'; x.fillRect(0, y + H, W, H); x.fillStyle = '#14131F'; x.font = `600 ${bad ? 74 : 96}px Georgia, serif`; x.fillText(to, 40, y + H * 1.5 + 4);
  });
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; const w = 1.42, h = (w * H) / W;
  const card = (row: number) => {
    const g = new THREE.PlaneGeometry(w, h, 20, 1), A = g.attributes.position, uv = g.attributes.uv; for (let j = 0; j < A.count; j++) { A.setZ(j, 0.035 * Math.sin(A.getX(j) * 4)); uv.setY(j, 1 - (row + 1 - uv.getY(j)) / (n * 2)); }
    const U = { uM: { value: tex }, uO: { value: 0 } }, mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; varying float vZ; void main(){ vU = uv; vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uM; uniform float uO; varying vec2 vU; varying float vZ; void main(){ gl_FragColor = vec4(pow(texture2D(uM, vU).rgb, vec3(.4545)) * (.9 + vZ * 2.6), uO); }' });
    tex.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = -4; root.add(mesh); return { mesh, U, dispose() { g.dispose(); mat.dispose(); } };
  };
  const ins = RECEIPTS.map((_, i) => card(i * 2)), outs = RECEIPTS.map((_, i) => card(i * 2 + 1));
  const cube = gloss(new THREE.BoxGeometry(SMALL * 1.5, SMALL * 1.5, SMALL * 1.5), 1, 'metal'); root.add(cube.mesh);
  const b = BIG * 1.5, r = 0.016, c = C('#8E9BD6'), edges: Box[] = []; for (const p of [-1, 1]) for (const q of [-1, 1]) edges.push({ x: 0, y: p * b / 2 - r / 2, z: q * b / 2, w: b, h: r, d: r, t: 0, c }, { x: p * b / 2, y: q * b / 2 - r / 2, z: 0, w: r, h: r, d: b, t: 0, c }, { x: p * b / 2, y: -b / 2, z: q * b / 2, w: r, h: b, d: r, t: 0, c });
  const big = solids(edges, 0.3); big.mesh.position.set(0.1, 0, -0.9); root.add(big.mesh);
  const ease = (v: number) => { const s = clamp(v); return s * s * (3 - 2 * s); }; let feed = 99, seq = live.workCtrl.readSeq, heat = 0;
  return { root, update(vis, dt, t, still) {
    if (seq !== live.workCtrl.readSeq) { seq = live.workCtrl.readSeq; feed = 0; } feed += dt; let busy = 0;
    for (let i = 0; i < n; i++) {
      let u = (t * 0.105 + i / 3 + 0.03) % 1; if (feed < 7) u = clamp(0.4 + (feed - i * 0.5 - 0.25) * 0.11, 0.39, 0.95); if (still) u = i === 1 ? 0.2 : 0.8;
      const y = (1 - i) * 0.62, a = ease((u - 0.4) / 0.08), o = ease((u - 0.48) / 0.08), back = ease((u - 0.96) / 0.04); busy = Math.max(busy, a * (1 - o));
      const I = ins[i], O = outs[i], s = Math.max(1e-3, 1 - a * 0.86);
      I.mesh.position.set(-1.3 * (1 - a), y * (1 - a), 0.02 * i); I.mesh.scale.set(s, s, s); I.U.uO.value = vis * (a < 1 ? 1 : back);
      if (a >= 1) { I.mesh.position.set(-1.3 - 0.4 * (1 - back), y, 0.02 * i); I.mesh.scale.setScalar(1); }
      const q = Math.max(1e-3, 0.14 + 0.86 * o); O.mesh.position.set(1.32 * o, y * o, 0.02 * i); O.mesh.scale.set(q, q, q); O.U.uO.value = vis * (o > 0 ? 1 - back : 0); I.mesh.visible = I.U.uO.value > 0.01; O.mesh.visible = O.U.uO.value > 0.01;
    }
    heat += (busy - heat) * Math.min(1, dt * 8);
    cube.mesh.setMatrixAt(0, M.compose(P.set(0, 0, 0), Q.setFromEuler(E.set(0.5, still ? 0.6 : t * 0.5, 0.2)), Z.setScalar(1 + heat * 0.25))); cube.mesh.setColorAt(0, c.clone().set('#FF9A62').multiplyScalar(0.8 + heat)); cube.touch();
    big.mesh.rotation.y = still ? 0.5 : t * 0.16; cube.U.uO.value = vis; big.U.uOpacity.value = vis * 0.75;
  }, dispose() { tex.dispose(); cube.dispose(); big.dispose(); [...ins, ...outs].forEach((k) => k.dispose()); } };
}
