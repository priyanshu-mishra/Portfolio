/** The stacked hexagonal galleries, the flight to a shelf and the one book that comes out. Every floor is the
 *  same, so descending for ever is one floor's height, repeated. */
import * as THREE from 'three';
import { reducedMotion } from '@/lib/prefs';

const H = 3.4, RW = 6, RH = 4.3, TAU = Math.PI * 2;
const UP = 2, DOWN = 20;
const SHELVED = [0, 1, 3, 4], PASSAGES = [2, 5];
const LEATHER = ['#6d2b1f', '#7d4b25', '#35533f', '#8c6a2e', '#4d2823', '#9a8356', '#2f434d', '#5d3b22', '#7a3128'];

export interface Target { wall: number; shelf: number; volume: number }
export interface Scene { fly(t: Target, done: () => void): void; skip(): void; idle(): void; dispose(): void }

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };

const VS = `
attribute vec3 aCol; attribute float aKind;
uniform vec3 uCol; uniform float uKind;
varying vec3 vW, vN, vC; varying float vK, vY;
void main(){
  mat4 m = modelMatrix;
  vec3 c = uCol; float k = uKind;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
    c = aCol; k = aKind;
  #endif
  vec4 w = m * vec4(position, 1.0);
  vW = w.xyz; vN = mat3(m) * normal; vC = c; vK = k; vY = position.y + 0.5;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS = `
precision highp float;
uniform float uShift, uNear;
varying vec3 vW, vN, vC; varying float vK, vY;
const vec3 BG = vec3(0.106, 0.165, 0.133), BRASS = vec3(0.886, 0.69, 0.29);
void main(){
  vec3 n = vN / max(length(vN), 1e-4);
  vec3 alb = vC;
  if (vK > 0.5 && vK < 1.5) {
    float band = step(0.12, vY) * step(vY, 0.15) + step(0.76, vY) * step(vY, 0.79) + step(0.82, vY) * step(vY, 0.835);
    alb = mix(alb, BRASS, band * 0.75);
  }
  // Two lamps to a gallery; the floor above keeps their light in.
  float base = floor((vW.y - uShift + 0.22) / ${H.toFixed(1)}) * ${H.toFixed(1)} + uShift;
  float lit = 0.0;
  for (int i = 0; i < 2; i++) {
    float a = i == 0 ? 2.0944 : 5.2360;
    vec3 d = vec3(cos(a) * 5.25, base + 2.55, sin(a) * 5.25) - vW;
    float l = max(length(d), 1e-4);
    lit += (0.25 + 0.75 * max(dot(n, d / l), 0.0)) / (1.0 + 0.11 * l * l);
  }
  if (vK > 2.5 && n.y > 0.5) {
    // Floorboards laid ring on ring, following the six sides.
    vec2 p = vW.xz;
    float hex = max(abs(p.x), max(abs(dot(p, vec2(0.5, 0.866))), abs(dot(p, vec2(-0.5, 0.866)))));
    alb *= 0.86 + 0.14 * step(0.08, fract(hex * 2.6)) + 0.06 * step(0.5, fract(hex * 1.3));
  }
  vec3 col = alb * (vec3(0.27, 0.3, 0.28) + max(n.y, 0.0) * 0.14 + vec3(1.45, 1.08, 0.6) * lit * 1.5) + alb * uNear;
  if (vK > 1.5 && vK < 2.5) col = mix(vec3(0.82, 0.56, 0.2), vec3(1.0, 0.94, 0.76), pow(abs(dot(n, normalize(cameraPosition - vW))), 1.5));
  float far = length(vW - cameraPosition);
  float fog = 1.0 - exp(-pow(far * 0.03, 1.7));
  if (vK > 1.5 && vK < 2.5) fog *= 0.55;
  gl_FragColor = vec4(mix(col, BG, fog), 1.0);
}`;

export function createScene(canvas: HTMLCanvasElement): Scene | null {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor('#1B2A22');
  const scene = new THREE.Scene(), world = new THREE.Group(), camera = new THREE.PerspectiveCamera(58, 1, 0.05, 120);
  scene.add(world);
  const shift = { value: 0 };
  const material = (col = '#000000', kind = 0, near = 0) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uShift: shift, uCol: { value: new THREE.Vector3(...rgb(col)) }, uKind: { value: kind }, uNear: { value: near } } });
  const shared = material();
  const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [shared];
  const keep = <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g);
  const unit = new THREE.BoxGeometry(1, 1, 1);

  // One floor's worth of boxes, described once and repeated down the shaft.
  type Box = { p: THREE.Vector3; r: number; s: [number, number, number]; c: string; k: number };
  const wallFrame = (wall: number, along: number, y: number, out: number) => {
    const a = (wall * TAU) / 6, nx = -Math.cos(a), nz = -Math.sin(a);
    return { p: new THREE.Vector3(Math.cos(a) * RW + nz * along + nx * out, y, Math.sin(a) * RW - nx * along + nz * out), r: Math.atan2(nx, nz) };
  };
  const onWall = (wall: number, along: number, y: number, out: number, s: [number, number, number], c: string, k = 0): Box => ({ ...wallFrame(wall, along, y, out), s, c, k });

  const books: Box[] = [], wood: Box[] = [];
  SHELVED.forEach((wall, wi) => {
    wood.push(onWall(wall, 0, (H - 0.22) / 2, -0.1, [6.95, H - 0.22, 0.2], '#3a2a1c'));
    for (let s = 0; s <= 5; s++) wood.push(onWall(wall, 0, 0.14 + s * 0.6, 0.21, [5.75, 0.06, 0.44], '#8a6238'));
    for (const x of [-2.9, 2.9]) wood.push(onWall(wall, x, 1.6, 0.22, [0.13, 3.18, 0.46], '#77512f'));
    for (let s = 0; s < 5; s++) for (let v = 0; v < 32; v++) {
      const id = (wi * 5 + s) * 32 + v, h = 0.39 + hash(id) * 0.12, w = 0.135 + hash(id + 7) * 0.035;
      books.push(onWall(wall, -2.7 + (v + 0.5) * (5.4 / 32), 0.17 + s * 0.6 + h / 2, 0.21, [w, h, 0.3], LEATHER[Math.floor(hash(id + 3) * LEATHER.length)], 1));
    }
  });
  for (const wall of PASSAGES) {
    for (const x of [-2.3, 2.3]) wood.push(onWall(wall, x, (H - 0.22) / 2, -0.1, [2.35, H - 0.22, 0.3], '#4a5c4e'));
    wood.push(onWall(wall, 0, 2.95, -0.1, [2.3, 0.45, 0.3], '#4a5c4e'));
    wood.push(onWall(wall, 0, 1.3, -2.4, [3, 2.8, 0.1], '#8a7a55'));
  }
  // Railing round the air shaft.
  const side = (2 * RH) / Math.sqrt(3);
  for (let i = 0; i < 6; i++) {
    const rail = (along: number, y: number, s: [number, number, number]) => {
      const f = wallFrame(i, along, y, RW - RH - 0.08);
      wood.push({ ...f, s, c: '#b8903f', k: 0 });
    };
    rail(0, 0.74, [side + 0.1, 0.05, 0.07]);
    for (let j = 0; j < 11; j++) rail(-side / 2 + (j + 0.5) * (side / 11), 0.37, [0.028, 0.72, 0.028]);
  }

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function instanced(geo: THREE.BufferGeometry, boxes: Box[]) {
    const n = boxes.length * (UP + DOWN + 1), g = keep(geo.clone()), col = new Float32Array(n * 3), kind = new Float32Array(n);
    const mesh = new THREE.InstancedMesh(g, shared, n);
    let i = 0;
    // Floor 0 first, so a book's instance number is its number on the floor.
    for (let f = 0; f <= UP + DOWN; f++) {
      const level = f === 0 ? 0 : f <= UP ? f : -(f - UP);
      for (const b of boxes) {
        mesh.setMatrixAt(i, m.compose(pos.copy(b.p).setY(b.p.y + level * H), q.setFromAxisAngle(Y, b.r), sc.set(...b.s)));
        col.set(rgb(b.c), i * 3); kind[i] = b.k; i++;
      }
    }
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    g.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
    mesh.frustumCulled = false;
    world.add(mesh);
    return mesh;
  }
  const bookMesh = instanced(unit, books);
  instanced(unit, wood);

  const hexPoints = (r: number) => Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.cos(((i + 0.5) * TAU) / 6), Math.sin(((i + 0.5) * TAU) / 6)).multiplyScalar(r / Math.cos(Math.PI / 6)));
  const ring = new THREE.Shape(hexPoints(RW + 2.6));
  ring.holes.push(new THREE.Path(hexPoints(RH).reverse()));
  const slab = new THREE.ExtrudeGeometry(ring, { depth: 0.22, bevelEnabled: false });
  slab.rotateX(Math.PI / 2); // top face at y = 0
  instanced(slab, [{ p: new THREE.Vector3(), r: 0, s: [1, 1, 1], c: '#54452f', k: 3 }]);
  instanced(slab, [{ p: new THREE.Vector3(0, -0.225, 0), r: 0, s: [1.003, 0.001, 1.003], c: '#2a3129', k: 0 }]);
  const lip = new THREE.Shape(hexPoints(RH + 0.09));
  lip.holes.push(new THREE.Path(hexPoints(RH - 0.015).reverse()));
  const lipGeo = new THREE.ExtrudeGeometry(lip, { depth: 0.07, bevelEnabled: false });
  lipGeo.rotateX(Math.PI / 2);
  instanced(lipGeo, [{ p: new THREE.Vector3(0, 0.02, 0), r: 0, s: [1, 1, 1], c: '#c29a45', k: 0 }]);
  const globe = new THREE.SphereGeometry(0.19, 16, 12), cord = PASSAGES.map((w) => wallFrame(w, 0, 2.55, 0.75));
  instanced(globe, cord.map((f) => ({ ...f, s: [1, 1, 1] as [number, number, number], c: '#ffd98c', k: 2 })));
  instanced(unit, cord.map((f) => ({ p: f.p.clone().setY(2.95), r: 0, s: [0.02, 0.5, 0.02] as [number, number, number], c: '#8a6a2f', k: 0 })));
  geos.push(unit, slab, lipGeo, globe);

  // The book that comes out: two boards hinged at the spine, each lined with a leaf.
  const volume = new THREE.Group(), leaves = [new THREE.Group(), new THREE.Group()];
  const cover = material('#6d2b1f', 1, 0.2), paper = material('#d9cfb4', 0, 0.55);
  mats.push(cover, paper);
  leaves.forEach((leaf, i) => {
    const s = i ? 1 : -1;
    const board = new THREE.Mesh(unit, cover); board.scale.set(0.022, 1, 0.3); board.position.set(s * 0.064, 0, -0.15);
    const page = new THREE.Mesh(unit, paper); page.scale.set(0.05, 0.94, 0.28); page.position.set(s * 0.027, 0, -0.145);
    leaf.add(board, page); volume.add(leaf);
  });
  const spine = new THREE.Mesh(unit, cover); spine.scale.set(0.15, 1, 0.012);
  volume.add(spine); volume.visible = false; scene.add(volume);

  // Camera.
  const at = (p: number[]) => new THREE.Vector3(p[0], p[1], p[2]);
  const idlePos = at([2.3, 5.5, 3.1]), idleLook = at([-1.3, -2.2, -1.9]), divePos = at([0.5, 2.3, 0.8]), diveLook = at([-0.3, -9, -0.9]);
  const endPos = new THREE.Vector3(), endLook = new THREE.Vector3(), from = new THREE.Vector3(), fromLook = new THREE.Vector3();
  const home = new THREE.Vector3(), inward = new THREE.Vector3(), held = new THREE.Vector3(), homeQ = new THREE.Quaternion();
  const look = idleLook.clone(), tmp = new THREE.Vector3(), facing = new THREE.Quaternion(), about = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);
  camera.position.copy(idlePos);

  let raf = 0, t0 = 0, flying: null | { done: () => void; slot: number; h: number; w: number } = null, resting = false, gone = false;
  let px = 0, py = 0, sx = 0, sy = 0, lost = false;
  const PULL = 2.7, OPEN = 3.15, END = 4.0;

  const shelfBook = (show: boolean, slot: number) => {
    const b = books[slot];
    bookMesh.setMatrixAt(slot, m.compose(b.p, q.setFromAxisAngle(Y, b.r), show ? sc.set(...b.s) : sc.set(0, 0, 0)));
    bookMesh.instanceMatrix.needsUpdate = true;
  };
  let out = -1;

  // At rest the shaft sits to the right of the words (above them on a phone); in flight it is centred.
  function frameView(k: number) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.setViewOffset(w, h, w > h ? -w * 0.17 * k : 0, (w > h ? h * 0.06 : h * 0.16) * k, w, h);
  }

  function pose(t: number) {
    if (!flying) return;
    // Down the shaft: eighteen galleries, arriving on a floor that looks like the one left.
    const d = ease(t / 2.15) * 18 * H;
    shift.value = world.position.y = d >= 18 * H ? 0 : d % H;
    const a = ease(t / 0.9), b = ease((t - 1.35) / 1.35);
    frameView(1 - a);
    camera.position.lerpVectors(from, divePos, a).lerp(endPos, b);
    look.lerpVectors(fromLook, diveLook, a).lerp(endLook, b);
    camera.lookAt(look);
    if (t > PULL) {
      if (out !== flying.slot) { out = flying.slot; shelfBook(false, out); volume.visible = true; }
      const pull = ease((t - PULL) / (OPEN - PULL)), open = ease((t - OPEN) / (END - OPEN));
      volume.position.copy(home).addScaledVector(inward, 0.34 * pull);
      camera.getWorldDirection(tmp);
      held.copy(camera.position).addScaledVector(tmp, camera.aspect < 1 ? 1.45 : 1);
      volume.position.lerp(held, open);
      // Turned round as it comes, so the leaves open towards the reader.
      volume.quaternion.copy(homeQ).slerp(facing.copy(camera.quaternion).multiply(about), open);
      volume.scale.set(1, flying.h, 1);
      leaves[0].rotation.y = 1.42 * open; leaves[1].rotation.y = -1.42 * open;
    }
  }

  function frame(now: number) {
    raf = 0;
    if (flying) {
      const t = (now - t0) / 1000;
      pose(Math.min(t, END));
      if (t >= END) { const done = flying.done; flying = null; resting = true; renderer.render(scene, camera); done(); return; }
      wake();
    } else if (!resting) {
      const still = reducedMotion();
      sx += (px - sx) * 0.05; sy += (py - sy) * 0.05;
      const sway = still ? 0 : Math.sin(now / 9000) * 0.09;
      camera.position.copy(idlePos).applyAxisAngle(Y, sway + sx * 0.12);
      look.copy(idleLook).applyAxisAngle(Y, sway * 1.6 + sx * 0.3); look.y += sy * 1.2;
      camera.lookAt(look);
      frameView(1);
      if (!still) wake();
    }
    renderer.render(scene, camera);
  }
  function wake() { if (!raf && !gone && !lost && !document.hidden) raf = requestAnimationFrame(frame); }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w < h ? 76 : 58;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera); wake();
  }
  const move = (e: PointerEvent) => { px = (e.clientX / innerWidth) * 2 - 1; py = 1 - (e.clientY / innerHeight) * 2; if (!reducedMotion()) wake(); };
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); };
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; };
  const onRestored = () => { lost = false; resize(); };
  window.addEventListener('pointermove', move);
  document.addEventListener('visibilitychange', vis);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  frame(0); resize();

  function reset() {
    if (out >= 0) { shelfBook(true, out); out = -1; }
    volume.visible = false; shift.value = world.position.y = 0;
  }

  return {
    fly(target, done) {
      reset();
      const slot = ((target.wall - 1) * 5 + (target.shelf - 1)) * 32 + target.volume - 1, b = books[slot];
      home.copy(b.p); homeQ.setFromAxisAngle(Y, b.r); inward.set(Math.sin(b.r), 0, Math.cos(b.r));
      endPos.copy(b.p).addScaledVector(inward, camera.aspect < 1 ? 2.1 : 1.65); endPos.y += 0.08;
      endLook.copy(b.p);
      from.copy(camera.position); fromLook.copy(look);
      flying = { done, slot, h: b.s[1], w: b.s[0] };
      cover.uniforms.uCol.value.set(...(rgb(b.c) as [number, number, number]));
      resting = false; t0 = performance.now();
      if (reducedMotion() || lost) { pose(END); flying = null; resting = true; renderer.render(scene, camera); done(); return; }
      wake();
    },
    skip() { if (flying) { t0 = performance.now() - END * 1000; wake(); } },
    idle() { flying = null; resting = false; reset(); wake(); },
    dispose() {
      gone = true; cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener('pointermove', move); document.removeEventListener('visibilitychange', vis);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored);
      scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
      geos.forEach((g) => g.dispose()); mats.forEach((x) => x.dispose()); renderer.dispose();
    },
  };
}
