/** Two more solid scenes for Work: a ship whose sensors light up (Naval telemetry), and one story split into five pages (Veritas). */
import * as THREE from 'three';
import { HAPPENED, TELLINGS } from '@/content/tellings';
import { live } from './bridge';
import { READINGS } from './form-data';
import { gloss, shape } from './gloss';
import { solids, type Box, type Model } from './work-models';

const C = (s: string) => new THREE.Color(s), SEA = -0.72;

/** The ship is nobody's in particular. Each of its 28 masts is one made-up reading; the row of dots passing amidships is the one being read. */
export function shipModel(): Model {
  const root = new THREE.Group(), ship = new THREE.Group(), L = 3.0, N = 30; root.add(ship); ship.rotation.order = 'YXZ';
  const deck = (u: number) => 0.2 + 0.13 * Math.pow(u, 2.6), beam = (u: number) => 0.27 * (1 - Math.pow(u, 3.2)) * (0.84 + 0.16 * Math.min(1, u * 5));
  const ring = (u: number) => { const x = L * (u - 0.5), b = beam(u), rake = 0.34 * Math.pow(u, 5), y = deck(u); return [[x, y, b], [x - rake * 0.6, 0.05, b * 0.8], [x - rake, -0.12, 0.01], [x - rake * 0.6, 0.05, -b * 0.8], [x, y, -b]]; };
  const P: number[] = [], T: number[] = [], quad = (a: number[], b: number[], c: number[], d: number[], v: number) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) T.push(0, v); };
  for (let i = 0; i < N; i++) { const a = ring(i / N), b = ring((i + 1) / N); for (let j = 0; j < 4; j++) quad(a[j], b[j], b[j + 1], a[j + 1], 0); quad(a[4], b[4], b[0], a[0], 1); }
  const s = ring(0); P.push(...s[0], ...s[1], ...s[4], ...s[1], ...s[3], ...s[4], ...s[1], ...s[2], ...s[3]); for (let i = 0; i < 9; i++) T.push(0, 0);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).fill(0.577), 3));
  const hull = shape(geo, 'float d = .5 + .5 * dot(N, vec3(.36, .80, .48)); c = mix(vec3(.050, .085, .135), vec3(.030, .042, .060), vU.y) * (.12 + 1.5 * d * d) + vec3(.02, .16, .26) * f * f * .6;', true); (hull.mesh.material as THREE.Material).depthWrite = true; hull.mesh.renderOrder = -4; ship.add(hull.mesh);
  const grey = '#8FA6BC', dark = '#5B6F86', box = (x: number, y: number, w: number, h: number, d: number, c = grey): Box => ({ x, y, z: 0, w, h, d, t: 0, c: C(c) });
  const house = solids([box(-0.1, 0.2, 1.05, 0.15, 0.36), box(0.12, 0.35, 0.52, 0.13, 0.3), box(0.2, 0.48, 0.26, 0.09, 0.26, '#DCE8F2'), box(-0.42, 0.35, 0.2, 0.2, 0.18, dark), box(0.1, 0.48, 0.045, 0.62, 0.045, dark), box(0.1, 0.86, 0.02, 0.02, 0.34, dark), box(-0.95, 0.2, 0.46, 0.09, 0.3, dark)], 0.35); ship.add(house.mesh);
  const radar = solids([box(0, 0, 0.03, 0.09, 0.36, '#DCE8F2')], 0.8); radar.mesh.position.set(0.1, 1.1, 0); ship.add(radar.mesh);
  // the readings: a mast each, as tall as the number, seven to a row, along both rails and the deckhouse
  const at = READINGS.map((_, i) => { const row = i >> 2, side = i % 4, u = 0.1 + row * 0.118; return { x: L * (u - 0.5) + (side > 1 ? 0.09 : 0), y: deck(u), z: (side % 2 ? 1 : -1) * beam(u) * (side > 1 ? 0.62 : 0.92) }; });
  const mast = gloss(new THREE.CylinderGeometry(0.007, 0.01, 1, 8).translate(0, 0.5, 0), 28, 'metal'), lamp = gloss(new THREE.SphereGeometry(0.03, 16, 12), 28, 'porcelain'), calm = C('#6FD8F2'), hot = C('#FF4A2C'), col = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), z = new THREE.Vector3(), glow = new Float32Array(28); ship.add(mast.mesh, lamp.mesh);
  const sweep = shape(new THREE.CircleGeometry(2.3, 96).rotateX(-Math.PI / 2), 'vec2 q = vU - .5; float d = length(q) * 2., k = fract((atan(q.y, q.x) - uA) / 6.2831853), ring = 1. - smoothstep(.0, .012, abs(fract(d * 3.) - .5) / 3.); c = vec3(.05, .55, .75); a = (1. - smoothstep(.9, 1., d)) * (.34 * pow(k, 7.) + .10 * ring + .05);'); sweep.mesh.position.y = SEA + 0.02; root.add(sweep.mesh);
  return { root, update(vis, dt, t, still) {
    const now = ((28 - Math.floor(t * 1.5)) % 28 + 28) % 28, alarm = live.workCtrl.navalThreshold;
    READINGS.forEach((v, i) => {
      const over = v >= alarm, o = at[i], h = 0.08 + v * 0.42; if (i === now) glow[i] = 1; else glow[i] *= Math.exp(-dt * 0.35);
      const k = still ? 1 : 0.4 + 0.6 * glow[i], big = over ? 1 + 0.75 * k + (still ? 0 : 0.25 * Math.sin(t * 7 + i)) : 0.72;
      mast.mesh.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q, z.set(1, h, 1))); mast.mesh.setColorAt(i, col.set('#C6D6E4'));
      lamp.mesh.setMatrixAt(i, m.compose(p.set(o.x, o.y + h, o.z), q, z.setScalar(big))); lamp.mesh.setColorAt(i, col.copy(over ? hot : calm).multiplyScalar(over ? 1.1 + 1.6 * k : 0.55 + 0.5 * glow[i]));
    });
    mast.touch(); lamp.touch();
    const w = still ? 0 : t; ship.position.set(0, SEA + 0.05 + 0.05 * Math.sin(w * 0.55), 0); ship.rotation.set(0.05 * Math.sin(w * 0.7), 0, 0.028 * Math.sin(w * 0.5 + 1)); radar.mesh.rotation.y = -w * 0.9; sweep.U.uA.value = w * 0.9;
    for (const g of [hull, mast, lamp, sweep]) g.U.uO.value = vis; house.U.uOpacity.value = radar.U.uOpacity.value = vis;
  }, dispose() { [hull, house, radar, mast, lamp, sweep].forEach((g) => g.dispose()); } };
}

/** Draws a page on a canvas: a label, a headline and a paragraph, with the words that carry an opinion marked. */
function print(x: CanvasRenderingContext2D, at: number, W: number, H: number, label: string, head: string, body: string) {
  x.fillStyle = '#F6F2E8'; x.fillRect(at, 0, W, H); x.textBaseline = 'alphabetic'; const pad = W * 0.09; let y = H * 0.1;
  x.fillStyle = '#14110E'; x.font = `500 ${W * 0.075}px system-ui, sans-serif`; x.fillText(label, at + pad, y); y += H * 0.03; x.fillRect(at + pad, y, W - pad * 2, 4);
  const flow = (text: string, size: number, lead: number, font: string, mark: string) => {
    x.font = font; let left = 0; y += size * lead; const gap = x.measureText(' ').width;
    text.split('*').forEach((part, i) => part.trim().split(' ').filter(Boolean).forEach((w) => {
      const wide = x.measureText(w).width; if (left && left + wide > W - pad * 2) { left = 0; y += size * lead; }
      if (i % 2) { x.fillStyle = mark; x.fillRect(at + pad + left - gap * 0.4, y - size * 0.82, wide + gap * 0.8, size * 1.08); } x.fillStyle = '#14110E'; x.fillText(w, at + pad + left, y); left += wide + gap;
    }));
  };
  flow(head, W * 0.125, 1.12, `600 ${W * 0.125}px Georgia, serif`, '#FFC24D'); y += H * 0.03; flow(body, W * 0.066, 1.42, `400 ${W * 0.066}px Georgia, serif`, '#FFE0A0');
}

export function pagesModel(): Model {
  const root = new THREE.Group(), W = 420, H = 590, n = TELLINGS.length + 1, cv = document.createElement('canvas'); cv.width = W * n; cv.height = H; const x = cv.getContext('2d')!;
  TELLINGS.forEach((k, i) => print(x, i * W, W, H, k.side, k.head, k.body)); print(x, 5 * W, W, H, 'What happened', HAPPENED, '');
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; const w = 0.48, h = (w * H) / W;
  const sheets = Array.from({ length: n }, (_, i) => {
    // a sheet of paper, not a card: it bows a little
    const g = new THREE.PlaneGeometry(1, 1, 12, 1), A = g.attributes.position, uv = g.attributes.uv; for (let j = 0; j < A.count; j++) { A.setZ(j, 0.1 * Math.cos(A.getX(j) * 2.6) - 0.06); uv.setX(j, (i + uv.getX(j)) / n); }
    const U = { uM: { value: tex }, uO: { value: 0 }, uDim: { value: 1 } }, mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; varying float vZ; void main(){ vU = uv; vZ = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uM; uniform float uO, uDim; varying vec2 vU; varying float vZ; void main(){ vec3 c = gl_FrontFacing ? texture2D(uM, vU).rgb : vec3(.8, .78, .73); gl_FragColor = vec4(c * (.92 - .22 * vZ) * uDim, uO); }' });
    const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = -4; root.add(mesh); return { mesh, U, up: 0, dispose() { g.dispose(); mat.dispose(); } };
  });
  const tri = new THREE.Shape([new THREE.Vector2(-0.35, -0.32), new THREE.Vector2(0.35, -0.32), new THREE.Vector2(0, 0.33)]), pg = new THREE.ExtrudeGeometry(tri, { depth: 0.7, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).translate(-0.37, 0, -0.35);
  const prism = shape(pg, 'float s = pow(max(0., dot(R, unit(vec3(.3, .8, .55)))), 18.); vec3 hue = .5 + .5 * cos(6.2831 * (vW.y * 1.1 + vW.x * .7 + f + vec3(0., .33, .67))); c = room(R) * vec3(.05, .07, .12) + hue * hue * (.04 + .5 * f * f) + s * .8; a = .30 + .5 * f + .6 * s;', true); prism.mesh.renderOrder = -3; root.add(prism.mesh);
  return { root, update(vis, dt, t, still, hs) {
    sheets.forEach((s, i) => {
      const story = i === 5, on = hs.pick === i, k = still ? 1 : 1 - Math.exp(-9 * dt); s.up += ((on ? 1 : 0) - s.up) * k;
      const sway = still ? 0 : 0.03 * Math.sin(t * 0.7 + i * 1.3);
      if (story) { s.mesh.position.set(-1.4, 0.02 + sway * 0.4, 0); s.mesh.rotation.set(0, 0.35 + sway, 0.02); s.mesh.scale.set(w * 1.2, h * 1.2, w); }
      else { const lean = (i - 2) * -0.16 * (1 - s.up); s.mesh.position.set(0.38 + i * 0.47 + (1.15 - (0.38 + i * 0.47)) * 0.85 * s.up, sway * 0.5, 0.06 * (i % 2) + s.up * 0.75); s.mesh.rotation.set(0, sway - (i - 2) * 0.07, lean); s.mesh.scale.set(w * (1 + 0.62 * s.up), h * (1 + 0.62 * s.up), w); }
      const dim = !story && hs.pick >= 0 && !on ? 0.42 : 1; s.U.uDim.value += (dim - s.U.uDim.value) * k; s.U.uO.value = vis;
    });
    prism.mesh.rotation.y = still ? 0 : 0.12 * Math.sin(t * 0.4); prism.U.uO.value = vis;
  }, dispose() { tex.dispose(); prism.dispose(); sheets.forEach((s) => s.dispose()); } };
}
