/**
 * Phase 4 P1: Animated 3D hairline lineage & bridge connections (`links` verb).
 * Single THREE.LineSegments draw call with per-segment travelling luminous pulses.
 */
import * as THREE from 'three';

export const MAX_LINK_SEGMENTS = 360;

export interface LinkSegment {
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  col: readonly [number, number, number];
  seed?: number;
}

const linksVert = /* glsl */ `
attribute vec3 aColor;
attribute float aPhase;
attribute float aSeed;
uniform float uYScale;
varying vec3 vColor;
varying float vPhase;
varying float vSeed;

void main() {
  vec3 p = vec3(position.x, position.y * uYScale, position.z);
  vColor = aColor;
  vPhase = aPhase;
  vSeed = aSeed;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const linksFrag = /* glsl */ `
uniform float uT;
uniform float uOpacity;
uniform float uReduced;
varying vec3 vColor;
varying float vPhase;
varying float vSeed;

void main() {
  float travel = uReduced > 0.5 ? fract(vSeed) : fract(vSeed + uT * 0.65);
  float dist = abs(vPhase - travel);
  dist = min(dist, 1.0 - dist);
  float pulse = 1.0 - smoothstep(0.0, 0.18, dist);
  float alpha = uOpacity * (0.20 + 0.72 * pulse);
  if (alpha < 0.01) discard;
  vec3 col = vColor * (0.72 + 0.85 * pulse);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createLinks(parent: THREE.Object3D) {
  const maxVerts = MAX_LINK_SEGMENTS * 2;
  const pos = new Float32Array(maxVerts * 3);
  const col = new Float32Array(maxVerts * 3);
  const phase = new Float32Array(maxVerts);
  const seed = new Float32Array(maxVerts);

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(col, 3);
  const phaseAttr = new THREE.BufferAttribute(phase, 1);
  const seedAttr = new THREE.BufferAttribute(seed, 1);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aPhase', phaseAttr);
  geo.setAttribute('aSeed', seedAttr);
  geo.setDrawRange(0, 0);

  const uniforms = {
    uT: { value: 0 },
    uOpacity: { value: 0 },
    uYScale: { value: 1 },
    uReduced: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: linksVert,
    fragmentShader: linksFrag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  parent.add(lines);

  let segCount = 0;

  function setSegments(segs: readonly LinkSegment[]) {
    const n = Math.min(segs.length, MAX_LINK_SEGMENTS);
    segCount = n;
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const v0 = i * 2, v1 = v0 + 1;
      pos[v0 * 3] = s.a[0]; pos[v0 * 3 + 1] = s.a[1]; pos[v0 * 3 + 2] = s.a[2];
      pos[v1 * 3] = s.b[0]; pos[v1 * 3 + 1] = s.b[1]; pos[v1 * 3 + 2] = s.b[2];
      col[v0 * 3] = s.col[0]; col[v0 * 3 + 1] = s.col[1]; col[v0 * 3 + 2] = s.col[2];
      col[v1 * 3] = s.col[0]; col[v1 * 3 + 1] = s.col[1]; col[v1 * 3 + 2] = s.col[2];
      phase[v0] = 0;
      phase[v1] = 1;
      const sd = s.seed ?? ((i * 0.6180339887) % 1);
      seed[v0] = sd;
      seed[v1] = sd;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    phaseAttr.needsUpdate = true;
    seedAttr.needsUpdate = true;
    geo.setDrawRange(0, n * 2);
  }

  function update(t: number, opacity: number, reduced: boolean, room: number) {
    const a = Math.max(0, Math.min(1, opacity));
    lines.visible = a > 0.01 && segCount > 0;
    if (!lines.visible) return;
    uniforms.uT.value = reduced || room > 0.5 ? 0 : t;
    uniforms.uOpacity.value = a;
    uniforms.uYScale.value = 1 - 0.35 * room;
    uniforms.uReduced.value = reduced ? 1 : 0;
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
    parent.remove(lines);
  }

  return { setSegments, update, dispose };
}
