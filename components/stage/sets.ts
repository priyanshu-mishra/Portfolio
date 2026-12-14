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
  colors?: Float32Array;
}

export type WorkDistrictId = 0 | 1 | 2 | 3 | 4 | 5;

export interface DistrictFrameArgs {
  dt: number;
  real: number;
  t: number;
  w2: number;
  room: number;
  px: number;
  py: number;
  reduced: boolean;
  enabled: boolean;
}
