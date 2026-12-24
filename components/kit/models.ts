/** The things on the desk, built from the makers' published sizes and their product photographs. Millimetres in, metres out; each stands on y = 0 and faces +z. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const mm = (v: number) => v / 1000;
export const mat = (color: string, roughness: number, metalness = 0, extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra });
export const add = <G extends THREE.BufferGeometry>(g: THREE.Object3D, geo: G, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(mm(x), mm(y), mm(z)); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
export const box = (w: number, h: number, d: number, r = 1) => new RoundedBoxGeometry(mm(w), mm(h), mm(d), 3, mm(r));
const tube = (r: number, h: number, r2 = r, n = 64) => new THREE.CylinderGeometry(mm(r2), mm(r), mm(h), n);
const ring = (r: number, t: number) => new THREE.TorusGeometry(mm(r), mm(t), 12, 72);
const Q = Math.PI / 2;

function outline(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Q, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Q, false); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Q, Q * 2, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Q * 2, Q * 3, false); return s;
}
/** A rounded rectangle with eased edges, facing +z, centred. */
function plate(w: number, h: number, d: number, r: number, ease = 1) {
  const g = new THREE.ExtrudeGeometry(outline(w - ease * 2, h - ease * 2, Math.max(0.1, r - ease)), { depth: Math.max(0.01, d - ease * 2), bevelSize: ease, bevelThickness: ease, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -(d - ease * 2) / 2); g.scale(0.001, 0.001, 0.001); return g;
}
/** Any outline in the x–z plane, pushed up from y0 to y1. */
function push(s: THREE.Shape, y0: number, y1: number, ease = 1.5) {
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - ease * 2, bevelSize: ease, bevelThickness: ease, bevelOffset: -ease, bevelSegments: 5, curveSegments: 24 });
  g.rotateX(Q); g.translate(0, y1 - ease, 0); g.scale(0.001, 0.001, 0.001); return g;
}
/** Lettering or marks drawn on a clear plane. Sizes in mm; `k` is pixels per mm. */
function decal(w: number, h: number, k: number, draw: (x: CanvasRenderingContext2D) => void, extra: THREE.MeshPhysicalMaterialParameters = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d')!; x.scale(k, k); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return { geo: new THREE.PlaneGeometry(mm(w), mm(h)), mat: mat('#FFFFFF', 0.5, 0, { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, ...extra }) };
}
const letter = (g: THREE.Object3D, d: ReturnType<typeof decal>, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = add(g, d.geo, d.mat, x, y, z, rx, ry, rz); m.castShadow = false; return m; };
/** The ribbed edge of a dial or a grip. */
function knurl(g: THREE.Object3D, r: number, h: number, n: number, m: THREE.Material, w = 1.1) {
  const o = new THREE.Object3D(), i = new THREE.InstancedMesh(box(w, h, w, 0.3), m, n);
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; o.position.set(Math.sin(a) * mm(r), 0, Math.cos(a) * mm(r)); o.rotation.y = a; o.updateMatrix(); i.setMatrixAt(k, o.matrix); } i.castShadow = i.receiveShadow = true; g.add(i); return i;
}
const steel = mat('#D5D7DA', 0.26, 1), black = mat('#141517', 0.52), satin = mat('#1B1C1F', 0.4, 0.3), rubber = mat('#0D0E10', 0.92), glass = mat('#05070B', 0.04, 0, { clearcoat: 1, clearcoatRoughness: 0.02 }), white = mat('#ECECEA', 0.5);
const coated = mat('#0B0A1C', 0.03, 0.3, { iridescence: 1, iridescenceIOR: 1.7, clearcoat: 1 });

/** One phone camera, looking along +z. */
function phoneLens(g: THREE.Object3D, x: number, y: number, z: number, r: number, h: number, rim: THREE.Material) {
  add(g, tube(r, h), rim, x, y, z + h / 2, Q); add(g, ring(r - 0.5, 0.5), rim, x, y, z + h); add(g, tube(r - 0.9, 0.5), glass, x, y, z + h, Q);
  add(g, ring(r * 0.62, 0.35), satin, x, y, z + h + 0.18); add(g, tube(r * 0.42, 0.3), black, x, y, z + h + 0.2, Q);
  const d = new THREE.SphereGeometry(mm(r * 0.5), 32, 12, 0, Math.PI * 2, 0, 0.7); d.rotateX(Q); add(g, d, coated, x, y, z + h - r * 0.12);
}
/** iPhone 17 Pro, 71.9 by 150.0 by 8.75 mm, seen from the back; upright, centred. */
export function iphone() {
  const g = new THREE.Group(), body = mat('#D3D5D8', 0.34, 0.92), back = mat('#E4E4E2', 0.42, 0.05, { clearcoat: 0.25, clearcoatRoughness: 0.4 });
  add(g, plate(71.9, 150, 8.75, 13.5, 1.5), body);
  add(g, plate(66.4, 41, 4.6, 11, 1.7), body, 0, 51.3, 4.7);
  add(g, plate(60, 84, 0.5, 9, 0.2), back, 0, -20, 4.35);
  for (const [x, y] of [[-19.5, 60.8], [-19.5, 41.4], [-2.6, 51.1]]) phoneLens(g, x, y, 6.9, 8.1, 1.7, steel);
  add(g, tube(3.6, 0.5), mat('#F6EFD9', 0.3, 0, { clearcoat: 1 }), 23.5, 61, 7, Q); add(g, tube(3.6, 0.5), glass, 23.5, 41.5, 7, Q); add(g, tube(0.7, 0.5), black, 23.5, 51, 7, Q);
  letter(g, decal(22, 26, 24, (x) => { x.fillStyle = '#B9BABC'; x.beginPath(); x.moveTo(11, 8.1); x.bezierCurveTo(9.6, 7.7, 8.4, 7, 6.9, 7.1); x.bezierCurveTo(3.9, 7.3, 2.2, 9.9, 2.3, 13.1); x.bezierCurveTo(2.4, 17.2, 5.2, 22, 7.7, 22); x.bezierCurveTo(8.9, 22, 9.6, 21.2, 11.1, 21.2); x.bezierCurveTo(12.6, 21.2, 13.2, 22, 14.5, 22); x.bezierCurveTo(16.6, 22, 18.5, 18.9, 19.2, 17); x.bezierCurveTo(15.6, 15.4, 15.6, 10.8, 18.7, 9.1); x.bezierCurveTo(16.7, 6.4, 13.6, 7, 11, 8.1); x.moveTo(11, 6.8); x.bezierCurveTo(10.8, 4.2, 12.9, 2.2, 15, 1.9); x.bezierCurveTo(15.3, 4.6, 13.2, 6.8, 11, 6.8); x.fill(); }, { metalness: 0.9, roughness: 0.2 }), 0, -20, 4.62);
  for (const [y, h] of [[34, 9], [17, 17], [-2, 17]]) add(g, box(1, h, 2.8, 0.4), body, 35.9, y, 0); add(g, box(1, 26, 2.8, 0.4), body, -35.9, 22, 0);
  return g;
}
/** Galaxy S23 Ultra, 78.1 by 163.4 by 8.9 mm, seen from the back; upright, centred. */
export function galaxy() {
  const g = new THREE.Group(), frame = mat('#202225', 0.3, 0.9); add(g, plate(78.1, 163.4, 8.9, 3.6, 1.7), frame);
  add(g, plate(74.6, 161.4, 8.2, 2.6, 2.2), mat('#1C1E21', 0.38, 0.15, { clearcoat: 0.35, clearcoatRoughness: 0.35 }), 0, 0, 0.45);
  for (const y of [67, 45.5, 24]) phoneLens(g, -25.5, y, 4.4, 8.3, 1.9, satin); for (const y of [67, 45.5]) phoneLens(g, -7, y, 4.4, 5, 1.3, satin);
  add(g, tube(2.7, 0.5), white, -7, 57, 4.55, Q); add(g, tube(1.6, 0.5), glass, -7, 33, 4.55, Q);
  letter(g, decal(30, 8, 30, (x) => { x.fillStyle = '#6C7076'; x.font = '700 4.2px Helvetica, Arial, sans-serif'; x.letterSpacing = '.6px'; x.fillText('SAMSUNG', 15, 4); }), 0, -52, 4.6);
  add(g, box(1, 22, 2.8, 0.4), frame, -39, 32, 0); add(g, box(1, 11, 2.8, 0.4), frame, -39, 6, 0);
  return g;
}
/** The pen that lives in it: 5.8 by 4.35 by 105 mm. */
export function pen() {
  const g = new THREE.Group(); add(g, plate(5.8, 94, 4.4, 2.2, 1.6), satin, 0, 3, 0, 0, 0, 0); add(g, tube(0.6, 10, 2.1, 24), satin, 0, -49, 0); g.children[1].rotation.x = 0; add(g, tube(0.45, 2, 0.6, 16), rubber, 0, -55, 0);
  add(g, box(3, 14, 0.7, 0.3), black, 0, -18, 2.3); add(g, box(4.6, 3.4, 3.6, 1), steel, 0, 51.5, 0); return g;
}

/** MX Master 3S, 84.3 by 124.9 by 51 mm: cross-sections lofted from front to back, read off the top and side views. The front points away from you. */
export function mouse() {
  const g = new THREE.Group(), shell = mat('#33363A', 0.6, 0.05), soft = mat('#2A2C30', 0.82), N = 72, M = 72;
  // at each step back: right edge, left edge of the hump, how far the thumb rest reaches, height, and where the top is
  const at: [number, number, number, number, number, number][] = [[0, 31, 25, 25, 15, 6], [0.05, 33.5, 28, 28.5, 22, 5], [0.16, 35.5, 28.5, 30, 31, 3], [0.32, 37, 26.5, 36, 41.5, 0], [0.48, 38.5, 25.5, 45, 49, -3], [0.6, 39, 26, 46, 51, -4], [0.72, 38.5, 28, 43.5, 48.5, -4], [0.84, 35.5, 28, 36, 40, -3], [0.93, 29.5, 24.5, 27.5, 28, -1], [0.98, 21, 18, 19, 15, 0], [1, 13, 12, 12, 7, 0]];
  const spline = (k: number) => new THREE.CatmullRomCurve3(at.map((r) => new THREE.Vector3(r[0] * 100, r[k], 0)), false, 'centripetal'), curves = [1, 2, 3, 4, 5].map(spline);
  const point = (v: number, u: number) => { const [R, L, W, H, C] = curves.map((c) => c.getPoint(v).y), z = curves[0].getPoint(v).x * 1.249 - 62;
    const s = new THREE.CatmullRomCurve3([[R - 3, 0], [R, H * 0.2], [R - 0.5, H * 0.5], [R - 6, H * 0.8], [(R + C) / 2 + 2, H * 0.965], [C, H], [(C - L) / 2 - 3, H * 0.955], [-L + 1.5, H * 0.8], [-L + 1, H * 0.56], [-(L * 0.55 + W * 0.45), H * 0.27], [-W + 1, Math.min(9, H * 0.22)], [-W, 3], [-W + 2, 0]].map(([x, y]) => new THREE.Vector3(x, y, z)), false, 'centripetal'); return s.getPoint(u); };
  const pos: number[] = [], ix: number[] = [], uv: number[] = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const p = point(i / N, j / M); pos.push(mm(p.x), mm(p.y), mm(p.z)); uv.push((j / M) * 8, (i / N) * 8); if (i < N && j < M) { const a = i * (M + 1) + j; ix.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); } }
  const cap = (i: number, flip: boolean) => { const c = pos.length / 3, p0 = i * (M + 1); let y = 0; for (let j = 0; j <= M; j++) y += pos[(p0 + j) * 3 + 1] / (M + 1); pos.push(0, y * 0.8, pos[p0 * 3 + 2]); uv.push(0, 0); for (let j = 0; j < M; j++) ix.push(...(flip ? [c, p0 + j + 1, p0 + j] : [c, p0 + j, p0 + j + 1])); }; cap(0, false); cap(N, true);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals(); shell.side = THREE.DoubleSide; add(g, geo, shell);
  // lines on the shell: the gap between the buttons, and where they end
  const top = (x: number, v: number) => { let best = point(v, 0.4), d = 1e9; for (let u = 0.12; u < 0.75; u += 0.006) { const p = point(v, u); if (Math.abs(p.x - x) < d) { d = Math.abs(p.x - x); best = p; } } return best; };
  const line = (pts: THREE.Vector3[], r: number, m: THREE.Material) => { const c = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.multiplyScalar(0.001))), 48, mm(r), 8); add(g, c, m); };
  line([0.012, 0.08, 0.16, 0.26, 0.36, 0.46].map((v) => top(3 - v * 6, v)), 0.45, rubber); line([-25, -16, -6, 4, 14, 25, 34].map((x) => top(x, 0.47 + ((x - 3) / 32) ** 2 * 0.05)), 0.32, rubber);
  // the steel wheel in its slot, and the button behind it
  const w0 = top(2.5, 0.17), wheel = new THREE.Group(); add(g, plate(12.5, 31, 3, 6, 0.8), rubber, 2.3, w0.y - 0.6, w0.z + 1, -Q - 0.36); add(wheel, tube(11.5, 7.4), steel); knurl(wheel, 11.6, 7, 64, steel, 0.55); wheel.rotation.z = Q; wheel.position.set(mm(2.4), mm(w0.y - 6.6), mm(w0.z + 1)); g.add(wheel);
  const b0 = top(1.5, 0.345); add(g, plate(7.4, 13, 2.4, 2.4, 0.8), satin, 1.2, b0.y + 0.1, b0.z, -Q - 0.3);
  // thumb side: a second steel wheel, two buttons and the ribbed rest
  const side = new THREE.Group(); add(side, plate(27, 13.5, 2, 6.7, 0.7), rubber); const tw = new THREE.Group(); add(tw, tube(9.5, 5.6), steel); knurl(tw, 9.6, 5.4, 54, steel, 0.55); tw.position.set(mm(2), 0, mm(-5.4)); side.add(tw);
  const p1 = point(0.36, 0.665); side.position.set(mm(p1.x - 0.4), mm(p1.y + 1), mm(p1.z)); side.rotation.set(0, -Q, 0); side.rotation.order = 'YXZ'; side.rotation.x = -0.2; g.add(side);
  for (const [v, l] of [[0.56, 13], [0.69, 12]]) { const p = point(v, 0.655), b = add(g, box(l, 6.4, 3, 1.4), satin, p.x + 0.4, p.y, p.z, 0, -Q); b.rotation.order = 'YXZ'; b.rotation.y = -Q + (v > 0.6 ? 0.16 : -0.06); }
  for (let i = 0; i < 9; i++) line([0.76, 0.8, 0.84, 0.88].map((u) => { const p = point(0.42 + i * 0.037, u); p.y += 0.1; return p; }), 0.55, soft);
  const l0 = top(-15, 0.4), lg = letter(g, decal(16, 8, 40, (x) => { x.fillStyle = '#9A9DA2'; x.font = '600 5.4px system-ui, sans-serif'; x.fillText('logi', 8, 3.8); }), l0.x + 1, l0.y + 1.4, l0.z, -Q - 0.3); lg.rotation.order = 'YXZ'; lg.rotateY(-0.14);
  return g;
}

/** Lumix S5II, 134.3 by 102.3 by 90.1 mm, with a plain 74 by 82 mm lens on it. `skin` is the pebbled covering. */
export function camera(skin: THREE.Material) {
  const g = new THREE.Group(), S = new THREE.Shape(), body = mat('#17181A', 0.56, 0.15);
  // the body from above: the grip bulges forward on the viewer's left
  S.moveTo(-60, -22); S.lineTo(58, -22); S.quadraticCurveTo(66, -22, 66.5, -12); S.lineTo(66, 8); S.quadraticCurveTo(64, 17, 54, 18); S.lineTo(-24, 18); S.bezierCurveTo(-31, 18, -31, 26, -33, 34); S.bezierCurveTo(-36, 43, -60, 44, -65, 32); S.bezierCurveTo(-68, 18, -67, 2, -66.5, -12); S.quadraticCurveTo(-66, -22, -60, -22);
  add(g, push(S, 0, 13, 2), body); add(g, push(S, 60, 75, 4), body);
  const T = new THREE.Shape(S.getPoints(24).map((p) => new THREE.Vector2(p.x * 0.996, p.y * 0.99))); const wrap = push(T, 11, 63, 0.6); { const p = wrap.attributes.position, n = wrap.attributes.normal, u = wrap.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (Math.abs(n.getZ(i)) > 0.6 ? p.getX(i) : p.getX(i) * 0.5 + p.getZ(i)) * 26, p.getY(i) * 26); } add(g, wrap, skin);
  // the sloped shoulder over the grip, with the shutter button on it
  add(g, box(29, 8, 24, 4), body, -49, 75, 21, 0.26); add(g, tube(9.6, 4), body, -48, 79, 24, 0.3); knurl(g, 10.2, 3.6, 44, satin, 0.8).position.set(mm(-48), mm(78.6), mm(24)); add(g, tube(5.6, 3), steel, -48, 81.6, 24.6, 0.3);
  // the finder hump: a trapezoid from the front, narrowing forwards
  const H = new THREE.Shape(); H.moveTo(-31, 0); H.lineTo(31, 0); H.lineTo(24, 10); H.lineTo(19.5, 25.5); H.quadraticCurveTo(18.5, 28, 15, 28); H.lineTo(-15, 28); H.quadraticCurveTo(-18.5, 28, -19.5, 25.5); H.lineTo(-24, 10); H.closePath();
  const hump = new THREE.ExtrudeGeometry(H, { depth: 50, bevelSize: 1.6, bevelThickness: 3, bevelSegments: 4 }); { const p = hump.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (z > 40) p.setZ(i, z - (y / 28) * 9); } hump.translate(0, 0, -27); hump.scale(0.001, 0.001, 0.001); hump.computeVertexNormals(); } add(g, hump, body, 5, 73, 0);
  letter(g, decal(40, 11, 30, (x) => { x.fillStyle = '#F1F1EF'; x.font = '700 8.4px "Helvetica Neue", Arial, sans-serif'; x.letterSpacing = '.5px'; x.fillText('LUMIX', 20, 5.6); }), 5, 88.5, 21.9, -0.3);
  add(g, box(21, 1.2, 19, 0.4), steel, 5, 102.4, -10); add(g, box(15, 1.6, 18, 0.3), black, 5, 102.6, -9); add(g, box(24, 14, 6, 3), rubber, 5, 88, -33);
  // dials: drive on the viewer's right, modes and the control dial on the left
  const dial = (x: number, z: number, r: number, h: number, y = 75, n = 60) => { add(g, tube(r, h), satin, x, y + h / 2, z); knurl(g, r + 0.2, h - 1.4, n, black, 0.9).position.set(mm(x), mm(y + h / 2), mm(z)); add(g, tube(r - 0.8, 0.5), black, x, y + h + 0.1, z); };
  dial(47, -3, 12.5, 8); dial(-28.5, -5, 12, 9); dial(-55, -14, 8.5, 6, 74, 44); add(g, ring(9.6, 0.5), mat('#D01F26', 0.35), 47, 75.6, -3, Q); add(g, ring(12.7, 0.55), mat('#C81E25', 0.35), 47, 75.8, -3, Q);
  letter(g, decal(25, 25, 24, (x) => { x.translate(12.5, 12.5); x.fillStyle = '#E8E8E6'; x.font = '700 3.1px Arial'; 'iA P A S M C1 C2 C3'.split(' ').forEach((t, i) => { x.save(); x.rotate((i / 8) * Math.PI * 2); x.fillText(t, 0, -8.4); x.restore(); }); }), -28.5, 84.6, -5, -Q);
  add(g, tube(3, 2), mat('#C2222A', 0.4), -47, 76, -3); for (const x of [-56, -49.5, -43]) add(g, tube(2.3, 1.6), satin, x, 77.2, 9, 0.16);
  letter(g, decal(24, 11, 30, (x) => { x.textAlign = 'left'; x.font = 'italic 700 8px "Helvetica Neue", Arial'; x.fillStyle = '#B9BBBE'; x.fillText('S5', 2, 5.8); x.fillStyle = '#D2222B'; x.font = '700 8px Georgia, serif'; x.fillText('II', 13.4, 5.8); }), 53, 67.5, 18.6);
  for (const s of [-1, 1]) add(g, ring(4.4, 0.8), steel, s * 68, 66, -2, 0, Q);
  add(g, tube(6.2, 3), satin, 45, 27, 19, Q); add(g, tube(3.4, 2), satin, 45, 52, 19, Q); add(g, ring(33.4, 1.6), steel, 5, 42, 18.4); add(g, tube(32.6, 4), steel, 5, 42, 18, Q); add(g, tube(1.3, 1), mat('#D2222B', 0.4), -20, 20.5, 19.6, Q);
  const l = lens(37, 82, 30); l.rotation.x = Q; l.position.set(mm(5), mm(42), mm(19)); g.add(l);
  return g;
}
/** A lens standing on its mount, glass up. */
function lens(r: number, len: number, front: number) {
  const g = new THREE.Group(), wall = [[0, 0], [r * 0.84, 0], [r * 0.88, 2.5], [r, 8], [r, 26], [r - 0.8, 26.6], [r - 0.8, 60], [r, 60.6], [r, len - 3], [r - 1, len], [front + 1.6, len], [front + 1, len - 1.4], [front, len - 4], [front * 0.84, len - 11], [0, len - 11]].map(([a, b]) => new THREE.Vector2(mm(a), mm(b))); add(g, new THREE.LatheGeometry(wall, 96), satin);
  add(g, tube(r - 0.3, 32), rubber, 0, 43.5); knurl(g, r, 31, 110, rubber, 1.15).position.y = mm(43.5); add(g, ring(r + 0.02, 0.45), steel, 0, 22, 0, Q);
  for (let i = 0; i < 3; i++) add(g, ring(front - 0.6 - i * 1.3, 0.4), black, 0, len - 5 - i * 2, 0, Q);
  const c = front * 1.5, d = new THREE.SphereGeometry(mm(c), 56, 20, 0, Math.PI * 2, 0, Math.asin(0.8 / 1.5)); add(g, d, coated, 0, len - 5 - c);
  return g;
}

/** MacBook Pro 16, 355.7 by 248.1 by 16.8 mm closed. `screen` is what it shows. */
export function macbook(screen: THREE.Texture) {
  const g = new THREE.Group(), alu = mat('#C4C6C9', 0.36, 0.95), well = mat('#0A0A0B', 0.6), key = mat('#101113', 0.55);
  add(g, plate(355.7, 248.1, 11.4, 13, 1.6), alu, 0, 7.4, 0, -Q); for (const [x, z] of [[-140, -96], [140, -96], [-140, 96], [140, 96]]) add(g, tube(9, 2), rubber, x, 1, z);
  add(g, plate(283, 117, 0.5, 4, 0.1), well, 0, 12.98, -43, -Q); add(g, plate(135, 83, 0.4, 3.5, 0.12), mat('#BCBEC1', 0.3, 0.9), 0, 13.02, 75, -Q); add(g, box(56, 1.5, 3, 0.7), mat('#7E8083', 0.4, 0.9), 0, 12.7, 123.4);
  // the keys, row by row: widths in units of one key
  const rows: [string, number][][] = [
    [['esc', 1.5], ...'F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12'.split(' ').map((k): [string, number] => [k, 1]), ['', 1]],
    [...'` 1 2 3 4 5 6 7 8 9 0 - ='.split(' ').map((k): [string, number] => [k, 1]), ['delete', 1.5]], [['tab', 1.5], ...'Q W E R T Y U I O P [ ] \\'.split(' ').map((k): [string, number] => [k, 1])],
    [['caps', 1.8], ..."A S D F G H J K L ; '".split(' ').map((k): [string, number] => [k, 1]), ['return', 1.78]], [['shift', 2.35], ...'Z X C V B N M , . /'.split(' ').map((k): [string, number] => [k, 1]), ['shift', 2.35]],
    [['fn', 1], ['⌃', 1], ['⌥', 1], ['⌘', 1.25], [' ', 5.2], ['⌘', 1.25], ['⌥', 1], ['◂', 1], ['▴▾', 1], ['▸', 1]]];
  const spots: [number, number, number, string][] = []; rows.forEach((r, i) => { const sum = r.reduce((a, k) => a + k[1], 0); let x = -138.5; for (const [t, w] of r) { const W = (w / sum) * 277; spots.push([x + W / 2, -91.5 + i * 19.4, W - 2.4, t]); x += W; } });
  const caps = new THREE.InstancedMesh(box(17, 1.5, 17, 0.7), key, spots.length), o = new THREE.Object3D(); spots.forEach(([x, z, w], i) => { o.position.set(mm(x), mm(13.9), mm(z)); o.scale.set(w / 17, 1, 1); o.updateMatrix(); caps.setMatrixAt(i, o.matrix); }); caps.castShadow = caps.receiveShadow = true; g.add(caps);
  letter(g, decal(283, 120, 8, (x) => { x.fillStyle = '#D9DADC'; for (const [a, b, w, t] of spots) { const long = t.length > 2; x.font = `400 ${long ? 3.6 : t.length > 1 ? 3.8 : 6}px system-ui, sans-serif`; x.textAlign = long && t !== 'esc' ? (a > 0 ? 'right' : 'left') : 'center'; x.fillText(t, 141.5 + a + (x.textAlign === 'right' ? w / 2 - 2 : x.textAlign === 'left' ? 2 - w / 2 : 0), 60 + b + 43 + (long ? 4.6 : 0)); } }), 0, 14.72, -43, -Q);
  for (const s of [-1, 1]) letter(g, decal(24, 117, 10, (x) => { x.fillStyle = 'rgba(20,20,22,.85)'; for (let a = 1; a < 24; a += 1.5) for (let b = 1; b < 117; b += 1.5) { x.beginPath(); x.arc(a, b, 0.42, 0, 7); x.fill(); } }), s * 156, 13.2, -43, -Q);
  const lid = new THREE.Group(); lid.position.set(0, mm(12), mm(-121)); lid.rotation.x = -0.36; add(lid, plate(355.7, 243, 4.4, 13, 1.4), alu, 0, 122.5); add(lid, plate(351.4, 238.6, 0.6, 11, 0.15), mat('#030304', 0.1, 0, { envMapIntensity: 0.4 }), 0, 122.5, 2.1); add(g, tube(4.6, 292), mat('#242527', 0.5, 0.6), 0, 13, -121, 0, 0, Q);
  const s = new THREE.ShapeGeometry(outline(344.6, 222.6, 8), 12); { const p = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 344.6 + 0.5, p.getY(i) / 222.6 + 0.5); s.scale(0.001, 0.001, 0.001); }
  add(lid, s, mat('#000000', 0.12, 0, { emissive: '#FFFFFF', emissiveMap: screen, emissiveIntensity: 0.9, envMapIntensity: 0.25 }), 0, 124, 2.45).name = 'laptop'; add(lid, box(26, 9, 0.2, 0.08), well, 0, 231.6, 2.5); add(lid, tube(1.4, 0.2), glass, 0, 232, 2.7, Q); g.add(lid);
  return g;
}

/** A 34-inch 21:9 monitor, 3440 by 1440, gently curved. Its make is not known here, so it carries no name. */
export function monitor(screen: THREE.Texture) {
  const g = new THREE.Group(), R = 1800, shell = mat('#17181A', 0.5, 0.2), bend = (geo: THREE.BufferGeometry) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 1000; p.setZ(i, p.getZ(i) + mm(R - Math.sqrt(R * R - x * x))); } geo.computeVertexNormals(); return geo; };
  add(g, bend(new THREE.BoxGeometry(mm(810), mm(356), mm(16), 48, 1, 1)), shell, 0, 0, -9); add(g, bend(new THREE.BoxGeometry(mm(420), mm(230), mm(40), 24, 1, 1)), shell, 0, -10, -34);
  add(g, bend(new THREE.PlaneGeometry(mm(797), mm(334), 64, 1)), mat('#000000', 0.35, 0, { envMapIntensity: 0.4, emissive: '#FFFFFF', emissiveMap: screen, emissiveIntensity: 0.95 }), 0, 4, -0.5).name = 'monitor';
  const alu = mat('#C4C6C9', 0.4, 0.95); add(g, box(48, 300, 22, 6), alu, 0, -150, -62); add(g, plate(270, 200, 7, 12, 1.5), alu, 0, -324, -40, -Q); return g;
}
/** A stoneware cup with coffee in it. */
export function cup() {
  const g = new THREE.Group(), clay = mat('#D8CBB6', 0.62, 0, { clearcoat: 0.3, clearcoatRoughness: 0.5 }), p = [[0, 0], [30, 0], [35, 3], [40, 22], [41, 78], [40.2, 80], [38.6, 79], [37.6, 30], [33, 7], [0, 6]].map(([a, b]) => new THREE.Vector2(mm(a), mm(b)));
  add(g, new THREE.LatheGeometry(new THREE.SplineCurve(p).getPoints(80), 72), clay); add(g, tube(37.4, 0.6), mat('#2A150A', 0.08, 0, { clearcoat: 1 }), 0, 63);
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[38, 64], [58, 63], [66, 44], [56, 25], [38, 23]].map(([x, y]) => new THREE.Vector3(mm(x), mm(y), 0))), 40, mm(4.6), 14), clay); return g;
}

const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
/** The laptop: agents down the side, and this repository's own history. */
export const drawLaptop = (log: string[]) => paint(1728, 1116, (x) => {
  const mono = 'ui-monospace, Menlo, monospace', sans = 'system-ui, sans-serif', panel = (a: number, b: number, w: number, h: number, f: string) => { x.fillStyle = f; x.fillRect(a, b, w, h); };
  panel(0, 0, 1728, 1116, '#17120F'); panel(0, 0, 1728, 46, '#241B16'); panel(0, 46, 330, 1070, '#1E1713'); panel(1060, 46, 2, 1070, '#3A2C23'); panel(1062, 640, 666, 2, '#3A2C23');
  x.font = `500 24px ${sans}`; ['Claude Code', 'Devin', 'T3 Code', 'cmux'].forEach((n, i) => { if (!i) panel(14, 74, 302, 62, '#38291F'); x.fillStyle = ['#F2B66B', '#D9704A', '#C9B79C', '#8C7A68'][i]; x.beginPath(); x.arc(46, 105 + i * 70, 7, 0, 7); x.fill(); x.fillStyle = i ? '#B9A48E' : '#FFF3E2'; x.fillText(n, 70, 113 + i * 70); });
  const lines = (a: number, b: number, w: number, rows: [string, string][]) => { x.font = `400 21px ${mono}`; x.save(); x.beginPath(); x.rect(a, 46, w, 1070); x.clip(); rows.forEach(([t, f], i) => { x.fillStyle = f; x.fillText(t, a, b + i * 40); }); x.restore(); };
  lines(364, 100, 676, [['$ git log --format=%s', '#F2B66B'], ...log.map((l): [string, string] => [l, '#E4D6C4'])]);
  lines(1094, 100, 620, [['// one light, moved every frame', '#9A8570'], ['const [u, v] = disc(i);', '#FFF3E2'], ['light.position', '#FFF3E2'], ['  .copy(bulb)', '#F2B66B'], ['  .addScaledVector(right, u * R)', '#F2B66B'], ['  .addScaledVector(up, v * R);', '#F2B66B'], ['renderer.render(desk, camera);', '#FFF3E2'], ['', ''], ['// average them: soft shadows', '#9A8570'], ['mean += (frame - mean) / ++n;', '#FFF3E2']]);
  lines(1094, 700, 620, [['$ node components/kit/kit.check.mts', '#F2B66B'], ['kit: ok, 50 tools', '#E4D6C4'], ['$ npm run check-glsl', '#F2B66B'], ['$ ▍', '#F2B66B']]);
});
/** The monitor: a landscape made of dots, like the ones on the rest of the site. */
export const drawMonitor = () => paint(3440, 1440, (x) => {
  const sky = x.createLinearGradient(0, 0, 0, 1440); sky.addColorStop(0, '#1A1030'); sky.addColorStop(0.42, '#6B2A3C'); sky.addColorStop(0.62, '#D9713A'); sky.addColorStop(0.7, '#F6B765'); sky.addColorStop(1, '#2A1220'); x.fillStyle = sky; x.fillRect(0, 0, 3440, 1440);
  const sun = x.createRadialGradient(2280, 900, 0, 2280, 900, 620); sun.addColorStop(0, 'rgba(255,240,205,1)'); sun.addColorStop(0.24, 'rgba(255,226,170,.95)'); sun.addColorStop(0.27, 'rgba(255,190,110,.45)'); sun.addColorStop(1, 'rgba(255,150,80,0)'); x.fillStyle = sun; x.fillRect(0, 0, 3440, 1440);
  for (let r = 0; r < 74; r++) { const k = r / 73, z = 1 / (1.06 - k), y0 = 960 + 460 * k * k, step = 7 + 26 * k * k; // rows of dots, nearer ones larger and further apart
    for (let c = 0; c * step < 3460; c++) { const a = c * step, u = (a - 1720) / 1720 / (0.4 + k), h = Math.sin(u * 5.2 + r * 0.16) * 0.55 + Math.sin(u * 11.4 - r * 0.09 + 1.4) * 0.28 + Math.sin(u * 2.1 + 4) * 0.5, y = y0 - h * (56 + 92 * k), lit = Math.min(1, Math.max(0, h * 0.5 + 0.5)), d = 1.5 + 2.9 * k; x.fillStyle = `rgba(${Math.round(120 + 135 * lit)},${Math.round(44 + 160 * lit * lit)},${Math.round(52 + 78 * lit)},${0.55 + 0.45 * k})`; x.beginPath(); x.arc(a, y, d * Math.min(1.2, 0.7 + z * 0.02 + lit * 0.4), 0, 7); x.fill(); } }
});
