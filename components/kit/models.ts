/** The things on the desk, from the makers' published sizes. Metres; everything stands on y = 0 and faces +z. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Mat = THREE.MeshStandardMaterial;
export const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}): Mat => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const mm = (v: number) => v / 1000;
const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(mm(x), mm(y), mm(z)); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const box = (w: number, h: number, d: number, r = 1) => new RoundedBoxGeometry(mm(w), mm(h), mm(d), 3, mm(r));
const tube = (r: number, h: number, r2 = r) => new THREE.CylinderGeometry(mm(r2), mm(r), mm(h), 48);
const glass = std('#0B1020', 0.05, 0.2), black = std('#17181B', 0.55, 0.1), rubber = std('#0E0F11', 0.9), steel = std('#C9CCD1', 0.28, 0.9), white = std('#E9EAEC', 0.5);
const coat = std('#3A2C66', 0.04, 0.9);

/** A phone's body: a rounded rectangle with its edge eased, standing upright, back towards +z. */
function slab(w: number, h: number, d: number, r: number, mat: THREE.Material) {
  const s = new THREE.Shape(), x = mm(w) / 2 - 0.001, y = mm(h) / 2 - 0.001, q = mm(r);
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0, false); s.lineTo(x, y - q); s.absarc(x - q, y - q, q, 0, Math.PI / 2, false); s.lineTo(-x + q, y); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI, false); s.lineTo(-x, -y + q); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(s, { depth: mm(d) - 0.002, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 3, curveSegments: 14 }); geo.translate(0, mm(h) / 2, -mm(d) / 2 + 0.001);
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
const eye = (g: THREE.Object3D, x: number, y: number, z: number, r: number, ring: THREE.Material) => { add(g, tube(r, 2.4), ring, x, y, z, Math.PI / 2); add(g, tube(r * 0.8, 2.6), glass, x, y, z + 0.1, Math.PI / 2); add(g, tube(r * 0.34, 2.7), coat, x, y, z + 0.15, Math.PI / 2); };

/** 71.9 by 150.0 by 8.75 mm, 206 g. */
export function iphone() {
  const g = new THREE.Group(), body = std('#C3C6CB', 0.36, 0.75); g.add(slab(71.9, 150, 8.75, 13, body));
  add(g, box(67, 40, 4, 1.9), body, 0, 126, 5); add(g, box(50, 78, 0.6, 0.25), white, 0, 55, 4.3);
  for (const [x, y] of [[-19, 136], [-19, 116], [-1, 126]]) eye(g, x, y, 7.6, 8.4, steel);
  add(g, tube(3.2, 0.8), white, 25, 137, 7.2, Math.PI / 2); add(g, tube(2.4, 0.8), glass, 25, 116, 7.2, Math.PI / 2);
  return g;
}
/** 78.1 by 163.4 by 8.9 mm, 233 g. */
export function galaxy() {
  const g = new THREE.Group(); g.add(slab(78.1, 163.4, 8.9, 3.4, std('#24262B', 0.42, 0.55)));
  for (const y of [146, 124, 102]) eye(g, -25, y, 5.4, 8.6, black);
  for (const y of [146, 124]) eye(g, -4, y, 4.9, 5, black);
  add(g, tube(2.6, 0.7), white, -4, 109, 4.6, Math.PI / 2);
  return g;
}

/** A lens standing on its back, glass up. Profile in mm from the mount. */
function barrel(r: number, len: number, front: number, rings: [number, number][], stripe = 0) {
  const g = new THREE.Group(), wall: THREE.Vector2[] = [[0, 0], [r * 0.82, 0], [r * 0.86, 3], [r, 9], [r, len - 5], [r - 1, len - 1], [front + 1, len], [front, len - 3], [front * 0.8, len - 9], [0, len - 9]].map(([a, b]) => new THREE.Vector2(mm(a), mm(b)));
  const m = new THREE.Mesh(new THREE.LatheGeometry(wall, 72), black); m.castShadow = m.receiveShadow = true; g.add(m);
  for (const [at, h] of rings) { // rubber grips: many thin ribs
    add(g, tube(r + 0.5, h), rubber, 0, at + h / 2);
    const n = 90, ribs = new THREE.InstancedMesh(box(1.1, h - 1, 1.2, 0.3), rubber, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.position.set(Math.sin(a) * mm(r + 0.7), mm(at + h / 2), Math.cos(a) * mm(r + 0.7)); o.rotation.y = a; o.updateMatrix(); ribs.setMatrixAt(i, o.matrix); }
    ribs.castShadow = true; g.add(ribs);
  }
  if (stripe) add(g, tube(r + 0.15, 1), steel, 0, stripe);
  const dome = new THREE.SphereGeometry(mm(front * 1.7), 40, 16, 0, Math.PI * 2, 0, 0.5), d = new THREE.Mesh(dome, new THREE.MeshPhysicalMaterial({ color: '#1A1438', roughness: 0.03, metalness: 0.4, iridescence: 1, iridescenceIOR: 1.8, clearcoat: 1 })); d.position.y = mm(len - 6 - front * 1.7 * 1); g.add(d);
  return g;
}
/** 84 by 118 mm, 680 g. */
export const zoom = () => barrel(42, 118, 36, [[34, 24], [74, 18]], 66);
/** 74 by 82 mm, 300 g. */
export const prime = () => barrel(37, 82, 30, [[30, 32]], 24);

/** 134 by 102 by 90 mm, 740 g with battery. The lens is mounted by the scene. */
export function s5ii() {
  const g = new THREE.Group(), skin = std('#141517', 0.88);
  add(g, box(128, 70, 42, 7), black, 0, 39); add(g, box(127, 44, 44, 5), skin, 0, 34);
  add(g, box(27, 78, 30, 11), skin, -52, 41, 18); // the grip, on the left seen from the front
  add(g, box(46, 26, 58, 6), black, 3, 84, -4); add(g, box(34, 8, 20, 3), black, 3, 78, 24); add(g, box(20, 2.5, 18, 0.6), steel, 3, 98, -6);
  add(g, tube(9.5, 9), black, -38, 78, -4); add(g, tube(9.7, 3), steel, -38, 83, -4); add(g, tube(11, 9), black, 46, 78, -4); add(g, tube(6, 5), steel, -53, 80, 20, 0.35);
  add(g, tube(33, 7), steel, 3, 42, 23, Math.PI / 2); add(g, tube(2, 1), std('#D2362C', 0.4), 32, 66, 21.6, Math.PI / 2);
  add(g, box(40, 5, 0.6, 0.2), white, 3, 89, 25.4);
  return g;
}

/** 355.7 by 248.1 by 16.8 mm closed. Returns the group and the screen, which takes a picture. */
export function macbook(screen: THREE.Texture) {
  const g = new THREE.Group(), alu = std('#8E9196', 0.38, 0.85), dark = std('#0C0D0F', 0.7);
  add(g, box(355.7, 11.2, 248.1, 4), alu, 0, 6.6); add(g, box(279, 0.8, 112, 0.3), dark, 0, 12.1, -46); add(g, box(134, 0.5, 81, 0.2), std('#85888D', 0.3, 0.8), 0, 12.3, 68);
  const keys: [number, number, number][] = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 14; c++) { if (r === 5 && c > 3 && c < 9) { if (c === 6) keys.push([-1.5, 5, 95]); continue; } keys.push([-129.5 + c * 19.9, r, 17]); }
  const cap = new THREE.InstancedMesh(box(17, 1.3, 16, 0.6), std('#16171A', 0.62), keys.length), o = new THREE.Object3D();
  keys.forEach(([x, r, w], i) => { o.position.set(mm(x), mm(12.9), mm(-93 + r * 18.6)); o.scale.set(w / 17, 1, r === 0 ? 0.6 : 1); o.updateMatrix(); cap.setMatrixAt(i, o.matrix); }); cap.castShadow = cap.receiveShadow = true; g.add(cap);
  const lid = new THREE.Group(); lid.position.set(0, mm(11), mm(-121)); lid.rotation.x = -0.3;
  add(lid, box(355.7, 243, 4.6, 2.2), alu, 0, 121.5); add(lid, box(351, 236, 0.6, 0.25), std('#050506', 0.12), 0, 122, 2.3);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(mm(344.6), mm(222.6)), new THREE.MeshBasicMaterial({ map: screen, color: new THREE.Color(0.92, 0.92, 0.92) })); glow.position.set(0, mm(123), mm(2.75)); lid.add(glow);
  g.add(lid);
  return g;
}

/** What is on the laptop: agents down the side, this repository's own history, and the few lines that make the blur. */
export function drawScreen(log: string[]) {
  const c = document.createElement('canvas'); c.width = 1728; c.height = 1116; const x = c.getContext('2d')!, mono = 'ui-monospace, Menlo, monospace', sans = 'system-ui, sans-serif';
  const panel = (a: number, b: number, w: number, h: number, f: string) => { x.fillStyle = f; x.fillRect(a, b, w, h); };
  panel(0, 0, 1728, 1116, '#0E1518'); panel(0, 0, 1728, 44, '#182226'); panel(0, 44, 330, 1072, '#131C1F'); panel(1010, 44, 2, 1072, '#26343A'); panel(1012, 700, 716, 2, '#26343A');
  x.fillStyle = '#0E0F10'; x.beginPath(); x.roundRect(774, -10, 180, 42, 10); x.fill();
  x.font = `500 24px ${sans}`; ['Claude Code', 'Devin', 'T3 Code', 'cmux'].forEach((n, i) => { if (!i) panel(14, 74, 302, 62, '#22343A'); x.fillStyle = ['#7FE0C3', '#F0B35A', '#9DB0FF', '#8A9AA0'][i]; x.beginPath(); x.arc(46, 105 + i * 70, 7, 0, 7); x.fill(); x.fillStyle = i ? '#9FB0B5' : '#F1F6F5'; x.fillText(n, 70, 113 + i * 70); });
  const lines = (a: number, b: number, w: number, step: number, size: number, rows: [string, string][]) => { x.font = `400 ${size}px ${mono}`; rows.forEach(([t, f], i) => { x.fillStyle = f; x.save(); x.beginPath(); x.rect(a, b - 30, w, 1200); x.clip(); x.fillText(t, a, b + i * step); x.restore(); }); };
  lines(362, 98, 630, 41, 21, [['$ git log --format=%s', '#7FE0C3'], ...log.map((l): [string, string] => [l, '#C9D6D8'])]);
  lines(1044, 98, 670, 38, 21, [['// thin lens: one point of the opening', '#6F858B'], ['const [ax, ay] = aperture(i);', '#E6EFEF'], ['camera.position', '#E6EFEF'], ['  .addScaledVector(right, ax * R)', '#9DB0FF'], ['  .addScaledVector(up, ay * R);', '#9DB0FF'], ['', ''], ['// keep the focused distance still', '#6F858B'], ['const k = near / focus;', '#E6EFEF'], ['P.makePerspective(', '#E6EFEF'], ['  l - ax * R * k, r - ax * R * k,', '#F0B35A'], ['  t - ay * R * k, b - ay * R * k,', '#F0B35A'], ['  near, far);', '#E6EFEF'], ['', ''], ['// then average them all', '#6F858B']]);
  lines(1044, 760, 670, 38, 21, [['$ node components/kit/kit.check.mts', '#7FE0C3'], ['kit: ok, 50 tools', '#C9D6D8'], ['$ npm run check-glsl', '#7FE0C3'], ['$ ▍', '#7FE0C3']]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
