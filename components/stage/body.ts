/**
 * The particle body: one seam between the engine and how the particles are moved.
 * classic: today's vertex-shader path (targets as attributes, motion computed per vertex); step() is a no-op.
 * sim: GPU ping-pong simulation (components/stage/sim). The engine only ever sees this interface, and both
 * bodies expose the same frozen uniform names, so engine.ts keeps writing `body.uniforms.*`.
 */
import * as THREE from 'three';
import type { EngineKind } from './bridge';
import { buildGeometry, buildMaterial, N } from './organism';
import { STILLS, still } from './living-still';

/** Stage C: sim is default; ?engine=classic or software/unsupported GL falls back automatically. */
export const DEFAULT_ENGINE: EngineKind = 'sim';

export interface FrameStep { dt: number; real: number; t: number; reduced: boolean; introRunning: boolean; additive: boolean }

export type FormSlot = 0 | 2 | 3 | 4;

export interface Body {
  kind: EngineKind;
  points: THREE.Points; geo: THREE.BufferGeometry; material: THREE.ShaderMaterial;
  uniforms: ReturnType<typeof buildMaterial>['uniforms'] & Record<string, THREE.IUniform>;
  capacity: number; count: number; tier: 0 | 1 | 2 | 3 | 4;
  /** p0 targets (the shell shape), for the constellation. */
  shell: Float32Array;
  /** Particle i sits at rank perm[i] of every form; the classic body has fixed shapes apart from the hero's. */
  perm?: Uint32Array;
  /** Show a form in a section (0 About, 2 Work, 3 Side, 4 Contact); null returns to the section's own shape. False: data needed. */
  setForm?(slot: FormSlot, id: string | null, data: Float32Array | null, instant: boolean): boolean;
  /** The simulation's own uniforms, for the living forms (living-drive.ts); absent on the classic body. */
  sim?: Record<string, THREE.IUniform>;
  /** Second resting place of each dot, for forms that carry one. */
  setOut?(data: Float32Array): void;
  /** Advance the body before render. classic: no-op. */
  step(renderer: THREE.WebGLRenderer, f: FrameStep): void;
  dispose(): void;
}

const SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/**
 * Decided once at startup, in order: URL ?engine, sessionStorage demotion, software renderer,
 * missing capabilities, DEFAULT_ENGINE. The software-renderer check is the one allowed UA-style exception.
 */
export function chooseEngine(renderer: THREE.WebGLRenderer): EngineKind {
  try {
    const q = new URLSearchParams(location.search).get('engine');
    if (q === 'classic' || q === 'sim') return q;
  } catch { /* no location */ }
  try { if (sessionStorage.getItem('engine') === 'classic') return 'classic'; } catch { /* storage blocked */ }
  const gl = renderer.getContext();
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    if (SOFTWARE_GL.test(name)) return 'classic';
  } catch { /* unknown renderer */ }
  try {
    if (!renderer.capabilities.isWebGL2) return 'classic';
    if (!gl.getExtension('EXT_color_buffer_float')) return 'classic';
    if ((gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) as number) < 4) return 'classic';
  } catch { return 'classic'; }
  return DEFAULT_ENGINE;
}

/** Wraps organism.buildGeometry / buildMaterial unchanged. */
export function createClassicBody(): Body {
  const { geo, shell } = buildGeometry();
  const { material, uniforms } = buildMaterial();
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  // the one form this body can take is the hero's network; every other section keeps its fixed shape
  const net = new Float32Array(N * 4), attr = new THREE.BufferAttribute(net, 4), U = uniforms as Body['uniforms'];
  let has = '';
  geo.setAttribute('aNet', attr); U.uNet = { value: 0 };
  return {
    kind: 'classic', points, geo, material, uniforms: U,
    capacity: N, count: N, tier: 0, shell, perm: Uint32Array.from({ length: N }, (_, i) => i),
    setForm(slot, id, data) {
      if (slot !== 0) return true;
      // the network, and a still of each living hero form; the others keep the shell
      const takes = !!id && (id === 'network' || STILLS.has(id));
      if (takes && data) { net.set(id === 'network' ? data : still(id, data)); attr.needsUpdate = true; has = id; }
      if (takes && has !== id) return false;
      U.uNet.value = takes ? 1 : 0;
      return true;
    },
    step() { /* the vertex shader does everything */ },
    dispose() { geo.dispose(); material.dispose(); },
  };
}
