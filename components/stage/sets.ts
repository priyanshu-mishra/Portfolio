/**
 * Shared Stage Set & Depth Contracts (Phase 3 P0).
 */

export type SetId = 'about' | 'path' | 'work' | 'side' | 'contact';

export interface DepthReliefSpec {
  width: number;
  height: number;
  depth: Uint8Array;
  luma?: Float32Array;
}

export interface DepthSampleResult {
  positions: Float32Array;
  luma: Float32Array;
}
