/**
 * The solid half of the playground: one object per toy, standing inside its particle shape and driven by
 * live.toy (components/side/Toy.tsx).
 */
import * as THREE from 'three';
import { live } from './bridge';
import { solids, type Box } from './work-models';
import type { FormId } from './forms';

interface Model { root: THREE.Group; update(vis: number, dt: number, t: number, still: boolean): void; dispose(): void }
const C = (s: string) => new THREE.Color(s), TAU = Math.PI * 2;
/** Two-sided light for thin things: whichever face you see is the lit one. */
const LIGHT = 'vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); float key = abs(dot(N, vec3(.46, .72, .52)));';
const VERT = (move: string) => `varying vec3 vW; varying vec2 vU; uniform float uA, uB; void main(){ vec3 p = position; vU = uv; ${move} vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
function sheet(geo: THREE.BufferGeometry, move: string, frag: string) {
  const U = { uO: { value: 0 }, uA: { value: 0 }, uB: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, side: THREE.DoubleSide, vertexShader: VERT(move), fragmentShader: `uniform float uO, uA, uB; varying vec3 vW; varying vec2 vU; void main(){ ${frag} }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -4;
  return { mesh, U, dispose() { geo.dispose(); mat.dispose(); } };
}

/** The beat, laid out as four rings of eight. */
function music(): Model {
  const root = new THREE.Group(), tone = [C('#FF8A5C'), C('#FF5CA8'), C('#FFD9A0'), C('#8A5CFF')], off = C('#3A2470'), lift = new Float32Array(32);
  const list: Box[] = Array.from({ length: 32 }, (_, i) => { const k = i >> 3, a = ((i & 7) / 8) * TAU - Math.PI / 2, r = 0.5 + k * 0.42; return { x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, w: 0.13, h: 0.04, d: 0.13, t: 0, c: off.clone() }; });
  const S = solids(list, 0.7); root.add(S.mesh);
  return { root, update(vis, dt) {
    const { seq, step } = live.toy;
    list.forEach((b, i) => { const on = seq[i], hot = on && (i & 7) === step ? 1 : 0; lift[i] = hot ? 1 : lift[i] * Math.exp(-6 * dt); b.h = 0.04 + on * 0.16 + lift[i] * 0.55; b.c.copy(on ? tone[i >> 3] : off).multiplyScalar(on ? 0.75 + lift[i] * 1.1 : (i & 7) === step ? 1.6 : 0.8); S.set(i, b); });
    S.touch(); S.U.uOpacity.value = vis;
  }, dispose: S.dispose };
}

/** The belt: the same knot the dots follow, as woven cloth. Pressure flattens and crumples it. */
function belt(): Model {
  const root = new THREE.Group(), N = 420, M = 8, pos: number[] = [], uv: number[] = [], ix: number[] = [];
  const P = (t: number) => [(Math.sin(t) + 2 * Math.sin(2 * t)) * 0.46, (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.46, -Math.sin(3 * t) * 0.42];
  for (let i = 0; i <= N; i++) { const t = (i / N) * TAU, p = P(t), q = P(t + 0.01), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy, q[2] - p[2]), c = Math.cos(t * 1.5), s = Math.sin(t * 1.5);
    for (let j = 0; j <= M; j++) { const w = 0.205 * ((j / M) * 2 - 1); pos.push(p[0] - (dy / l) * w * c, p[1] + (dx / l) * w * c, p[2] + w * s); uv.push(i / N, j / M); if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const S = sheet(g, 'float n = sin(p.x * 9. + p.y * 5.) * sin(p.y * 8. - p.x * 3.); p.z = p.z * (1. - .8 * uA) + n * .16 * uA; p.xy *= 1. + .2 * uA; p.x += n * .14 * uA; p.y -= .22 * uA;',
    `${LIGHT} float weave = .9 + .1 * sin(vU.x * 1500.) * sin(vU.y * 60.), st = 1. - .22 * step(.5, sin(vU.y * 44.)); bool bar = vU.x > .91 && vU.x < .963; vec3 c = bar ? vec3(.035, .035, .05) : vec3(.07, .24, .86); gl_FragColor = vec4(c * (.34 + .85 * key) * weave * st, uO);`);
  root.add(S.mesh);
  return { root, update(vis) { S.U.uO.value = vis; S.U.uA.value = live.toy.press; }, dispose: S.dispose };
}

/** A seven-bladed iris that opens and closes, with the light it lets through. */
function iris(): Model {
  const root = new THREE.Group(), rings: THREE.Mesh[] = [], metal = new THREE.MeshBasicMaterial({ color: '#4A1410', transparent: true, opacity: 0 });
  for (const [r, z, w] of [[1.5, 0.05, 0.05], [1.62, -0.16, 0.035], [1.62, -0.42, 0.035], [1.55, -0.7, 0.03]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 10, 120), metal); m.position.z = z; rings.push(m); root.add(m); }
  const glow = sheet(new THREE.CircleGeometry(1.4, 64), '', 'float r = length(vU - .5) * 2., d = length(vU - vec2(.5, .53)); vec3 c = mix(vec3(1., .42, .16), vec3(.35, .03, .05), smoothstep(.1, .8, r)); c = mix(c, vec3(1., .93, .78), 1. - smoothstep(.09, .115, d)); gl_FragColor = vec4(c, uO);'); glow.mesh.position.z = -0.5; glow.mesh.renderOrder = -5; root.add(glow.mesh);
  const S = sheet(new THREE.CircleGeometry(1.46, 96), '', `vec2 q = (vU - .5) * 2.92; float tw = 1.1 * (1. - uA * 1.6), d0 = -9., near = 9., id = -1.;
    for (int i = 0; i < 7; i++) { float a = float(i) * .8975979 + tw, b = a + .8975979; float d = dot(q, vec2(cos(a), sin(a))) - uA, e = dot(q, vec2(cos(b), sin(b))) - uA; d0 = max(d0, d); if (d > 0. && e <= 0.) { id = float(i); near = min(d, -e); } }
    if (d0 < 0.) discard; float f = max(id, 0.) / 7., s = sin(f * 6.28318 + .6 + tw); float line = 1. - smoothstep(.004, .016, near);
    vec3 c = vec3(.16, .035, .03) * (1.1 + .7 * s) + vec3(.5, .12, .07) * (1. - smoothstep(0., .3, d0)) + vec3(1., .5, .3) * line * .55; gl_FragColor = vec4(c, uO);`); S.mesh.position.z = 0.02; root.add(S.mesh);
  let open = 0.3;
  return { root, update(vis, dt, _t, still) { const to = 0.46 - 0.39 * Math.sqrt(live.toy.stop); open += (to - open) * (still ? 1 : 1 - Math.exp(-7 * dt)); S.U.uA.value = open; S.U.uO.value = glow.U.uO.value = metal.opacity = vis; },
    dispose() { S.dispose(); glow.dispose(); rings.forEach((m) => m.geometry.dispose()); metal.dispose(); } };
}

/** Thirty people. A question runs round the table and they answer it one by one. */
function table(): Model {
  const root = new THREE.Group(), ink = C('#2A1760'), hot = C('#E8432E'), N = 30;
  const seats: Box[] = Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * TAU + 0.1, me = i === N; return { x: me ? 0 : Math.cos(a) * 1.75, y: me ? 0.1 : 0, z: me ? 0 : Math.sin(a) * 1.75, w: me ? 0.58 : 0.22, h: me ? 0.58 : 0.22, d: me ? 0.58 : 0.22, t: 0, c: (me ? hot : ink).clone() }; });
  const S = solids(seats, 0, new THREE.SphereGeometry(0.5, 20, 14)); root.add(S.mesh);
  let seen = live.toy.ask, age = 99, from = 0;
  return { root, update(vis, dt, _t, still) {
    if (seen !== live.toy.ask) { seen = live.toy.ask; age = still ? 0.9 : 0; from = (seen * 11) % N; } else if (!still) age += dt;
    for (let i = 0; i < N; i++) { const d = Math.min((i - from + N) % N, (from - i + N) % N) / (N / 2), x = age - 0.25 - d * 1.1, up = still ? (age < 9 && (i * 7) % 3 ? 1 : 0) : x > 0 ? Math.exp(-x * 1.1) * Math.min(1, x * 7) : 0; seats[i].y = up * 0.55; seats[i].c.copy(ink).lerp(hot, up); S.set(i, seats[i]); }
    const me = seats[N], b = 0.58 * (1 + (age < 0.6 && !still ? 0.35 * Math.sin((age / 0.6) * Math.PI) : 0)); me.w = me.h = me.d = b; S.set(N, me); S.touch(); S.U.uOpacity.value = vis;
  }, dispose: S.dispose };
}

/** An open book with a page that turns. */
function book(): Model {
  const root = new THREE.Group(), LINES = 'float ln = step(.32, fract(vU.y * 24.)) * step(.08, vU.x) * step(vU.x, .9) * step(.06, vU.y) * step(vU.y, .94) * step(.28, fract(sin(floor(vU.x * 21.) + floor(vU.y * 24.) * 13.) * 43.7));';
  const leaf = (move: string) => { const g = new THREE.PlaneGeometry(1.55, 2.1, 40, 1); g.translate(0.775, 0, 0); g.rotateX(-Math.PI / 2); return sheet(g, move, `${LIGHT} ${LINES} vec3 c = mix(vec3(.93, .95, .86), vec3(.16, .3, .24), ln * .55) * (.35 + .65 * key); gl_FragColor = vec4(c, uO);`); };
  const lay = (s: number) => `p.y = .24 * sin(abs(p.x / 1.55) * 2.6) - .425; p.x *= ${s.toFixed(1)};`;
  const parts = [leaf(lay(1)), leaf(lay(-1)), leaf('float u = p.x / 1.55, a = uA * 3.14159 + sin(uA * 3.14159) * .55 * (u - .3), r = p.x; p.x = cos(a) * r; p.y = sin(a) * r + .24 * sin(u * 2.6) * abs(cos(a)) - .418;')];
  parts.forEach((p) => root.add(p.mesh)); let seen = live.toy.page, u = 1;
  return { root, update(vis, dt, _t, still) { if (seen !== live.toy.page) { seen = live.toy.page; u = 0; } u = still ? 1 : Math.min(1, u + dt / 1.1); parts.forEach((p) => { p.U.uO.value = vis; }); parts[2].U.uA.value = u * u * (3 - 2 * u); parts[2].mesh.visible = u < 1; }, dispose() { parts.forEach((p) => p.dispose()); } };
}

/** A window and its panels, as sheets of paper with air between them. */
function panels(): Model {
  const root = new THREE.Group(), S = solids(([[0, -1.05, -0.03, 3.4, 2.1, '#F4F6FF', 1.5], [-0.8, -0.75, 0.33, 1.3, 1.35, '#16181F', 1], [0.775, 0.05, 0.33, 1.35, 0.55, '#FF5A45', 1.6], [0.775, -0.75, 0.58, 1.35, 0.65, '#FFD21F', 1.6]] as const).map(([x, y, z, w, h, c, k]) => ({ x, y, z, w, h, d: 0.03, t: 0, c: C(c).multiplyScalar(k) })), 0.6);
  root.add(S.mesh); return { root, update(vis) { S.U.uOpacity.value = vis * 0.92; }, dispose: S.dispose };
}

const MAKE: Partial<Record<FormId, () => Model>> = { waves: music, belt, iris, table, pages: book, frame: panels };

export function createToys(parent: THREE.Object3D) {
  const root = new THREE.Group(); parent.add(root);
  const made = new Map<FormId, { m: Model; vis: number }>();
  return {
    update(w3: number, dt: number, t: number, still: boolean) {
      const id = live.sideForm;
      if (w3 > 0.05 && !made.has(id) && MAKE[id]) { const m = MAKE[id](); root.add(m.root); made.set(id, { m, vis: 0 }); }
      made.forEach((e, k) => { const to = k === id ? w3 : 0; e.vis = still ? to : e.vis + (to - e.vis) * (1 - Math.exp(-(to > e.vis ? 2.4 : 8) * dt)); e.m.root.visible = e.vis > 0.01; if (e.m.root.visible) e.m.update(e.vis, dt, t, still); });
    },
    dispose() { made.forEach((e) => e.m.dispose()); parent.remove(root); },
  };
}
