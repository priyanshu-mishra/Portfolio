/**
 * window.__stage: test hooks for the QA/perf harness (scripts/qa-stage.mjs, perf-stage.mjs).
 * Exposed only when NODE_ENV !== 'production' or the URL has ?qa.
 */
import * as THREE from 'three';
import { flyTo, live, on, splashAt, verb, type EngineKind, type IntroPhase } from './bridge';
import type { createGlobe } from './globe';

export interface QaSource {
  engine(): EngineKind; tier(): number; count(): number;
  globe(): ReturnType<typeof createGlobe>;
  camera(): THREE.PerspectiveCamera;
}

export interface StageQa {
  engine: EngineKind; tier: number; count: number; live: typeof live;
  events: { phase: IntroPhase; t: number }[];
  flyTo: typeof flyTo; splashAt: typeof splashAt; verb: typeof verb;
  /** Angle in radians between the pin and the camera as seen from the globe's centre; 0 = dead centre. */
  aimError(i?: number): number;
  pinScreen(i: number): { x: number; y: number };
  perf(): { dtP50: number; dtP90: number; gpuMsP50: number | null; frames: number };
}

const enabled = () => {
  if (process.env.NODE_ENV !== 'production') return true;
  try { return new URLSearchParams(location.search).has('qa'); } catch { return false; }
};
const pct = (a: number[], q: number) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

/** Returns a cleanup. No-op (and no window pollution) when disabled. */
export function exposeQa(src: QaSource): () => void {
  if (!enabled()) return () => {};
  const events: StageQa['events'] = [{ phase: live.intro.phase, t: performance.now() }];
  const offIntro = on('intro', (phase) => events.push({ phase, t: performance.now() }));
  const dts: number[] = [], gpu: number[] = [];
  let last = performance.now(), raf = 0;
  const loop = (now: number) => {
    const d = now - last; last = now;
    if (d < 250 && !document.hidden) { dts.push(d); if (dts.length > 600) dts.shift(); if (live.debug.gpuMs > 0) { gpu.push(live.debug.gpuMs); if (gpu.length > 600) gpu.shift(); } }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const pinW = new THREE.Vector3(), cW = new THREE.Vector3(), camW = new THREE.Vector3();
  const api: StageQa = {
    get engine() { return src.engine(); }, get tier() { return src.tier(); }, get count() { return src.count(); },
    live, events, flyTo, splashAt, verb,
    aimError(i = live.city) {
      const g = src.globe();
      g.group.updateWorldMatrix(true, false);
      g.pinWorld(i, pinW);
      g.group.getWorldPosition(cW);
      src.camera().getWorldPosition(camW);
      pinW.sub(cW).normalize(); camW.sub(cW).normalize();
      return Math.acos(Math.max(-1, Math.min(1, pinW.dot(camW))));
    },
    pinScreen: (i) => src.globe().pinScreen(i),
    perf: () => ({ dtP50: pct(dts, 0.5), dtP90: pct(dts, 0.9), gpuMsP50: gpu.length ? pct(gpu, 0.5) : null, frames: dts.length }),
  };
  (window as unknown as { __stage?: StageQa }).__stage = api;
  return () => {
    cancelAnimationFrame(raf); offIntro();
    if ((window as unknown as { __stage?: StageQa }).__stage === api) delete (window as unknown as { __stage?: StageQa }).__stage;
  };
}
