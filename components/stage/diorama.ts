/**
 * Shot 4: City particle dioramas rising tangent to the active pin on arrival (Phase 3 P1).
 * Uses `loadDepthAsset('city-' + id)` when real photos are supplied, falling back cleanly
 * to `proceduralRelief('city', id)` through the same `sampleDepth()` contract.
 */
import * as THREE from 'three';
import { PLACES } from '@/content/path';
import { live } from './bridge';
import { loadDepthAsset, proceduralRelief, sampleDepth } from './depth';
import { GLOBE_R, onSphere } from './organism';

const D_COUNT = 4500;
const D_SCALE_XY = 0.28;
const D_HEIGHT = 0.26;

const dioramaVert = /* glsl */ `
attribute float aLuma;
attribute vec3 aColor;
uniform vec3 uCenter;
uniform float uR;
uniform float uRise;
uniform float uPx;
varying float vA;
varying float vLuma;
varying vec3 vColor;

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
  vec3 local = vec3(position.x, position.y, max(0., position.z) * uRise);
  vec4 mv = modelViewMatrix * vec4(local, 1.);
  vA = hemisphere(mv.xyz) * uRise;
  vLuma = aLuma;
  vColor = aColor;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((2.0 + 2.0 * aLuma) * uPx / max(-mv.z * 0.22, 0.5), 1.0, 5.8);
}
`;

const dioramaFrag = /* glsl */ `
uniform float uOpacity;
uniform vec3 uFlag0;
varying float vA;
varying float vLuma;
varying vec3 vColor;

void main() {
  float d = length(gl_PointCoord - .5);
  float mask = 1. - smoothstep(.28, .5, d);
  float alpha = uOpacity * vA * mask * (.48 + .52 * vLuma);
  if (alpha < .01) discard;
  vec3 tint = mix(vec3(.62, .75, 1.), vec3(1., .96, .88), vLuma);
  vec3 col = mix(vColor * 1.15, tint, .22);
  col = mix(col, uFlag0, .14 * (1. - vLuma));
  gl_FragColor = vec4(col, alpha);
}
`;

const plinthVert = /* glsl */ `
uniform vec3 uCenter;
uniform float uR;
varying vec2 vPos;
varying float vA;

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
  vPos = position.xy;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vA = hemisphere(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const plinthFrag = /* glsl */ `
uniform vec3 uFlag0;
uniform vec3 uFlag1;
uniform vec3 uFlag2;
uniform float uOpacity;
varying vec2 vPos;
varying float vA;

void main() {
  float ang = atan(vPos.y, vPos.x);
  float s = (ang + 3.14159265) / 6.2831853;
  vec3 col = s < 0.3333 ? uFlag0 : (s < 0.6666 ? uFlag1 : uFlag2);
  float alpha = uOpacity * vA * 0.52;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

export function createDiorama(parent: THREE.Object3D) {
  const group = new THREE.Group();
  parent.add(group);

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(D_COUNT * 3), 3);
  const lumaAttr = new THREE.BufferAttribute(new Float32Array(D_COUNT), 1);
  const colAttr = new THREE.BufferAttribute(new Float32Array(D_COUNT * 3), 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aLuma', lumaAttr);
  geo.setAttribute('aColor', colAttr);

  const uniforms = {
    uCenter: { value: new THREE.Vector3() },
    uR: { value: GLOBE_R },
    uRise: { value: 0 },
    uPx: { value: 1 },
    uOpacity: { value: 0 },
    uFlag0: { value: new THREE.Color('#FF9933') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: dioramaVert,
    fragmentShader: dioramaFrag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);

  const plinthGeo = new THREE.RingGeometry(0.245, 0.275, 64);
  const plinthU = {
    uCenter: { value: new THREE.Vector3() },
    uR: { value: GLOBE_R },
    uFlag0: { value: new THREE.Color('#FF9933') },
    uFlag1: { value: new THREE.Color('#FFFFFF') },
    uFlag2: { value: new THREE.Color('#138808') },
    uOpacity: { value: 0 },
  };
  const plinthMat = new THREE.ShaderMaterial({
    uniforms: plinthU,
    vertexShader: plinthVert,
    fragmentShader: plinthFrag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.z = 0.002;
  plinth.frustumCulled = false;
  group.add(plinth);

  const cache = new Map<string, { positions: Float32Array; luma: Float32Array; colors: Float32Array }>();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const normal = new THREE.Vector3();
  let lastCity = -1;
  let rise = 0;
  let disposed = false;

  function fallbackColors(luma: Float32Array) {
    const out = new Float32Array(luma.length * 3);
    for (let i = 0; i < luma.length; i++) {
      const l = luma[i];
      out[i * 3] = 0.62 + 0.38 * l;
      out[i * 3 + 1] = 0.72 + 0.24 * l;
      out[i * 3 + 2] = 1.0 - 0.12 * l;
    }
    return out;
  }

  function applySample(id: string) {
    let sample = cache.get(id);
    if (!sample) {
      const rel = proceduralRelief('city', id, 84, 84);
      const base = sampleDepth(null, rel.depth, rel.width, rel.height, D_COUNT, {
        scaleX: D_SCALE_XY, scaleY: D_SCALE_XY, depthScale: D_HEIGHT, jitter: 0.7, seed: `diorama:${id}`,
      });
      // Shift z so base sits at 0 and towers rise outward along +Z
      for (let i = 0; i < D_COUNT; i++) base.positions[i * 3 + 2] += D_HEIGHT * 0.5;
      sample = { positions: base.positions, luma: base.luma, colors: fallbackColors(base.luma) };
      cache.set(id, sample);
      loadDepthAsset(`city-${id}`).then((asset) => {
        if (!asset || disposed) return;
        const real = sampleDepth(asset.color, asset.depth, asset.width, asset.height, D_COUNT, {
          scaleX: D_SCALE_XY, scaleY: D_SCALE_XY, depthScale: D_HEIGHT, jitter: 0.55,
          minDepth: 0.14, depthPower: 1.25, preserveAspect: true, seed: `diorama-real:${id}`,
        });
        for (let i = 0; i < D_COUNT; i++) real.positions[i * 3 + 2] += D_HEIGHT * 0.5;
        const entry = {
          positions: real.positions,
          luma: real.luma,
          colors: real.colors ?? fallbackColors(real.luma),
        };
        cache.set(id, entry);
        if (PLACES[lastCity]?.id === id) {
          posAttr.copyArray(entry.positions).needsUpdate = true;
          lumaAttr.copyArray(entry.luma).needsUpdate = true;
          colAttr.copyArray(entry.colors).needsUpdate = true;
        }
      });
    }
    posAttr.copyArray(sample.positions).needsUpdate = true;
    lumaAttr.copyArray(sample.luma).needsUpdate = true;
    colAttr.copyArray(sample.colors).needsUpdate = true;
  }

  function update(w1: number, dt: number, centerView: THREE.Vector3, radius: number, px: number, reduced: boolean, enabled: boolean) {
    if (!enabled || w1 <= 0.002) {
      group.visible = false;
      rise = 0;
      return;
    }
    const cityIdx = live.city;
    const place = PLACES[cityIdx];
    if (!place) { group.visible = false; return; }
    if (cityIdx !== lastCity) {
      lastCity = cityIdx;
      const [x, y, z] = onSphere(place.lat, place.lon, GLOBE_R * 1.006);
      group.position.set(x, y, z);
      normal.set(x, y, z).normalize();
      group.quaternion.setFromUnitVectors(zAxis, normal);
      applySample(place.id);
      if (!reduced) rise = 0;
    }
    const want = w1 > 0.5 && live.transit < 0.35 ? 1 : 0;
    rise = reduced ? want : rise + (want - rise) * (1 - Math.exp(-3.2 * dt));
    group.visible = rise > 0.01;
    uniforms.uCenter.value.copy(centerView);
    uniforms.uR.value = radius;
    uniforms.uRise.value = rise;
    uniforms.uPx.value = px;
    uniforms.uOpacity.value = w1 * w1 * 0.72;
    uniforms.uFlag0.value.set(place.flag[0]);
    plinthU.uCenter.value.copy(centerView);
    plinthU.uR.value = radius;
    plinthU.uFlag0.value.set(place.flag[0]);
    plinthU.uFlag1.value.set(place.flag[1]);
    plinthU.uFlag2.value.set(place.flag[2]);
    plinthU.uOpacity.value = w1 * w1 * rise;
  }

  function dispose() {
    disposed = true;
    geo.dispose();
    mat.dispose();
    plinthGeo.dispose();
    plinthMat.dispose();
    parent.remove(group);
  }

  return { update, dispose };
}
