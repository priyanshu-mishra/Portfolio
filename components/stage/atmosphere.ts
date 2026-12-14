/**
 * Globe Rayleigh-scattering atmospheric rim shell (Phase 3 P2).
 * Evaluates solar terminator in local globe space (matching particles.vert.ts)
 * and renders a soft limb halo when w1 > 0.002.
 */
import * as THREE from 'three';
import { GLOBE_R } from './organism';

const atmoVert = /* glsl */ `
varying vec3 vLocalN;
varying vec3 vViewN;
varying vec3 vViewPos;

vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }

void main() {
  vLocalN = safeNormalize(position);
  vViewN = safeNormalize(normalMatrix * vLocalN);
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const atmoFrag = /* glsl */ `
uniform vec3 uSun;
uniform float uOpacity;
varying vec3 vLocalN;
varying vec3 vViewN;
varying vec3 vViewPos;

vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }

void main() {
  vec3 vDir = safeNormalize(-vViewPos);
  float ndv = clamp(dot(safeNormalize(vViewN), vDir), 0., 1.);
  // Peak right inside the outer limb edge without washing out the disc interior
  float rim = smoothstep(.05, .62, 1. - ndv) * smoothstep(0., .28, ndv);
  float sun = dot(safeNormalize(vLocalN), safeNormalize(uSun));
  float day = smoothstep(-.2, .35, sun);
  float twi = exp(-sun * sun * 18.);
  vec3 dayCol = vec3(.43, .67, 1.);
  vec3 twiCol = vec3(1., .61, .42);
  vec3 nightCol = vec3(.14, .22, .38);
  vec3 col = mix(nightCol, dayCol, day) + twiCol * twi * .45;
  float alpha = uOpacity * rim * (.14 + .72 * day + .35 * twi);
  if (alpha < .004) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

export function createAtmosphere(parent: THREE.Object3D) {
  const geo = new THREE.SphereGeometry(GLOBE_R * 1.075, 48, 36);
  const uniforms = {
    uSun: { value: new THREE.Vector3(1, 0, 0) },
    uOpacity: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: atmoVert,
    fragmentShader: atmoFrag,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  parent.add(mesh);

  function update(w1: number, sun: THREE.Vector3, enabled: boolean) {
    mesh.visible = enabled && w1 > 0.002;
    if (!mesh.visible) return;
    uniforms.uSun.value.copy(sun);
    uniforms.uOpacity.value = w1 * w1 * 0.55;
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
    parent.remove(mesh);
  }

  return { update, dispose };
}
