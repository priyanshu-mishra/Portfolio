import * as THREE from 'three';
import { buildTargets } from '../organism';

export interface SimTargets {
  /** Particle count = side * side. */
  n: number; side: number;
  /** p0..p4 as RGBA32F textures, one texel per particle. w: p0 = aR, p1 = p4.x (the render shader needs it), others 0. */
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
  for (let k = 0; k < 5; k++) {
    const src = P[k], data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const j = perm[i] * 3, o = i * 4;
      data[o] = src[j]; data[o + 1] = src[j + 1]; data[o + 2] = src[j + 2];
      if (k === 0) data[o + 3] = rnd[perm[i]];
      else if (k === 1) data[o + 3] = P[4][j];
    }
    const t = new THREE.DataTexture(data, side, side, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
    tex.push(t);
  }
  const shell = new Float32Array(n * 3), aR = new Float32Array(n), aLand = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = perm[i];
    shell[i * 3] = P[0][j * 3]; shell[i * 3 + 1] = P[0][j * 3 + 1]; shell[i * 3 + 2] = P[0][j * 3 + 2];
    aR[i] = rnd[j]; aLand[i] = landA[j];
  }
  return { n, side, tex, shell, aR, aLand, msBuild: t1 - t0, msPack: performance.now() - t1 };
}
