/**
 * Phase 4 P1: Real boids flock layer (`swarm` verb).
 * Drives analyst lanes in Aegis: credit (UPS/VOD/CMCSA), order-flow bursts in Apex Arena,
 * paired cross-rail packets in Kodu, and general orbital boids when `grammar.level.swarm > 0`.
 */
import * as THREE from 'three';

export const SWARM_N = 320;

export interface SwarmFrameArgs {
  dt: number;
  t: number;
  level: number;
  proj: number;
  room: number;
  px: number;
  reduced: boolean;
  enabled: boolean;
  pxScale: number;
  burst?: number;
  creditAsOf?: number;
  paletteAccentA?: readonly [number, number, number];
  paletteAccentB?: readonly [number, number, number];
}

const swarmVert = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
uniform float uPx;
uniform float uYScale;
varying vec3 vColor;

void main() {
  vec3 p = vec3(position.x, position.y * uYScale, position.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vColor = aColor;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uPx / max(-mv.z * 0.22, 0.5), 1.4, 8.5);
}
`;

const swarmFrag = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float core = 1.0 - smoothstep(0.06, 0.24, d);
  float halo = (1.0 - smoothstep(0.16, 0.5, d)) * 0.48;
  float alpha = uOpacity * (core + halo);
  if (alpha < 0.01) discard;
  vec3 col = mix(vColor, vec3(1.0), core * 0.35);
  gl_FragColor = vec4(col, alpha);
}
`;

const LANE_Z = [-0.68, 0.0, 0.68];
const LANE_COLORS: readonly [number, number, number][] = [
  [0.27, 0.88, 0.74], // UPS: teal
  [1.0, 0.72, 0.30],  // VOD: amber
  [1.0, 0.42, 0.35],  // CMCSA: coral
];

export function createSwarm(parent: THREE.Object3D) {
  const pos = new Float32Array(SWARM_N * 3);
  const vel = new Float32Array(SWARM_N * 3);
  const col = new Float32Array(SWARM_N * 3);
  const size = new Float32Array(SWARM_N);
  const phase = new Float32Array(SWARM_N);

  for (let i = 0; i < SWARM_N; i++) {
    const a = (i / SWARM_N) * Math.PI * 2;
    const r = 0.6 + ((i * 37) % 100) / 100;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.1 + (((i * 19) % 100) / 100) * 0.35;
    pos[i * 3 + 2] = Math.sin(a) * r * 0.65;
    vel[i * 3] = -Math.sin(a) * 0.6;
    vel[i * 3 + 1] = 0;
    vel[i * 3 + 2] = Math.cos(a) * 0.4;
    size[i] = 2.6 + ((i * 29) % 10) * 0.24;
    phase[i] = (i * 0.6180339887) % 1;
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(col, 3);
  const sizeAttr = new THREE.BufferAttribute(size, 1);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aSize', sizeAttr);

  const uniforms = {
    uPx: { value: 1 },
    uYScale: { value: 1 },
    uOpacity: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: swarmVert,
    fragmentShader: swarmFrag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  parent.add(pts);

  function snapStatic(proj: number, creditAsOf: number, accentA: readonly [number, number, number], accentB: readonly [number, number, number]) {
    for (let i = 0; i < SWARM_N; i++) {
      const i3 = i * 3;
      const ph = phase[i];
      if (proj === 5) {
        const lane = i % 3;
        const maxX = -1.9 + (Math.max(1, Math.min(8, creditAsOf)) / 8) * 3.4;
        pos[i3] = -1.95 + ph * (maxX + 1.95);
        pos[i3 + 1] = 0.08 + Math.sin(ph * 12.0 + lane) * 0.11;
        pos[i3 + 2] = LANE_Z[lane] + (Math.cos(ph * 17.0 + i) * 0.09);
        col[i3] = LANE_COLORS[lane][0]; col[i3 + 1] = LANE_COLORS[lane][1]; col[i3 + 2] = LANE_COLORS[lane][2];
      } else if (proj === 1) {
        const side = i % 2 === 0 ? -1 : 1;
        pos[i3] = side * (0.14 + ph * 1.35);
        pos[i3 + 1] = -0.15 + ph * 0.55;
        pos[i3 + 2] = (Math.sin(i * 1.7) * 0.95);
        const c = side < 0 ? accentA : accentB;
        col[i3] = c[0]; col[i3 + 1] = c[1]; col[i3 + 2] = c[2];
      } else if (proj === 4) {
        const dir = i % 2 === 0 ? 1 : -1;
        const u = ph * 2 - 1;
        pos[i3] = Math.sin(i * 2.3) * 1.45;
        pos[i3 + 1] = 0.02 + (1 - u * u) * 0.52;
        pos[i3 + 2] = dir * u * 0.85;
        const c = dir > 0 ? accentA : accentB;
        col[i3] = c[0]; col[i3 + 1] = c[1]; col[i3 + 2] = c[2];
      } else {
        const a = ph * Math.PI * 2;
        const r = 0.55 + ((i * 17) % 100) / 100 * 1.25;
        pos[i3] = Math.cos(a) * r;
        pos[i3 + 1] = 0.06 + Math.sin(a * 3.0) * 0.24;
        pos[i3 + 2] = Math.sin(a) * r * 0.68;
        const c = i % 3 === 0 ? accentB : accentA;
        col[i3] = c[0]; col[i3 + 1] = c[1]; col[i3 + 2] = c[2];
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  function update(args: SwarmFrameArgs) {
    const level = Math.max(0, Math.min(1, args.level));
    const accentA = args.paletteAccentA ?? [0.27, 0.88, 0.74];
    const accentB = args.paletteAccentB ?? [1.0, 0.35, 0.27];
    if (!args.enabled || level <= 0.01) {
      pts.visible = false;
      return;
    }
    pts.visible = true;
    uniforms.uPx.value = args.pxScale;
    uniforms.uYScale.value = 1 - 0.35 * args.room;
    uniforms.uOpacity.value = level * 0.92;

    const creditAsOf = args.creditAsOf ?? 8;
    if (args.reduced) {
      snapStatic(args.proj, creditAsOf, accentA, accentB);
      return;
    }

    const dtStep = Math.min(args.dt, 0.033) * (1 - 0.82 * args.room);
    const burst = args.burst ?? 0;
    const t = args.t;
    const speedBoost = 1 + burst * 1.8;

    for (let i = 0; i < SWARM_N; i++) {
      const i3 = i * 3;
      let x = pos[i3], y = pos[i3 + 1], z = pos[i3 + 2];
      let vx = vel[i3], vy = vel[i3 + 1], vz = vel[i3 + 2];

      let gx = 0, gy = 0.18, gz = 0;
      if (args.proj === 5) {
        // Three parallel analyst corridors streaming archive -> kernel -> 9 verifier rings
        const lane = i % 3;
        const minX = -1.95;
        const maxX = 1.65;
        const laneFrac = (Math.max(1, Math.min(8, creditAsOf)) / 8);
        const activeSpan = minX + laneFrac * (maxX - minX);
        if (x > activeSpan || x < -2.25) {
          x = minX - (phase[i] * 0.15);
          y = 0.08 + (Math.sin(i * 3.1) * 0.08);
          z = LANE_Z[lane] + Math.cos(i * 2.7) * 0.08;
        }
        gx = 1.45 * speedBoost;
        gy = (0.14 + 0.09 * Math.sin(t * 2.0 + phase[i] * 6.28 + lane) - y) * 3.2;
        gz = (LANE_Z[lane] - z) * 4.5;
        col[i3] = LANE_COLORS[lane][0];
        col[i3 + 1] = LANE_COLORS[lane][1];
        col[i3 + 2] = LANE_COLORS[lane][2];
      } else if (args.proj === 1) {
        // Order-book bid/ask liquidity particles darting toward and along the mid-price canyon
        const side = i % 2 === 0 ? -1 : 1;
        const targetX = side * (0.12 + 1.1 * (0.5 + 0.5 * Math.sin(t * 1.2 + phase[i] * 6.28)));
        const targetZ = Math.sin(t * 0.9 + phase[i] * 9.0) * 1.05;
        gx = (targetX - x) * (2.6 + burst * 4.0) - side * burst * 1.6;
        gy = (-0.08 + Math.abs(x) * 0.28 - y) * 3.0;
        gz = (targetZ - z) * 2.4;
        const c = side < 0 ? accentA : accentB;
        col[i3] = c[0]; col[i3 + 1] = c[1]; col[i3 + 2] = c[2];
      } else if (args.proj === 4) {
        // Kodu twin-rail balanced liquidity packets crossing the parabolic arch
        const dir = i % 2 === 0 ? 1 : -1;
        const u = ((phase[i] + t * (0.28 + burst * 0.45)) % 1) * 2 - 1;
        const targetX = Math.sin(phase[i] * 14.0) * 1.45 + Math.cos(t + i) * 0.08;
        const targetZ = dir * u * 0.88;
        const targetY = -0.05 + (1 - u * u) * 0.58;
        gx = (targetX - x) * 4.2;
        gy = (targetY - y) * 4.8;
        gz = (targetZ - z) * 5.0;
        const c = dir > 0 ? accentA : accentB;
        col[i3] = c[0]; col[i3 + 1] = c[1]; col[i3 + 2] = c[2];
      } else {
        // Orbital boids stream around active Work peaks
        const ang = phase[i] * 6.28318 + t * 0.48;
        const r = 0.65 + (i % 7) * 0.19;
        const targetX = Math.cos(ang) * r + args.px * 0.3;
        const targetZ = Math.sin(ang) * r * 0.72;
        const targetY = 0.06 + 0.25 * Math.sin(ang * 2.0 + t * 0.7);
        gx = (targetX - x) * 2.8;
        gy = (targetY - y) * 3.0;
        gz = (targetZ - z) * 2.8;
        const c = i % 3 === 0 ? accentB : accentA;
        col[i3] = c[0]; col[i3 + 1] = c[1]; col[i3 + 2] = c[2];
      }

      // Lightweight local separation (4 sampled peers per particle -> O(N) total)
      let sx = 0, sy = 0, sz = 0;
      for (let k = 1; k <= 4; k++) {
        const j = ((i + k * 41) % SWARM_N) * 3;
        const dx = x - pos[j], dy = y - pos[j + 1], dz = z - pos[j + 2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 1e-5 && d2 < 0.06) {
          const push = (0.06 - d2) * 18.0;
          sx += dx * push; sy += dy * push; sz += dz * push;
        }
      }

      vx = (vx + (gx + sx) * dtStep) * 0.90;
      vy = (vy + (gy + sy) * dtStep) * 0.90;
      vz = (vz + (gz + sz) * dtStep) * 0.90;
      // Soft speed clamp so boids stay fluid
      const sp = Math.hypot(vx, vy, vz);
      if (sp > 2.4 * speedBoost) {
        const s = (2.4 * speedBoost) / sp;
        vx *= s; vy *= s; vz *= s;
      }

      x = Math.max(-2.3, Math.min(2.3, x + vx * dtStep));
      y = Math.max(-0.4, Math.min(0.9, y + vy * dtStep));
      z = Math.max(-1.45, Math.min(1.45, z + vz * dtStep));

      pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z;
      vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
    parent.remove(pts);
  }

  return { update, dispose };
}
