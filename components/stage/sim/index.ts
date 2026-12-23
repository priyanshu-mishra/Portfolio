import * as THREE from 'three';
import { buildMaterial, DOT_BLEND, LINE_HALF } from '../organism';
import { grammar, live, setVerb, type EventVerb } from '../bridge';
import type { Body, FrameStep } from '../body';
import { GpuTimer, SimCompute } from './compute';
import { chooseSide, forcedTier, TIER_N, TierController, type Tier } from './tiers';
import { createTargets, formTexture } from './targets';
import { MOTION } from './shaders/motion';
import { renderVert } from './shaders/render.vert';
import { renderFrag } from './shaders/render.frag';

const CLASSIC_N = 26000;
const FADE_S = 0.8;
/** Seconds for one form to become another. */
const MORPH_S = 1.25;
const EV_TYPE: Record<EventVerb, number> = { splash: 0, gather: 1, scan: 2 };
const ease = (x: number) => x * x * (3 - 2 * x);
/** Density compensation exponents on alpha (normal, additive); tuned so mean luminance matches classic. */
const TUNE = { powN: 0, powA: 0, sizeK: 0.5, boostN: 0.3, boostA: 0.8 };

/** Test hook (window.__sim), exposed under ?qa or in dev only. */
export interface SimQa {
  side: number; tier: number; count: number;
  setTier(t: 1 | 2 | 3 | 4): void;
  /** Time spent in createSimBody: targets, pack, upload, compile, all in ms. */
  timings: { build: number; pack: number; upload: number; compile: number; total: number };
  /** Reads texels of the position (0) or velocity (1) attachment. */
  read(x: number, y: number, w: number, h: number, attachment?: number): Float32Array;
  tune: typeof TUNE;
  setVerb: typeof setVerb;
  stats(): { simMs: number; restMs: number; timer: boolean; rows: number };
}

const qaEnabled = () => {
  if (process.env.NODE_ENV !== 'production') return true;
  try { return new URLSearchParams(location.search).has('qa'); } catch { return false; }
};

/**
 * GPU simulation body. Requires WebGL2, EXT_color_buffer_float and vertex texture units; any failure (or a
 * shader that does not link) returns null and the engine falls back to classic.
 */
export function createSimBody(renderer: THREE.WebGLRenderer): Body | null {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!renderer.capabilities.isWebGL2 || !gl.getExtension('EXT_color_buffer_float')) return null;
  if ((gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) as number) < 4) return null;
  const forced = forcedTier();
  const side = chooseSide(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, forced);
  if (side < 162) return null;

  const T0 = performance.now();
  const disposables: (() => void)[] = [];
  const failed = { v: false };
  const prevOnError = renderer.debug.onShaderError;
  renderer.debug.onShaderError = () => { failed.v = true; };
  try {
    const tg = createTargets(side);
    disposables.push(() => tg.tex.forEach((t) => t.dispose()));
    const capacity = tg.n;
    const maxTier: Tier = side >= 512 ? 4 : side >= 384 ? 3 : side >= 256 ? 2 : 1;
    const startTier: Tier = forced ?? (maxTier >= 2 ? 2 : 1);

    const tU = performance.now();
    tg.tex.forEach((t) => renderer.initTexture(t));
    const upload = performance.now() - tU;

    // ── geometry: `position` holds each particle's texel centre; everything else is per-particle as in classic ──
    const geo = new THREE.BufferGeometry();
    const uvs = new Float32Array(capacity * 2);
    for (let i = 0; i < capacity; i++) { uvs[i * 2] = ((i % side) + 0.5) / side; uvs[i * 2 + 1] = (Math.floor(i / side) + 0.5) / side; }
    geo.setAttribute('position', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('aR', new THREE.BufferAttribute(tg.aR, 1));
    geo.setAttribute('aLand', new THREE.BufferAttribute(tg.aLand, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(new Float32Array(capacity * 2), 2));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 8);
    disposables.push(() => geo.dispose());

    // ── material: the frozen classic uniforms plus the sim's own ──
    const base = buildMaterial();
    base.material.dispose(); // only the uniform set is wanted; classic's shader is never compiled
    const evs = () => [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0));
    const evT = () => [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, -1, 1));
    const uniforms = Object.assign(base.uniforms, {
      uPosTex: { value: null as THREE.Texture | null },
      uLive: { value: new THREE.Vector3(0.02, 0.04, 1) }, uBand: { value: 1 },
      uDensity: { value: CLASSIC_N / TIER_N[startTier] }, uDensPow: { value: 0.2 }, uSizePow: { value: 0.5 }, uBoost: { value: 0.3 }, uNameK: { value: 1 }, uDpr: { value: 1 }, uSide: { value: side },
      uFadeLo: { value: 0 }, uFadeHi: { value: 0 }, uFadeK: { value: 1 },
      uEv: { value: evs() }, uEvT: { value: evT() }, uEvAx: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) },
      uCamVel: { value: new THREE.Vector2() },
    });
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader: renderVert, fragmentShader: renderFrag,
      transparent: true, depthWrite: false, depthTest: false, ...DOT_BLEND,
    });
    disposables.push(() => material.dispose());
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;

    const compute = new SimCompute(renderer, side, tg.tex);
    disposables.push(() => compute.dispose());
    const timer = new GpuTimer(gl);
    disposables.push(() => timer.dispose());
    uniforms.uPosTex.value = compute.position;

    // ── compile and link now, so a broken shader means classic instead of an invisible body ──
    const tC = performance.now();
    const startRows = Math.ceil(TIER_N[startTier] / side);
    compute.step({ rows: startRows, dt: 0, sub: 1, snapFrom: 0, uP: 0, uT: 0, drift: 0, melt: 0, ev: evs(), evT: evT() });
    uniforms.uPosTex.value = compute.position;
    const tmp = new THREE.Scene(); tmp.add(points);
    renderer.compile(tmp, new THREE.PerspectiveCamera());
    tmp.remove(points);
    for (const m of [compute.material, material]) {
      const prog = (renderer.properties.get(m) as { currentProgram?: { getUniforms(): unknown } }).currentProgram;
      prog?.getUniforms(); // forces the deferred link check
      if (!prog) failed.v = true;
    }
    const compileMs = performance.now() - tC;
    if (failed.v) throw new Error('sim shaders did not compile');

    // ── state ──
    const ctl = new TierController(startTier, maxTier, forced === null);
    let n = TIER_N[startTier];               // target count of the current tier
    let nFrom = n, nTo = n, fadeT = 1;       // tier transition: counts and 0..1 progress
    let snapFrom = 0;                        // first step snaps everything
    let shown = n;                           // draw range (held at the larger count while fading)
    let wasHidden = false;
    const levels = { drift: 0, melt: 0 };
    const evA = evs(), evB = evT(), axes = [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0));
    const tmpAxis = new THREE.Vector3();

    // forms: each section keeps an old and a new shape, and a 0..1 morph between them
    const forms = new Map<string, THREE.DataTexture>();
    const SLOT = { 0: ['uT0', 'uN0'], 2: ['uT2', 'uN2'], 3: ['uT3', 'uN3'], 4: ['uT4', 'uN4'] } as const;
    const mix = compute.material.uniforms.uMix.value as number[];
    const base0 = { 0: tg.tex[0], 2: tg.tex[2], 3: tg.tex[3], 4: tg.tex[4] };
    disposables.push(() => forms.forEach((t) => t.dispose()));

    let outTex: THREE.DataTexture | null = null;
    disposables.push(() => outTex?.dispose());

    geo.setDrawRange(0, shown);
    const body: Body = {
      kind: 'sim', points, geo, material, uniforms: uniforms as unknown as Body['uniforms'],
      capacity, count: n, tier: startTier, shell: tg.shell,
      perm: tg.perm,
      setForm(slot, id, data, instant) {
        let t = id === null ? base0[slot] : forms.get(id);
        if (!t) { if (!data) return false; t = formTexture(data, side); renderer.initTexture(t); forms.set(id!, t); }
        const U = compute.material.uniforms, [from, to] = SLOT[slot];
        if (U[to].value === t) return true;
        U[from].value = U[to].value; U[to].value = t; mix[slot] = instant ? 1 : 0;
        const M = U.uM.value as number[], Mo = U.uMo.value as number[]; Mo[slot] = M[slot]; M[slot] = id ? MOTION[id] ?? 0 : 0;
        return true;
      },
      sim: compute.material.uniforms,
      setOut(data) { outTex?.dispose(); outTex = formTexture(data, side); compute.material.uniforms.uOut.value = outTex; },
      step(r, f) { stepBody(r, f); },
      dispose() {
        document.removeEventListener('visibilitychange', onVis);
        if (qaEnabled() && (window as unknown as { __sim?: SimQa }).__sim === qa) delete (window as unknown as { __sim?: SimQa }).__sim;
        disposables.splice(0).reverse().forEach((d) => { try { d(); } catch { /* context may be gone */ } });
      },
    };
    const onVis = () => { if (document.hidden) wasHidden = true; else { ctl.resume(); } };
    document.addEventListener('visibilitychange', onVis);

    function setTier(t: Tier, immediate = false) {
      const nn = TIER_N[t];
      if (t > maxTier || nn === n) return;
      const cur = nFrom + (nTo - nFrom) * ease(fadeT);
      nFrom = immediate ? nn : cur; nTo = nn; fadeT = immediate ? 1 : 0;
      if (nn > n) snapFrom = Math.min(snapFrom, Math.ceil(n / side)); // rows that were not simulated yet start at their target
      n = nn; body.tier = t; body.count = nn; live.tier = t; live.debug.tier = t; live.debug.particles = nn;
    }

    function stepBody(r: THREE.WebGLRenderer, f: FrameStep) {
      timer.end(); timer.poll();
      const U = uniforms, now = performance.now();
      const ph = live.intro.phase, introBusy = ph === 'wait' || f.introRunning;

      // tier decisions (calibration, governor), frozen while the intro runs
      if (ph !== 'wait') {
        const smp = { real: f.real, gpuMs: timer.available && timer.rest > 0 ? timer.sim + timer.rest : null, hidden: document.hidden || wasHidden, intro: introBusy };
        wasHidden = false;
        const d = ctl.frame(smp) ?? ctl.govern(smp);
        if (d && 'tier' in d) setTier(d.tier);
      }
      live.debug.gpuMs = timer.available ? timer.sim + timer.rest : 0;

      // events -> uniform slots (newest last; expired ones are inert)
      for (let i = 0; i < 4; i++) { evA[i].set(0, 0, 0, 0); evB[i].set(0, 1, -1, 1); }
      let gatherOn = false;
      grammar.events.forEach((e, k) => {
        const age = (now - e.t0) / 1000;
        if (age < 0 || age > e.duration) return;
        const slot = k + (4 - grammar.events.length);
        const at = e.x01 !== undefined ? [(e.x01 * 2 - 1) * LINE_HALF, 0, 0] : e.at;
        evA[slot].set(at[0], at[1], at[2], e.strength);
        evB[slot].set(age, Math.max(e.duration, 1e-3), EV_TYPE[e.verb], 0.9);
        if (e.verb === 'gather') gatherOn = true;
        if (e.verb === 'scan') {
          tmpAxis.set(...(e.axis ?? [1, 0, 0]));
          if (tmpAxis.lengthSq() < 1e-6) tmpAxis.set(1, 0, 0); else tmpAxis.normalize();
          axes[slot].copy(tmpAxis);
        }
      });
      (U.uEv.value as THREE.Vector4[]).forEach((v, i) => v.copy(evA[i]));
      (U.uEvT.value as THREE.Vector4[]).forEach((v, i) => v.copy(evB[i]));
      (U.uEvAx.value as THREE.Vector3[]).forEach((v, i) => v.copy(axes[i]));

      // level verbs, eased so a caller's step never pops
      const k = 1 - Math.exp(-6 * f.real);
      levels.drift += (grammar.level.drift - levels.drift) * k;
      levels.melt += (grammar.level.melt - levels.melt) * k;

      // tier transition: the extra particles fade in (or the surplus out) while the density factor slides
      if (fadeT < 1) fadeT = Math.min(1, fadeT + f.real / FADE_S);
      const e = ease(fadeT), eff = nFrom + (nTo - nFrom) * e;
      const lo = Math.min(nFrom, nTo), hi = Math.max(nFrom, nTo);
      U.uFadeLo.value = fadeT < 1 ? lo : 0; U.uFadeHi.value = fadeT < 1 ? hi : 0;
      U.uFadeK.value = nTo > nFrom ? e : 1 - e;
      U.uDensity.value = CLASSIC_N / eff;
      U.uNameK.value = Math.sqrt(capacity / eff);
      U.uDensPow.value = f.additive ? TUNE.powA : TUNE.powN;
      U.uSizePow.value = TUNE.sizeK; U.uBoost.value = f.additive ? TUNE.boostA : TUNE.boostN;
      U.uDpr.value = r.getPixelRatio();
      const want = Math.ceil(fadeT < 1 ? hi : nTo);
      if (want !== shown) { shown = want; geo.setDrawRange(0, shown); }

      // the pass itself (includes Shot 6 dive melt when transitioning globe -> Work)
      const dt = f.reduced ? 0 : f.dt;
      for (let i = 0; i < 5; i++) mix[i] = f.reduced ? 1 : Math.min(1, mix[i] + f.dt / MORPH_S);
      const pNow = U.uP.value as number;
      const diveMelt = !f.reduced && live.mode === 'hub' && live.shotsMode !== 'legacy' && pNow > 1.15 && pNow < 1.85
        ? 0.45 * Math.pow(Math.sin(Math.PI * ((pNow - 1.15) / 0.7)), 2)
        : 0;
      const meltEff = Math.min(1, levels.melt + diveMelt);
      const wMax = gatherOn ? 55 : 22;
      const sub = Math.min(4, Math.max(1, Math.ceil((dt * wMax) / 0.5)));
      timer.begin(0);
      compute.step({
        rows: Math.ceil(shown / side), dt, sub, snapFrom: f.reduced ? 0 : snapFrom,
        uP: pNow, uT: f.reduced ? 9.4 : U.uT.value as number,
        drift: f.reduced ? 0 : levels.drift, melt: f.reduced ? 0 : meltEff, ev: evA, evT: evB,
      });
      timer.end();
      snapFrom = 1e9;
      U.uPosTex.value = compute.position;
      timer.begin(1); // the rest of the frame (render), closed at the top of the next step
    }

    const qa: SimQa = {
      side, get tier() { return body.tier; }, get count() { return body.count; },
      setTier: (t) => setTier(t),
      timings: { build: tg.msBuild, pack: tg.msPack, upload, compile: compileMs, total: performance.now() - T0 },
      read: (x, y, w, h, a = 0) => compute.read(x, y, w, h, a),
      tune: TUNE, setVerb,
      stats: () => ({ simMs: timer.sim, restMs: timer.rest, timer: timer.available, rows: Math.ceil(shown / side) }),
    };
    if (qaEnabled()) (window as unknown as { __sim?: SimQa }).__sim = qa;
    live.tier = startTier; live.debug.tier = startTier;
    return body;
  } catch (err) {
    disposables.splice(0).reverse().forEach((d) => { try { d(); } catch { /* ignore */ } });
    if (process.env.NODE_ENV !== 'production') console.warn('[stage] sim body unavailable, using classic:', err);
    return null;
  } finally {
    renderer.debug.onShaderError = prevOnError;
  }
}
