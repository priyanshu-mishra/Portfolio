/** Lit surfaces for the hero's and the Work section's solid objects: glossy or metal instances, clear glass, and shaded sheets. */
import * as THREE from 'three';

const VERT = (inst: boolean) => /* glsl */ `
varying vec3 vN, vW, vC; varying vec2 vU;
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec3(1.); vU = uv;
  ${inst ? 'p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vC = instanceColor;' : ''}
  vec4 w = modelMatrix * p; vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const HEAD = /* glsl */ `
uniform float uO, uA; varying vec3 vN, vW, vC; varying vec2 vU;
vec3 unit(vec3 v) { return v / max(length(v), 1e-4); }
vec3 screen(vec3 c) { return pow(max(c, vec3(0.)), vec3(.4545)); } // three keeps colours linear; the canvas wants sRGB
// a studio: bright above, a dark horizon, two tall windows
vec3 room(vec3 R) {
  float h = R.y, a = atan(R.z, R.x);
  float c = mix(.42, 1.02, smoothstep(-.15, .75, h)) * (.38 + .62 * smoothstep(.02, .34, abs(h + .06)));
  return vec3(c) + .75 * smoothstep(.86, .97, sin(a * 2. + .7)) * smoothstep(-.5, .1, h);
}`;
const KIND = {
  porcelain: 'float d = .5 + .5 * dot(N, vec3(.36, .80, .48)); vec3 c = vC * (.34 + .78 * d * d) + vC * vC * .16; float s = max(0., dot(R, vec3(.36, .80, .48))); c += .75 * pow(s, 48.) + .16 * f * f * f;',
  metal: 'vec3 c = vC * room(R) * (.78 + .5 * f) + .55 * pow(max(0., dot(R, vec3(.36, .80, .48))), 60.);',
} as const;

/** Many copies of one shape, each with its own place and colour. */
export function gloss(geo: THREE.BufferGeometry, n: number, kind: keyof typeof KIND, side: THREE.Side = THREE.FrontSide) {
  const U = { uO: { value: 0 }, uA: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, side, vertexShader: VERT(true), fragmentShader: `${HEAD} void main(){ vec3 V = unit(cameraPosition - vW), N = unit(vN); if (dot(N, V) < 0.) N = -N; vec3 R = reflect(-V, N); float f = 1. - max(0., dot(N, V)); ${KIND[kind]} gl_FragColor = vec4(screen(c), uO); }` });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  mesh.frustumCulled = false; mesh.renderOrder = -4;
  return { mesh, U, touch() { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }, dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); } };
}

/** One object with its own fragment code. In scope: N (towards the eye), V, R, f (0 facing, 1 edge on), vW, vU, uA. Set c and a. */
export function shape(geo: THREE.BufferGeometry, frag: string, flat = false) {
  const U = { uO: { value: 0 }, uA: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: VERT(false), fragmentShader: `${HEAD} void main(){ vec3 V = unit(cameraPosition - vW), N = unit(${flat ? 'cross(dFdx(vW), dFdy(vW))' : 'vN'}); if (dot(N, V) < 0.) N = -N; vec3 R = reflect(-V, N); float f = 1. - max(0., dot(N, V)), a = 1.; vec3 c = vec3(0.); ${frag} gl_FragColor = vec4(screen(c), a * uO); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -3;
  return { mesh, U, dispose() { geo.dispose(); mat.dispose(); } };
}
