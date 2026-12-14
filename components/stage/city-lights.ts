/**
 * Population-weighted night-side city lights from Natural Earth 1:50m Populated Places (Public Domain).
 * Visible strictly on the night side (computed from the real subsolar vector) and front hemisphere.
 */
import * as THREE from 'three';
import citiesDoc from '@/content/data/cities.json';
import { GLOBE_R, onSphere } from './organism';

const lightsVert = /* glsl */ `
attribute float aPop;
uniform vec3 uSun;
uniform vec3 uCenter;
uniform float uR;
uniform float uPx;
uniform float uT;
uniform float uReduced;
varying float vA;
varying float vPop;

vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }

float hemisphere(vec3 mvPos) {
  vec3 rel = mvPos - uCenter;
  float r = max(length(rel), 1e-4);
  vec3 n = rel / r;
  vec3 toCam = -uCenter / max(length(uCenter), 1e-4);
  float facing = dot(n, toCam);
  float lim = -sqrt(max(0., 1. - (uR * uR) / (r * r)));
  return smoothstep(lim - .02, lim + .12, facing);
}

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vec3 nLocal = safeNormalize(position);
  float night = 1. - smoothstep(-.14, .14, dot(nLocal, safeNormalize(uSun)));
  float shimmer = uReduced > .5 ? 1. : .88 + .12 * sin(uT * 1.4 + aPop * 19. + position.x * 7.);
  vA = hemisphere(mv.xyz) * night * shimmer;
  vPop = aPop;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((1.3 + 2.3 * aPop) * uPx / max(-mv.z * 0.22, 0.5), 1.0, 5.0);
}
`;

const lightsFrag = /* glsl */ `
uniform float uOpacity;
varying float vA;
varying float vPop;

void main() {
  float d = length(gl_PointCoord - .5);
  float mask = 1. - smoothstep(.2, .5, d);
  float alpha = uOpacity * vA * mask * (.3 + .7 * vPop);
  if (alpha < .008) discard;
  vec3 col = mix(vec3(1., .78, .44), vec3(1., .95, .82), vPop);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createCityLights(parent: THREE.Object3D) {
  const rows = citiesDoc.cities;
  const n = rows.length;
  const pos = new Float32Array(n * 3);
  const pop = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [lat, lon, p] = rows[i];
    const [x, y, z] = onSphere(lat, lon, GLOBE_R * 1.002);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    pop[i] = Math.max(0.15, Math.min(1, (Math.log10(Math.max(1000, p)) - 4.0) / 3.5));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aPop', new THREE.BufferAttribute(pop, 1));

  const uniforms = {
    uSun: { value: new THREE.Vector3(1, 0, 0) },
    uCenter: { value: new THREE.Vector3() },
    uR: { value: GLOBE_R },
    uPx: { value: 1 },
    uT: { value: 0 },
    uReduced: { value: 0 },
    uOpacity: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: lightsVert,
    fragmentShader: lightsFrag,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;
  parent.add(points);

  function update(w1: number, sun: THREE.Vector3, centerView: THREE.Vector3, radius: number, px: number, t: number, reduced: boolean, enabled: boolean) {
    points.visible = enabled && w1 > 0.002;
    if (!points.visible) return;
    uniforms.uSun.value.copy(sun);
    uniforms.uCenter.value.copy(centerView);
    uniforms.uR.value = radius;
    uniforms.uPx.value = px;
    uniforms.uT.value = t;
    uniforms.uReduced.value = reduced ? 1 : 0;
    uniforms.uOpacity.value = w1 * w1 * 0.85;
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
    parent.remove(points);
  }

  return { update, dispose };
}
