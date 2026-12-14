import * as THREE from 'three';
import { LAND_MASK_B64 } from './land-mask';
import { particlesVert } from './shaders/particles.vert';
import { particlesFrag } from './shaders/particles.frag';

export const GLOBE_R = 1.55;
export const N = 26000;
export const LINE_HALF = 2.8;
const rad = (d: number) => (d * Math.PI) / 180;

let mask: Uint8Array | null = null;
export function isLand(lat: number, lon: number) {
  mask ??= Uint8Array.from(atob(LAND_MASK_B64), (c) => c.charCodeAt(0));
  const j = Math.min(179, Math.max(0, Math.floor(90 - lat)));
  const i = ((Math.floor(lon + 180) % 360) + 360) % 360;
  const k = j * 360 + i;
  return (mask[k >> 3] >> (k & 7)) & 1;
}

export const onSphere = (lat: number, lon: number, r = GLOBE_R): [number, number, number] => [
  r * Math.cos(rad(lat)) * Math.sin(rad(lon)),
  r * Math.sin(rad(lat)),
  r * Math.cos(rad(lat)) * Math.cos(rad(lon)),
];

/**
 * The five target shapes, ported from prototype v3 (globe = real coastlines), for `n` particles.
 * At n = 26000 the output (and the Math.random call order) is identical to the original N-only builder.
 */
export function buildTargets(n: number) {
  const P = [0, 1, 2, 3, 4].map(() => new Float32Array(n * 3));
  const rnd = new Float32Array(n), landA = new Float32Array(n);
  const GA = Math.PI * (3 - Math.sqrt(5));
  const COLS = n === 26000 ? 200 : Math.round(200 * Math.sqrt(n / 26000)), ROWS = Math.ceil(n / COLS);

  // shape 1: continents as dots, the rest of the budget spent on a graticule
  const pts: [number, number, number][] = [];
  const M = Math.max(120000, Math.ceil(n * 3.2));
  for (let i = 0; i < M && pts.length < n * 0.8; i++) {
    const y = 1 - (i / (M - 1)) * 2, lat = (Math.asin(y) * 180) / Math.PI, lon = (((i * GA * 180) / Math.PI) % 360) - 180;
    if (isLand(lat, lon)) pts.push([lat, lon, 1]);
  }
  while (pts.length < n) {
    const t = Math.random();
    if (Math.random() < 0.5) pts.push([Math.round((Math.random() * 160 - 80) / 20) * 20, t * 360 - 180, 0]);
    else pts.push([t * 170 - 85, Math.round((Math.random() * 360 - 180) / 30) * 30, 0]);
  }
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  pts.forEach(([lat, lon, l], i) => { P[1].set(onSphere(lat, lon), i * 3); landA[i] = l; });

  for (let i = 0; i < n; i++) {
    rnd[i] = Math.random();
    { const u = Math.random() * 2 - 1, th = Math.random() * 6.2832, r = 1.25 + 0.45 * Math.pow(Math.random(), 2.2), s = Math.sqrt(1 - u * u);
      P[0].set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3); }
    { const c = i % COLS, rw = Math.floor(i / COLS), x = (c / (COLS - 1) - 0.5) * 6.4, z = (rw / (ROWS - 1) - 0.5) * 4.4;
      const h = 1.05 * Math.exp(-((x - 0.7) ** 2 + (z + 0.2) ** 2) / 0.45) + 0.55 * Math.exp(-((x + 1.3) ** 2 + (z - 0.6) ** 2) / 0.3)
        + 0.32 * Math.exp(-((x - 1.9) ** 2 + (z - 1.0) ** 2) / 0.2) + 0.07 * Math.sin(3 * x) * Math.cos(4 * z) - 0.45;
      P[2].set([x, h, z], i * 3); }
    { const k = i % 52, r = 0.2 + k * 0.04, th = Math.random() * 6.2832; P[3].set([r * Math.cos(th), 0, r * Math.sin(th)], i * 3); }
    P[4].set([(i / (n - 1) - 0.5) * LINE_HALF * 2, (Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.012], i * 3);
  }
  return { P, rnd, landA };
}

/** Classic body geometry: N = 26000 particles, targets as vertex attributes. */
export function buildGeometry() {
  const { P, rnd, landA } = buildTargets(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P[0], 3));
  ['p0', 'p1', 'p2', 'p3', 'p4'].forEach((n, i) => geo.setAttribute(n, new THREE.BufferAttribute(P[i], 3)));
  geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  geo.setAttribute('aLand', new THREE.BufferAttribute(landA, 1));
  // opening sequence targets; filled by the engine from the rendered name (intro.ts) when it plays
  geo.setAttribute('aName', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aFrom', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aHero', new THREE.BufferAttribute(new Float32Array(N * 2), 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 8);
  return { geo, shell: P[0] };
}

export function buildMaterial() {
  const uniforms = {
    uP: { value: 0 }, uT: { value: 0 }, uSize: { value: 17 }, uPx: { value: 1 }, uAlpha: { value: 0.9 }, uAspect: { value: 1 },
    uRepel: { value: 1 }, uBeat: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 },
    uFocus: { value: 6.2 }, uDof: { value: 0.6 }, uRipX: { value: 0 }, uRipAge: { value: 9 },
    uColor: { value: new THREE.Color('#0E0E0E') }, uColor2: { value: new THREE.Color('#0E0E0E') },
    uPtr: { value: new THREE.Vector2(9, 9) }, uSun: { value: new THREE.Vector3(1, 0, 0) },
    uProj: { value: [0, 0, 0, 0, 0, 0] },
    uIntro: { value: 0 }, uGather: { value: 1 }, uShimmer: { value: 0 }, uNameSize: { value: 1 }, uLand: { value: 0 }, uNameZ: { value: 3.2 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: particlesVert, fragmentShader: particlesFrag,
    transparent: true, depthWrite: false, depthTest: false,
  });
  return { material, uniforms };
}
