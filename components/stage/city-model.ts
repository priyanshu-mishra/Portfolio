/**
 * Arrival: the city opens like a pop-up model above its pin. Real footprints and heights from OpenStreetMap
 * (public/forms/cities/, ODbL, credited in Path). Places without building data get a beacon instead: a model
 * is never invented.
 */
import * as THREE from 'three';
import { PLACES } from '@/content/path';
import { live } from './bridge';
import { data } from './forms';

const HAS = new Set(['frankfurt', 'new-york', 'london', 'singapore', 'abu-dhabi']);
interface CityDoc { r: number; b: number[][] }
const SIZE = 0.4;

const grow = /* glsl */ `
attribute float aD; uniform float uG;
float rise(float d) { float g = clamp(uG * 2. - d * 1., 0., 1.); return max(.002, 1. - pow(1. - g, 3.)); }
`;
const bVert = /* glsl */ `
${grow}
attribute vec3 aW; uniform float uTall;
varying vec3 vN; varying vec3 vW; varying float vY; varying float vD;
void main() { vec3 p = position; p.y *= rise(aD) * uTall; vN = normal; vW = aW; vY = position.y; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }
`;
const bFrag = /* glsl */ `
uniform vec3 uLight; uniform float uG, uT;
varying vec3 vN; varying vec3 vW; varying float vY; varying float vD;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float sun = max(0., dot(vN, uLight)), sky = .5 + .5 * vN.y;
  vec3 c = vec3(.055, .085, .22) * sky + vec3(1., .78, .56) * sun * .62 + vec3(.10, .16, .40) * smoothstep(0., .30, vY);
  // lit windows on the walls
  vec2 cell = floor(vec2(vW.x / 9., vW.y / 7.)); vec2 f = fract(vec2(vW.x / 9., vW.y / 7.));
  float on = step(.80, hash(cell + vW.z)) * step(.2, f.x) * step(.25, f.y) * (1. - abs(vN.y)) * smoothstep(.55, 1., uG);
  c += vec3(1., .72, .36) * on * .85;
  c *= .55 + .45 * smoothstep(0., .05, vY);
  gl_FragColor = vec4(c, 1. - smoothstep(.86, 1., vD));
}
`;
const lVert = /* glsl */ `
${grow}
uniform float uTall; varying float vD;
void main() { vec3 p = position; p.y *= rise(aD) * uTall; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }
`;
const lFrag = /* glsl */ `
uniform float uG; varying float vD;
void main() { gl_FragColor = vec4(vec3(.68, .80, 1.), .30 * uG * (1. - smoothstep(.8, 1., vD))); }
`;
const gVert = /* glsl */ `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const gFrag = /* glsl */ `
uniform float uG, uT; varying vec2 vP;
void main() {
  float d = length(vP), w = max(fwidth(d), 1e-4), rim = 1. - smoothstep(0., w * 1.6, abs(d - .985)), sweep = exp(-pow((d - fract(uT * .16) * 1.05) * 26., 2.)) * (1. - d);
  float a = (1. - smoothstep(.35, 1., d)) * .8;
  vec3 c = vec3(.012, .026, .10) + vec3(.35, .5, 1.) * sweep * .5;
  gl_FragColor = vec4(mix(c, vec3(.62, .74, 1.), rim), max(a, rim * .28) * smoothstep(0., .35, uG));
}
`;
const beamFrag = /* glsl */ `uniform float uG; varying vec2 vUv; void main() { float x = 1. - abs(vUv.x - .5) * 2.; gl_FragColor = vec4(.62, .74, 1., uG * x * x * (1. - vUv.y) * .5); }`;
const beamVert = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

function cityGeometry(J: CityDoc) {
  const s = 1 / J.r, P: number[] = [], N: number[] = [], D: number[] = [], W: number[] = [], LP: number[] = [], LD: number[] = [];
  J.b.forEach(([h, m, ...f], seed) => {
    let v: THREE.Vector2[] = [];
    for (let i = 0; i < f.length; i += 2) v.push(new THREE.Vector2(f[i], -f[i + 1]));
    if (v.some((p) => p.length() > J.r)) return;
    if (THREE.ShapeUtils.isClockWise(v)) v = v.reverse();
    const c = v.reduce((a, p) => a.add(p), new THREE.Vector2()).divideScalar(v.length), d = c.length() * s;
    const put = (x: number, y: number, z: number, n: [number, number, number], u: number) => { P.push(x * s, y * s, z * s); N.push(...n); D.push(d); W.push(u, y, seed % 97); };
    for (const [a, b, e] of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of [a, e, b]) put(v[i].x, h, v[i].y, [0, 1, 0], 0);
    v.forEach((p, i) => {
      const q = v[(i + 1) % v.length], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, n: [number, number, number] = [(q.y - p.y) / l, 0, -(q.x - p.x) / l];
      for (const [w, y, u] of [[p, m, 0], [q, h, l], [q, m, l], [p, m, 0], [p, h, 0], [q, h, l]] as const) put(w.x, y, w.y, n, u);
      LP.push(p.x * s, h * s, p.y * s, q.x * s, h * s, q.y * s); LD.push(d, d);
    });
  });
  const g = new THREE.BufferGeometry(), lg = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 3));
  lg.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); lg.setAttribute('aD', new THREE.Float32BufferAttribute(LD, 1));
  return { g, lg };
}

/** `scene` holds the model in world space, so it can lean towards the camera whatever the globe is doing. */
export function createCityModel(scene: THREE.Object3D) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const U = { uG: { value: 0 }, uT: { value: 0 }, uTall: { value: 1.35 }, uLight: { value: new THREE.Vector3(0.5, 0.6, 0.6) } };
  const bMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: bVert, fragmentShader: bFrag, transparent: true });
  const lMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: lVert, fragmentShader: lFrag, transparent: true, depthWrite: false });
  const gMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: gVert, fragmentShader: gFrag, transparent: true });
  const beamMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: beamVert, fragmentShader: beamFrag, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), gMat); ground.renderOrder = 20;
  const beamGeo = new THREE.PlaneGeometry(0.05, 0.7).translate(0, 0.35, 0), beam = new THREE.Mesh(beamGeo, beamMat); beam.renderOrder = 19; beam.visible = false; scene.add(beam);
  const turn = new THREE.Group(); root.add(ground, turn);
  const built = new Map<string, THREE.Group>(), loading = new Set<string>();
  let shown = '', g = 0, dead = false;

  function load(id: string) {
    if (built.has(id) || loading.has(id) || !HAS.has(id)) return;
    loading.add(id);
    data<CityDoc>(`/forms/cities/${id}.json`).then((J) => {
      if (dead) return;
      const { g: geo, lg } = cityGeometry(J), grp = new THREE.Group(), m = new THREE.Mesh(geo, bMat), l = new THREE.LineSegments(lg, lMat);
      m.renderOrder = 21; l.renderOrder = 22; grp.add(m, l); grp.visible = false; turn.add(grp); built.set(id, grp);
    }).catch(() => { /* the beacon stands in */ }).finally(() => loading.delete(id));
  }

  const n = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), cu = new THREE.Vector3(), basis = new THREE.Matrix4();
  return {
    load,
    /** pin and camera in world space; `arrived` 0..1 rises as the flight ends; vis is the section's weight. */
    update(city: number, arrived: number, vis: number, dt: number, t: number, pin: THREE.Vector3, camera: THREE.PerspectiveCamera, hemi: number, wide: boolean, reduced: boolean) {
      const id = PLACES[city].id;
      if (vis > 0.3) load(id);
      const has = built.has(id), goal = arrived > 0.72 && vis > 0.75 && hemi > 0.6 && (has || !HAS.has(id)) ? 1 : 0;
      // the old city folds before the new one opens
      if (shown !== id && g < 0.02) shown = id;
      built.forEach((b, k) => { b.visible = k === shown; });
      const to = shown === id ? goal : 0;
      g = reduced ? to : to > g ? Math.min(to, g + dt * 0.62) : Math.max(to, g - dt * 2.4);
      const e = g * g * (3 - 2 * g);
      n.copy(camera.position).sub(pin); const dist = n.length(); n.divideScalar(Math.max(dist, 1e-3));
      cu.setFromMatrixColumn(camera.matrixWorld, 1); cu.addScaledVector(n, -cu.dot(n)).normalize();
      root.visible = built.has(shown) && g > 0.004;
      beam.visible = shown === id && !HAS.has(id) && g > 0.004;
      U.uG.value = Math.min(1, g * 1.05) * Math.min(1, vis * vis); U.uT.value = t;
      if (beam.visible) {
        beam.position.copy(pin); up.copy(cu); right.crossVectors(up, n).normalize();
        beam.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, n)); beam.scale.set(1, 0.3 + 0.7 * e, 1);
      }
      if (!root.visible) return;
      // from flat on the globe to a table-top view, turning slowly
      const el = THREE.MathUtils.degToRad(90 - 56 * e);
      up.copy(n).multiplyScalar(Math.sin(el)).addScaledVector(cu, Math.cos(el)).normalize();
      right.crossVectors(cu, n).normalize();
      root.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, cu.crossVectors(right, up)));
      root.position.copy(pin).addScaledVector(n, 0.02 + 0.4 * e).addScaledVector(up, -0.1 * e);
      root.scale.setScalar(SIZE * (wide ? 1 : 0.72) * (0.25 + 0.75 * e));
      turn.rotation.y = 0.5 + (reduced ? 0 : t * 0.045) + live.px * 0.9;
    },
    dispose() { dead = true; built.forEach((b) => b.children.forEach((c) => (c as THREE.Mesh).geometry.dispose())); ground.geometry.dispose(); beamGeo.dispose(); [bMat, lMat, gMat, beamMat].forEach((m) => m.dispose()); scene.remove(root, beam); },
  };
}
