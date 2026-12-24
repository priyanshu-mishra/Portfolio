/** The solid objects in three of the hero's glimpses: marbles (Risk), chimes (Sound), a lens on a bench (Photography). */
import * as THREE from 'three';
import type { FormId } from './forms';
import { CHIMES, CHIME_TOP, LENS, MARBLE, POOL, marbles } from './form-data';
import type { HeroState } from './living-drive';
import { gloss, shape } from './gloss';

interface Model { root: THREE.Group; update(vis: number, dt: number, t: number, still: boolean, h: HeroState): void; dispose(): void }
const C = (s: string) => new THREE.Color(s), G = 9;

/** 1,741 marbles, dropped in the order the days happened. The ones past the limit turn red and jump. */
function marbleModel(r: number[]): Model {
  const root = new THREE.Group(), N = r.length, { at } = marbles(r), S = gloss(new THREE.SphereGeometry(MARBLE.d / 2, 14, 10), N, 'porcelain'); root.add(S.mesh);
  const tone = ['#24356F', '#3D63C9', '#8FB0EE', '#F0E8D6'].map(C), red = C('#FF2A12'), base = at.map((_, i) => tone[(i * 7 + ((i * i) % 5)) % 4]);
  const M = S.mesh.instanceMatrix.array as Float32Array, K = S.mesh.instanceColor!.array as Float32Array, hot = new Float32Array(N), hop = new Float32Array(N), from = 1.75, SPAN = 3.2;
  at.forEach((p, i) => { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; M[i * 16 + 12] = p[0]; M[i * 16 + 14] = p[2]; });
  const shelf = gloss(new THREE.BoxGeometry(1, 1, 1), 1, 'porcelain'), m = new THREE.Matrix4(); shelf.mesh.setMatrixAt(0, m.makeScale(4.1, 0.05, MARBLE.d * (MARBLE.rows + 3)).setPosition(-0.02, MARBLE.floor - 0.027, 0)); shelf.mesh.setColorAt(0, C('#D9DCE6')); root.add(shelf.mesh);
  const gate = shape(new THREE.PlaneGeometry(MARBLE.d * (MARBLE.rows + 5), 2.05).rotateY(Math.PI / 2).translate(0, MARBLE.floor + 1.02, 0), 'vec2 e = min(vU, 1. - vU) * vec2(.98, 2.05); float rim = 1. - smoothstep(.006, .016, min(e.x, e.y)); c = mix(vec3(1., .10, .05), vec3(.72, .01, .004), rim); a = .16 + .8 * rim + .3 * f * f;'); root.add(gate.mesh);
  let age = 0;
  return { root, update(vis, dt, _t, still, h) {
    if (vis < 0.02) age = 0; age += dt;
    const k = 1 - Math.exp(-10 * dt);
    for (let i = 0; i < N; i++) {
      const y = at[i][1], drop = from - y, T = Math.sqrt((2 * drop) / G), u = still ? 9 : age - (i / N) * SPAN - T;
      const past = r[i] < h.limit ? 1 : 0, was = hot[i]; hot[i] += (past - hot[i]) * (still ? 1 : k);
      if (past && was < 0.02 && u > 0.5 && !still) hop[i] = 1;
      hop[i] = Math.max(0, hop[i] - dt * 2.6);
      const w = u + T, lift = u < 0 ? (w < 0 ? 9 : drop - 0.5 * G * w * w) : u < 0.22 ? 0.055 * Math.sin((u / 0.22) * Math.PI) : 0;
      M[i * 16 + 13] = y + lift + 0.16 * Math.sin(hop[i] * Math.PI);
      const b = base[i], q = hot[i], g = 1 + 0.5 * q; K[i * 3] = (b.r + (red.r - b.r) * q) * g; K[i * 3 + 1] = b.g + (red.g - b.g) * q; K[i * 3 + 2] = b.b + (red.b - b.b) * q;
    }
    gate.mesh.position.x = h.limitX; S.touch(); S.U.uO.value = shelf.U.uO.value = gate.U.uO.value = vis;
  }, dispose() { S.dispose(); shelf.dispose(); gate.dispose(); } };
}

/** Twenty-one brass tubes hanging from a curved rail, over water that takes up what they play. */
function chimeModel(): Model {
  const root = new THREE.Group(), N = CHIMES.length, DROP = 0.13, R = 0.043;
  const tube = gloss(new THREE.CylinderGeometry(R, R, 1, 28, 1, true).translate(0, -0.5, 0), N, 'metal', THREE.DoubleSide), cap = gloss(new THREE.SphereGeometry(R * 1.12, 20, 12).scale(1, 0.55, 1), N, 'metal'), cord = gloss(new THREE.CylinderGeometry(0.004, 0.004, 1, 6).translate(0, -0.5, 0), N, 'porcelain');
  const curve = new THREE.CatmullRomCurve3(CHIMES.map((c) => new THREE.Vector3(c.x, CHIME_TOP + DROP, c.z))), rail = gloss(new THREE.TubeGeometry(curve, 90, 0.034, 14), 1, 'porcelain'); rail.mesh.setMatrixAt(0, new THREE.Matrix4()); rail.mesh.setColorAt(0, C('#5A2A17')); root.add(rail.mesh);
  const low = C('#F0A040'), high = C('#FFE08A'), lit = C('#FFE48A'), col = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), top = new THREE.Vector3();
  for (const g of [tube, cap, cord]) root.add(g.mesh);
  const pool = shape(new THREE.CircleGeometry(2.3, 96).rotateX(-Math.PI / 2).scale(1, 1, 0.62).translate(0, POOL - 0.05, -0.05), 'float d = length(vU - .5) * 2.; c = mix(vec3(.004, .15, .19), vec3(.18, .62, .62), smoothstep(.1, 1., d)); a = .34 * (1. - smoothstep(.55, 1., d));'); root.add(pool.mesh);
  return { root, update(vis, _dt, t, still, h) {
    CHIMES.forEach((c, i) => {
      const k = h.chimes, shake = still ? 0 : 0.012 * k.loud[i] * Math.sin(t * 70 + i);
      e.set(k.az[i] + shake, 0, k.ax[i]); q.setFromEuler(e); top.set(c.x, CHIME_TOP + DROP, c.z);
      cord.mesh.setMatrixAt(i, m.compose(top, q, s.set(1, DROP, 1))); cord.mesh.setColorAt(i, low);
      p.set(0, -DROP, 0).applyQuaternion(q).add(top); col.copy(low).lerp(high, i / (N - 1)).lerp(lit, 0.75 * k.loud[i]).multiplyScalar(1.15 + 1.1 * k.loud[i]);
      tube.mesh.setMatrixAt(i, m.compose(p, q, s.set(1, c.len, 1))); tube.mesh.setColorAt(i, col); cap.mesh.setMatrixAt(i, m.compose(p, q, s.set(1, 1, 1))); cap.mesh.setColorAt(i, col);
    });
    for (const g of [tube, cap, cord]) { g.touch(); g.U.uO.value = vis; } rail.U.uO.value = pool.U.uO.value = vis;
  }, dispose() { [tube, cap, cord, rail, pool].forEach((g) => g.dispose()); } };
}

/** An optical bench: three pieces of glass, an iris, a sensor, and three beams of coloured light through the lot. */
function lensModel(): Model {
  const root = new THREE.Group(), bin: { dispose(): void }[] = [], fade: { value: number }[] = [], add = (o: { mesh: THREE.Object3D; U: { uO: { value: number } }; dispose(): void }) => { root.add(o.mesh); bin.push(o); fade.push(o.U.uO); return o; };
  const put = (geo: THREE.BufferGeometry, colour: string, kind: 'metal' | 'porcelain', side?: THREE.Side) => { const g = gloss(geo, 1, kind, side); g.mesh.setMatrixAt(0, new THREE.Matrix4()); g.mesh.setColorAt(0, C(colour)); return add(g); };
  const BASE = -0.98, glass = [{ x: -0.62, r: 0.62, a: 0.17, b: 0.1, c: 'vec3(.45, .30, .95)' }, { x: -0.24, r: 0.5, a: -0.05, b: 0.14, c: 'vec3(.10, .70, .55)' }, { x: 0.5, r: 0.54, a: 0.13, b: 0.15, c: 'vec3(.95, .42, .25)' }];
  put(new THREE.BoxGeometry(4.0, 0.07, 0.22).translate(-0.02, BASE, 0), '#2A2E3A', 'metal'); put(new THREE.BoxGeometry(4.0, 0.012, 0.05).translate(-0.02, BASE + 0.04, 0), '#F08410', 'porcelain');
  const stand = (x: number, r: number) => { put(new THREE.CylinderGeometry(0.026, 0.026, -r - BASE, 16).translate(x, (BASE - r) / 2, 0), '#C9CEDA', 'metal'); put(new THREE.BoxGeometry(0.2, 0.11, 0.3).translate(x, BASE + 0.07, 0), '#3B4152', 'metal'); };
  for (const l of glass) {
    // each face is a shallow dome: the bulge a and b are what bends the light
    const face = (h: number, s: number) => Array.from({ length: 17 }, (_, i) => new THREE.Vector2(Math.max(1e-4, (l.r * i) / 16), s * (0.035 + h * (1 - (i / 16) ** 2))));
    const g = new THREE.LatheGeometry([...face(l.a, 1), ...face(l.b, -1).reverse()], 72).rotateZ(Math.PI / 2).translate(l.x, 0, 0); g.computeVertexNormals();
    const G1 = add(shape(g, `float s = pow(max(0., dot(R, unit(vec3(.3, .8, .55)))), 26.), s2 = pow(max(0., dot(R, unit(vec3(-.6, .5, .6)))), 40.); c = mix(vec3(.80, .90, 1.), ${l.c}, .25 + .6 * f) + s + s2 * ${l.c}; a = .10 + .62 * f * f + .8 * s + .6 * s2;`)); G1.mesh.renderOrder = -2;
    put(new THREE.TorusGeometry(l.r + 0.03, 0.036, 18, 96).rotateY(Math.PI / 2).translate(l.x, 0, 0), '#AEB6C6', 'metal'); stand(l.x, l.r + 0.05);
  }
  put(new THREE.TorusGeometry(0.6, 0.05, 18, 96).rotateY(Math.PI / 2), '#2A2E3A', 'metal'); stand(0, 0.62);
  const iris = add(shape(new THREE.CircleGeometry(0.59, 96).rotateY(Math.PI / 2), `vec2 q = (vU - .5) * 1.18; float tw = 1.1 - uA * 2.4, d0 = -9., near = 9., id = 0.;
    for (int i = 0; i < 9; i++) { float g = float(i) * .6981317 + tw, b = g + .6981317, d = dot(q, vec2(cos(g), sin(g))) - uA, k = dot(q, vec2(cos(b), sin(b))) - uA; d0 = max(d0, d); if (d > 0. && k <= 0.) { id = float(i); near = min(d, -k); } }
    if (d0 < 0.) discard; c = vec3(.018, .022, .04) * (1.2 + .8 * sin(id * .7 + tw * 2.)) + vec3(.27, .35, .57) * (1. - smoothstep(.002, .009, near)) * .7; a = .93;`)) as ReturnType<typeof shape>;
  iris.mesh.renderOrder = -3;
  put(new THREE.BoxGeometry(0.05, 1.12, 1.6).translate(LENS.sensor + 0.04, 0, 0), '#0E1430', 'porcelain'); put(new THREE.BoxGeometry(0.04, 1.2, 1.68).translate(LENS.sensor + 0.075, 0, 0), '#AEB6C6', 'metal'); stand(LENS.sensor + 0.06, 0.6);
  // the beams: from a point in the city to the opening, to where the glass brings them together, and on to the sensor
  const SRC = [[0.2, 0.0, '#E8361E'], [-0.02, 0.36, '#F2A20C'], [-0.12, -0.34, '#2A5BFF']] as const, pos = new Float32Array(SRC.length * 4 * 9), rgb = new Float32Array(SRC.length * 4 * 9), geo = new THREE.BufferGeometry();
  SRC.forEach(([, , c], i) => { const k = C(c); for (let v = 0; v < 12; v++) rgb.set([k.r, k.g, k.b], (i * 12 + v) * 3); });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), beams = new THREE.Mesh(geo, mat); beams.frustumCulled = false; beams.renderOrder = -1; root.add(beams);
  return { root, update(vis, _dt, _t, _still, h) {
    const xf = LENS.sensor + (h.focal - 0.5) * 1.5, X = LENS.sensor, A = h.aper; let o = 0; const tri = (...v: number[][]) => { for (const p of v) { pos.set(p, o); o += 3; } };
    for (const [y, z] of SRC) {
      const S = [LENS.city, y, z], up = [0, A, 0], dn = [0, -A, 0], I = [xf, -y * LENS.up, -z * LENS.up], on = (a: number[]) => [X, a[1] + ((I[1] - a[1]) * X) / xf, a[2] + ((I[2] - a[2]) * X) / xf], pu = on(up), pd = on(dn);
      tri(S, up, dn); if (xf < X) { tri(up, dn, I); tri(I, pu, pd); tri(I, I, I); } else { tri(up, dn, pd); tri(up, pd, pu); tri(I, I, I); }
    }
    geo.attributes.position.needsUpdate = true; iris.U.uA.value = A; fade.forEach((f) => { f.value = vis; }); mat.opacity = vis * 0.42;
  }, dispose() { bin.forEach((b) => b.dispose()); geo.dispose(); mat.dispose(); } };
}

export function createHeroModels(parent: THREE.Object3D, days: () => number[] | null) {
  const root = new THREE.Group(); parent.add(root);
  const make: Partial<Record<FormId, () => Model | null>> = { marbles: () => { const r = days(); return r && marbleModel(r); }, chimes: chimeModel, lens: lensModel };
  const made = new Map<FormId, { m: Model; vis: number }>();
  return {
    update(w0: number, id: FormId, dt: number, t: number, still: boolean, h: HeroState) {
      if (w0 > 0.05 && !made.has(id)) { const m = make[id]?.(); if (m) { root.add(m.root); made.set(id, { m, vis: 0 }); } }
      made.forEach((e, k) => { const to = k === id ? w0 : 0; e.vis = still ? to : e.vis + (to - e.vis) * (1 - Math.exp(-(to > e.vis ? 3 : 9) * dt)); e.m.root.visible = e.vis > 0.01; if (e.m.root.visible) e.m.update(e.vis, dt, t, still, h); else e.vis = 0; });
    },
    dispose() { made.forEach((e) => e.m.dispose()); parent.remove(root); },
  };
}
