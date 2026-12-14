/**
 * Shot 3: Great-circle flight comets & real `trails` verb (Phase 3 P3).
 * Draws a travelling comet head with a fading contrail between `live.cityFrom` and `live.city`
 * during `flyTo()` flights, and responds directly to `setVerb('trails', level)`.
 */
import * as THREE from 'three';
import { PLACES } from '@/content/path';
import { grammar, live } from './bridge';
import { GLOBE_R, onSphere } from './organism';

const TRAIL_N = 64;

const trailVert = /* glsl */ `
attribute float aHead;
uniform vec3 uCenter;
uniform float uR;
uniform float uPx;
varying float vA;
varying float vHead;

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
  vA = hemisphere(mv.xyz);
  vHead = aHead;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((1.6 + 4.8 * aHead * aHead) * uPx / max(-mv.z * 0.22, 0.5), 1.0, 9.0);
}
`;

const trailFrag = /* glsl */ `
uniform float uOpacity;
uniform vec3 uColFrom;
uniform vec3 uColTo;
varying float vA;
varying float vHead;

void main() {
  float d = length(gl_PointCoord - .5);
  float mask = 1. - smoothstep(.18, .5, d);
  float alpha = uOpacity * vA * mask * (.18 + .82 * vHead * vHead);
  if (alpha < .008) discard;
  vec3 tint = mix(uColFrom, uColTo, smoothstep(0.15, 0.85, vHead));
  vec3 col = mix(tint, vec3(1., .98, .92), pow(vHead, 1.5) * 0.55);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createTrails(parent: THREE.Object3D) {
  const posArr = new Float32Array(TRAIL_N * 3);
  const headArr = new Float32Array(TRAIL_N);
  for (let i = 0; i < TRAIL_N; i++) headArr[i] = 1 - i / (TRAIL_N - 1);

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posArr, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aHead', new THREE.BufferAttribute(headArr, 1));

  const uniforms = {
    uCenter: { value: new THREE.Vector3() },
    uR: { value: GLOBE_R },
    uPx: { value: 1 },
    uOpacity: { value: 0 },
    uColFrom: { value: new THREE.Color('#9DB8FF') },
    uColTo: { value: new THREE.Color('#FFFFFF') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: trailVert,
    fragmentShader: trailFrag,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;
  parent.add(points);

  const fromV = new THREE.Vector3();
  const toV = new THREE.Vector3();
  const cur = new THREE.Vector3();

  function update(w1: number, centerView: THREE.Vector3, radius: number, px: number, t: number, reduced: boolean, enabled: boolean) {
    const verbLvl = grammar.level.trails;
    const transit = live.transit;
    const hasFlight = live.city !== live.cityFrom && transit > 0.015;
    if (!enabled || reduced || w1 <= 0.002 || (!hasFlight && verbLvl <= 0.01)) {
      points.visible = false;
      return;
    }

    const fromPlace = PLACES[hasFlight ? live.cityFrom : (live.city === 0 ? 4 : 0)] ?? PLACES[0];
    const toPlace = PLACES[live.city] ?? PLACES[0];
    fromV.set(...onSphere(fromPlace.lat, fromPlace.lon, GLOBE_R));
    toV.set(...onSphere(toPlace.lat, toPlace.lon, GLOBE_R));

    const lift = 0.22 + 0.14 * live.haul;
    const progress = hasFlight ? 1 - transit : (t * 0.42) % 1;
    const tailLen = 0.28 + 0.24 * Math.max(live.haul, verbLvl);

    for (let i = 0; i < TRAIL_N; i++) {
      const f = i / (TRAIL_N - 1);
      const u = Math.max(0, Math.min(1, progress - f * tailLen));
      cur.copy(fromV).lerp(toV, u);
      const len = Math.max(cur.length(), 1e-4);
      cur.multiplyScalar((GLOBE_R * (1 + lift * Math.sin(Math.PI * u))) / len);
      posArr[i * 3] = cur.x;
      posArr[i * 3 + 1] = cur.y;
      posArr[i * 3 + 2] = cur.z;
    }
    posAttr.needsUpdate = true;

    const flightFade = hasFlight ? Math.sin(Math.PI * Math.min(1, transit)) : 0;
    const strength = Math.max(flightFade, verbLvl * 0.85);
    points.visible = strength > 0.01;
    uniforms.uCenter.value.copy(centerView);
    uniforms.uR.value = radius;
    uniforms.uPx.value = px;
    uniforms.uOpacity.value = w1 * w1 * strength;
    uniforms.uColFrom.value.set(fromPlace.flag[0]);
    uniforms.uColTo.value.set(toPlace.flag[2]);
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
    parent.remove(points);
  }

  return { update, dispose };
}
