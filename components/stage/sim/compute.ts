import * as THREE from 'three';
import { simFrag } from './shaders/sim.frag';

export interface SimStep {
  /** Texture rows to simulate (a scissor, so a smaller tier costs less). */
  rows: number;
  dt: number; sub: number;
  /** Rows at or above this are written as target with zero velocity (all rows = 0, none = a huge number). */
  snapFrom: number;
  uP: number; uT: number;
  drift: number; melt: number;
  ev: THREE.Vector4[]; evT: THREE.Vector4[];
}

const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0., 1.); }`;

/**
 * The simulation pass: ping-pong between two RGBA32F MRT targets (attachment 0 = position, 1 = velocity)
 * with one fullscreen triangle per frame, limited to the rows in use by a scissor.
 */
export class SimCompute {
  readonly side: number;
  private rts: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private cur = 0;
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private mesh: THREE.Mesh;
  private geo = new THREE.BufferGeometry();
  readonly material: THREE.ShaderMaterial;

  constructor(private renderer: THREE.WebGLRenderer, side: number, targets: THREE.Texture[]) {
    this.side = side;
    const mk = () => new THREE.WebGLRenderTarget(side, side, {
      count: 2, type: THREE.FloatType, format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
    });
    this.rts = [mk(), mk()];
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const evs = () => [0, 1, 2, 3].map(() => new THREE.Vector4());
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT, fragmentShader: simFrag,
      uniforms: {
        uPos: { value: null }, uVel: { value: null },
        uT0: { value: targets[0] }, uT1: { value: targets[1] }, uT2: { value: targets[2] }, uT3: { value: targets[3] }, uT4: { value: targets[4] },
        uSide: { value: side }, uP: { value: 0 }, uT: { value: 0 }, uDt: { value: 1 / 60 }, uSub: { value: 1 },
        uN0: { value: targets[0] }, uN2: { value: targets[2] }, uN3: { value: targets[3] }, uN4: { value: targets[4] }, uMix: { value: [1, 1, 1, 1, 1] },
        uM: { value: [0, 0, 0, 0, 0] }, uMo: { value: [0, 0, 0, 0, 0] }, uStiff: { value: 12 },
        uHandle: { value: new THREE.Vector4(0, 0, 0, 0) }, uLimit: { value: -225 }, uFocal: { value: 0.5 }, uAper: { value: 0.25 }, uPress: { value: 0 }, uPick: { value: -1 }, uAlarm: { value: 0.52 }, uHead: { value: 0 }, uJolt: { value: 0 }, uClimb: { value: 0 }, uFeed: { value: 99 }, uStrand: { value: new THREE.Vector3(0, 3, -0.95) }, uUnrig: { value: new THREE.Matrix3() },
        uRow: { value: new THREE.Vector3(16, 16, 1) }, uReads: { value: new Array(28).fill(0) },
        uSim: { value: null }, uSeries: { value: null }, uBook: { value: null }, uOut: { value: null },
        uSnapFrom: { value: 0 }, uDrift: { value: 0 }, uMelt: { value: 0 },
        uEv: { value: evs() }, uEvT: { value: evs() },
      },
      blending: THREE.NoBlending, depthTest: false, depthWrite: false, transparent: false,
    });
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  /** The current position texture (attachment 0 of the target written last). */
  get position(): THREE.Texture { return this.rts[this.cur].textures[0]; }

  step(s: SimStep) {
    const src = this.rts[this.cur], dst = this.rts[1 - this.cur];
    const U = this.material.uniforms;
    U.uPos.value = src.textures[0]; U.uVel.value = src.textures[1];
    U.uP.value = s.uP; U.uT.value = s.uT; U.uDt.value = s.dt; U.uSub.value = s.sub;
    U.uSnapFrom.value = s.snapFrom; U.uDrift.value = s.drift; U.uMelt.value = s.melt;
    for (let i = 0; i < 4; i++) { (U.uEv.value as THREE.Vector4[])[i].copy(s.ev[i]); (U.uEvT.value as THREE.Vector4[])[i].copy(s.evT[i]); }
    dst.viewport.set(0, 0, this.side, this.side);
    dst.scissor.set(0, 0, this.side, Math.min(this.side, Math.max(1, s.rows)));
    dst.scissorTest = true;
    const r = this.renderer, prevRT = r.getRenderTarget(), prevAuto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(dst);
    r.render(this.scene, this.cam);
    r.setRenderTarget(prevRT);
    r.autoClear = prevAuto;
    this.cur = 1 - this.cur;
  }

  /** QA probe: reads the current positions (attachment 0, or 1 for velocities) of a block of texels. */
  read(x: number, y: number, w: number, h: number, attachment = 0): Float32Array {
    const buf = new Float32Array(w * h * 4);
    this.renderer.readRenderTargetPixels(this.rts[this.cur], x, y, w, h, buf, undefined, attachment);
    return buf;
  }

  dispose() {
    this.rts[0].dispose(); this.rts[1].dispose();
    this.geo.dispose(); this.material.dispose();
    this.scene.remove(this.mesh);
  }
}

/** EXT_disjoint_timer_query_webgl2: two sequential, never nested, timers (the sim pass; the rest of the frame). */
export class GpuTimer {
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private open: WebGLQuery | null = null;
  private pending: { q: WebGLQuery; kind: 0 | 1 }[] = [];
  /** Latest finished results in ms. */
  sim = 0; rest = 0;
  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as GpuTimer['ext'];
  }
  get available() { return !!this.ext; }
  begin(kind: 0 | 1) {
    if (!this.ext || this.open || this.pending.length > 6) return;
    const q = this.gl.createQuery();
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.open = q; this.kind = kind;
  }
  private kind: 0 | 1 = 0;
  end() {
    if (!this.ext || !this.open) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push({ q: this.open, kind: this.kind });
    this.open = null;
  }
  poll() {
    if (!this.ext) return;
    const gl = this.gl;
    const disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT) as boolean;
    while (this.pending.length) {
      const { q, kind } = this.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const ms = Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6;
      gl.deleteQuery(q); this.pending.shift();
      if (!disjoint && Number.isFinite(ms)) { if (kind === 0) this.sim = ms; else this.rest = ms; }
    }
  }
  dispose() {
    if (this.open && this.ext) this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    if (this.open) this.gl.deleteQuery(this.open);
    this.pending.forEach((p) => this.gl.deleteQuery(p.q));
    this.open = null; this.pending = [];
  }
}
