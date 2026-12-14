import * as THREE from 'three';
import type { createCameraRig } from '../camera';
import { live } from '../bridge';
import { parseShots } from '../shots';
import type { Knot, Shots } from '../shots';
import { createGizmo } from './gizmo';
import { createPanel } from './panel';

type Rig = ReturnType<typeof createCameraRig>;
export type CameraRigApi = Rig;

export interface DirectorCtx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement; cam: CameraRigApi; setViewCamera(c: THREE.Camera | null): void;
}

/** The P2 rig additions, optional here so the director degrades gracefully if they are absent. */
interface RigExt { shots?: { get(): Shots; set(s: Shots): void }; scrub?: { p: number | null }; pathSamples?(n: number): Float32Array }

const KEY = 'director:shots';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: number[], b: number[], t: number) => a.map((v, i) => lerp(v, b[i], t));
const HIT_PX = 14;

/** Director mode (dev only, `?director`): scrub, overview camera, knot editing, export. */
export function mountDirector(ctx: DirectorCtx): () => void {
  const { scene, canvas } = ctx;
  const rig = ctx.cam as Rig & RigExt;
  const hasShots = !!rig.shots;

  // --- state ---
  const original: Shots | null = hasShots ? clone(rig.shots!.get()) : null;
  let draft: Shots | null = original ? clone(original) : null;
  let sel = 0, error: string | null = null, over = false;
  if (draft) {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { draft = parseShots(JSON.parse(raw)); rig.shots!.set(clone(draft)); }
    } catch { localStorage.removeItem(KEY); }
  }

  const overviewCam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  const orbit = { yaw: 0.7, pitch: 0.45, dist: 15 };
  const target = new THREE.Vector3(0, 0, 2);
  const placeOverview = () => {
    overviewCam.position.set(
      target.x + orbit.dist * Math.cos(orbit.pitch) * Math.sin(orbit.yaw),
      target.y + orbit.dist * Math.sin(orbit.pitch),
      target.z + orbit.dist * Math.cos(orbit.pitch) * Math.cos(orbit.yaw));
    overviewCam.lookAt(target);
    overviewCam.updateMatrixWorld();
  };
  placeOverview();

  const gizmo = createGizmo(scene);
  const viewCam = () => (over ? overviewCam : ctx.camera);

  function refresh() {
    if (!draft) return;
    sel = Math.max(0, Math.min(sel, draft.knots.length - 1));
    let path: Float32Array | null = null;
    try { path = rig.pathSamples ? rig.pathSamples(240) : null; } catch { path = null; }
    gizmo.update(draft, sel, path);
    panel.render(draft, sel, error);
  }

  /** Validate and push the draft to the rig; autosave on success. */
  function apply() {
    if (!draft || !rig.shots) return;
    try {
      const parsed = parseShots(clone(draft));
      rig.shots.set(parsed);
      error = null;
      localStorage.setItem(KEY, JSON.stringify(draft));
    } catch (e) { error = e instanceof Error ? e.message : String(e); }
    refresh();
  }

  const curP = () => (rig.scrub && rig.scrub.p !== null ? rig.scrub.p : live.p);
  function scrubTo(p: number) {
    p = Math.max(0, Math.min(4, p));
    if (rig.scrub) rig.scrub.p = p;
    live.goalP = p; live.p = p;
    panel.setScrub(p, true);
  }

  // --- panel ---
  const panel = createPanel({
    scrub: scrubTo,
    release() { if (rig.scrub) rig.scrub.p = null; panel.setScrub(live.p, false); },
    overview(on) { over = on; ctx.setViewCamera(on ? overviewCam : null); },
    select(i) { sel = i; if (draft) scrubTo(draft.knots[i].p); refresh(); },
    edit(fn) {
      if (!draft) return;
      const k = draft.knots[sel], wasP = k.p;
      fn(k);
      if (k.p !== wasP) { draft.knots.sort((a, b) => a.p - b.p); sel = draft.knots.indexOf(k); }
      apply();
    },
    add() {
      if (!draft) return;
      const p = Math.round(curP() * 1000) / 1000;
      const near = draft.knots.findIndex((k) => Math.abs(k.p - p) < 1e-3);
      if (near >= 0) { sel = near; refresh(); return; }
      const ks = draft.knots;
      let b = ks.findIndex((k) => k.p > p); if (b < 0) b = ks.length - 1;
      const A = ks[Math.max(0, b - 1)], B = ks[b], t = B.p === A.p ? 0 : (p - A.p) / (B.p - A.p);
      const nk: Knot = {
        p, cam: lerp3(A.cam, B.cam, t) as Knot['cam'], look: lerp3(A.look, B.look, t) as Knot['look'],
        rig: lerp3(A.rig, B.rig, t) as Knot['rig'],
        lens: { fov: lerp(A.lens.fov, B.lens.fov, t), roll: lerp(A.lens.roll, B.lens.roll, t), dof: lerp(A.lens.dof, B.lens.dof, t), focusBias: lerp(A.lens.focusBias, B.lens.focusBias, t) },
      };
      ks.push(nk); ks.sort((a, c) => a.p - c.p); sel = ks.indexOf(nk);
      apply();
    },
    remove() {
      if (!draft) return;
      const k = draft.knots[sel];
      if (!k || Number.isInteger(k.p)) return;
      draft.knots.splice(sel, 1); sel = Math.max(0, sel - 1);
      apply();
    },
    reset() {
      localStorage.removeItem(KEY);
      if (original && rig.shots) { draft = clone(original); rig.shots.set(clone(original)); error = null; sel = 0; refresh(); }
    },
    copy() {
      const txt = exportJson();
      const done = () => panel.flash('copied');
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
      else fallbackCopy(txt, done);
    },
    download() {
      const url = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'shots.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });

  const exportJson = () => JSON.stringify(draft ?? {}, null, 2) + '\n';
  function fallbackCopy(txt: string, done: () => void) {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch { /* ignore */ }
    ta.remove();
  }

  if (!draft) panel.flash('camera rig has no shots API');
  refresh();

  // --- picking and dragging handles ---
  const v = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = new THREE.Vector3(), nrm = new THREE.Vector3();
  const rectOf = () => canvas.getBoundingClientRect();
  function pick(cx: number, cy: number): { i: number; kind: 'cam' | 'look' } | null {
    if (!draft) return null;
    const r = rectOf(), c = viewCam();
    c.updateMatrixWorld();
    let best: { i: number; kind: 'cam' | 'look' } | null = null, bd = HIT_PX;
    draft.knots.forEach((k, i) => (['cam', 'look'] as const).forEach((kind) => {
      v.set(...k[kind]).project(c);
      if (v.z > 1) return;
      const d = Math.hypot((v.x * 0.5 + 0.5) * r.width + r.left - cx, (-v.y * 0.5 + 0.5) * r.height + r.top - cy);
      if (d < bd) { bd = d; best = { i, kind }; }
    }));
    return best;
  }

  let drag: { i: number; kind: 'cam' | 'look' } | null = null, orbiting = false, lastX = 0, lastY = 0;
  const inPanel = (e: Event) => panel.root.contains(e.target as Node);

  function onDown(e: PointerEvent) {
    if (inPanel(e) || e.button !== 0) return;
    if (over && e.altKey) { orbiting = true; lastX = e.clientX; lastY = e.clientY; e.preventDefault(); e.stopPropagation(); return; }
    const h = pick(e.clientX, e.clientY);
    if (!h || !draft) return;
    e.preventDefault(); e.stopPropagation();
    sel = h.i; scrubTo(draft.knots[h.i].p);
    drag = { i: h.i, kind: h.kind === 'cam' && e.shiftKey ? 'look' : h.kind };
    refresh();
  }
  function onMove(e: PointerEvent) {
    if (orbiting) {
      orbit.yaw -= (e.clientX - lastX) * 0.008;
      orbit.pitch = Math.max(-1.4, Math.min(1.4, orbit.pitch + (e.clientY - lastY) * 0.008));
      lastX = e.clientX; lastY = e.clientY; placeOverview();
      return;
    }
    if (!drag || !draft) return;
    e.preventDefault();
    const k = draft.knots[drag.i], c = viewCam(), r = rectOf();
    c.updateMatrixWorld();
    nrm.set(0, 0, -1).transformDirection(c.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(nrm, v.set(...k[drag.kind]));
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), c);
    if (!ray.ray.intersectPlane(plane, hit)) return;
    k[drag.kind] = [+hit.x.toFixed(4), +hit.y.toFixed(4), +hit.z.toFixed(4)];
    apply();
  }
  function onUp() { drag = null; orbiting = false; }
  function onWheel(e: WheelEvent) {
    if (!over || !e.altKey || inPanel(e)) return;
    e.preventDefault(); orbit.dist = Math.max(3, Math.min(60, orbit.dist * Math.exp(e.deltaY * 0.001))); placeOverview();
  }

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && (t as HTMLInputElement).type !== 'range') return;
    if (e.metaKey || e.ctrlKey || e.altKey || !draft) return;
    if (e.key === 'k' || e.key === 'K') { e.preventDefault(); panel.root.querySelector<HTMLButtonElement>('.d-add')!.click(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); panel.root.querySelector<HTMLButtonElement>('.d-del')!.click(); }
    else if (e.key === '[' || e.key === ']') {
      e.preventDefault();
      const n = Math.max(0, Math.min(draft.knots.length - 1, sel + (e.key === ']' ? 1 : -1)));
      sel = n; scrubTo(draft.knots[n].p); refresh();
    }
  }

  window.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('wheel', onWheel, { capture: true, passive: false });
  window.addEventListener('keydown', onKey, true);

  // --- frame sync: overview aspect, readout, current-camera marker ---
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const r = rectOf();
    const asp = r.width / Math.max(1, r.height);
    if (Math.abs(overviewCam.aspect - asp) > 1e-3) { overviewCam.aspect = asp; overviewCam.updateProjectionMatrix(); }
    gizmo.setNow(ctx.camera.position);
    panel.setScrub(curP(), !!rig.scrub && rig.scrub.p !== null);
  };
  loop();

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('pointerdown', onDown, true);
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('wheel', onWheel, true);
    window.removeEventListener('keydown', onKey, true);
    if (rig.scrub) rig.scrub.p = null;
    ctx.setViewCamera(null);
    gizmo.dispose();
    panel.dispose();
  };
}
