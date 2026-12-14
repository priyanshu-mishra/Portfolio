import type * as THREE from 'three';
import type { createCameraRig } from '../camera';

export type CameraRigApi = ReturnType<typeof createCameraRig>;

export interface DirectorCtx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement; cam: CameraRigApi; setViewCamera(c: THREE.Camera | null): void;
}

/** Director mode (dev only, `?director`). P0 stub: does nothing. P3 implements. */
export function mountDirector(ctx: DirectorCtx): () => void {
  void ctx;
  return () => {};
}
