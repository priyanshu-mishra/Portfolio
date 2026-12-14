import type * as THREE from 'three';
import type { Body } from '../body';

/** GPU simulation body. P0 stub: returns null, so the engine falls back to classic. P1 implements. */
export function createSimBody(renderer: THREE.WebGLRenderer): Body | null {
  void renderer;
  return null;
}
