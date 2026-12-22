import * as THREE from 'three';
import { buildTargets } from '../organism';
import { arrange } from '../forms';

export function formTexture(data: Float32Array, side: number) {
  const t = new THREE.DataTexture(data as Float32Array<ArrayBuffer>, side, side, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
  return t;
}

export interface SimTargets {
  /** Particle count = side * side. */
  n: number; side: number;
  /** Particle i sits at rank perm[i] of every form (forms.ts, arrange). */
  perm: Uint32Array;
  /** p0..p4 as RGBA32F textures, one texel per particle; w is the tone (land or not, on the globe). */
  tex: THREE.DataTexture[];
  /** p0 positions in particle order, for the constellation. */
  shell: Float32Array;
  aR: Float32Array; aLand: Float32Array;
  msBuild: number; msPack: number;
}

/**
 * buildTargets(n) lays the Work terrain and the contact line out in index order, so the first n particles
 * are not an even subset of them. One random permutation, applied to every shape and to aR / aLand together,
 * makes any prefix an even subset (a tier change is then just a draw range) while each particle keeps its
 * identity across the five shapes, so the morph pairs are unchanged.
 */
export function createTargets(side: number): SimTargets {
  const n = side * side;
  const t0 = performance.now();
  const { P, rnd, landA } = buildTargets(n);
  const t1 = performance.now();

  const perm = new Uint32Array(n);
  for (let i = 0; i < n; i++) perm[i] = i;
  for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const v = perm[i]; perm[i] = perm[j]; perm[j] = v; }

  const tex: THREE.DataTexture[] = [];
  const shell = new Float32Array(n * 3), aR = new Float32Array(n), aLand = new Float32Array(n);
  for (let k = 0; k < 5; k++) {
    const src = P[k], data = new Float32Array(n * 4), order = arrange(src, 3);
    for (let i = 0; i < n; i++) {
      const r = order[perm[i]], j = r * 3, o = i * 4;
      data[o] = src[j]; data[o + 1] = src[j + 1]; data[o + 2] = src[j + 2];
      if (k === 0) { aR[i] = rnd[r]; shell[i * 3] = src[j]; shell[i * 3 + 1] = src[j + 1]; shell[i * 3 + 2] = src[j + 2]; }
      else if (k === 1) data[o + 3] = aLand[i] = landA[r];
      else if (k === 2) data[o + 3] = Math.min(1, Math.max(0, (src[j + 1] + 0.35) / 0.9));
      else if (k === 3) data[o + 3] = Math.min(1, Math.max(0, (Math.hypot(src[j], src[j + 2]) - 0.3) / 1.8));
    }
    tex.push(formTexture(data, side));
  }
  return { n, side, perm, tex, shell, aR, aLand, msBuild: t1 - t0, msPack: performance.now() - t1 };
}
