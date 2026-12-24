/**
 * Feeds the living forms (sim/shaders/motion.ts) once a frame: where the pointer is in the form's own space, the
 * settings each form listens to, and the data textures, fetched the first time a form needs them.
 */
import * as THREE from 'three';
import type { Body } from './body';
import { emit, live, verb } from './bridge';
import { CHIMES, CHIME_TOP, READINGS, RECORD_ROWS, marbleBp, marbleX, marbles } from './form-data';
import { apexRecord, varRecord, type FormId, type VarRecord } from './forms';
import { bookTexture, seriesTexture } from './living';
import { SIM_H, SIM_W, createBoard, createChimes, createFlock, createMarket, descend, idleLight, loss } from './living-sim';

/** How tightly dots follow each form; heavy crowds lag, limbs do not. */
const STIFF: Partial<Record<FormId, number>> = { ai: 19, safety: 24, marbles: 16, tides: 14, lens: 13, chimes: 15, layout: 15, signal: 20, vessel: 12, arena: 15, reader: 17, thread: 9, veritas: 16 };
/** Where each project (by terrainIndex) falls on the thread, newest first. */
const ON_THREAD = [3, 2, 6, 4, 5, 0, 1, 7];
/** Seconds for the arena to play its 300 ticks, and to rest at the end. */
const PLAY = 17, REST = 3;

const tex = (t: { w: number; h: number; d: Float32Array }, format: THREE.PixelFormat) => { const x = new THREE.DataTexture(t.d as Float32Array<ArrayBuffer>, t.w, t.h, format, THREE.FloatType); x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true; return x; };

/** What the solid objects (hero-models.ts, work-solids.ts) need to know: the loss limit in basis points and along the shelf, the focus and opening of the lens, the chimes. */
export interface HeroState { limit: number; limitX: number; focal: number; aper: number; chimes: ReturnType<typeof createChimes>; /** Which Veritas page is being read, or -1. */ pick: number; /** How far through its recording the arena is, or -1 when this engine does not play it. */ head: number }

export function createLivingDrive(body: Body) {
  const U = body.sim, made: THREE.Texture[] = [], asked = new Set<string>();
  const ray = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), hand = new THREE.Vector3(), m4 = new THREE.Matrix4();
  let presence = 0, V: VarRecord | null = null, row = 16, blend = 1, apexSeq = live.workCtrl.apexSeq, readSeq = live.workCtrl.readSeq, feed = 99, head = 0, wasArena = false, dead = false, note = '', noteAt = 0;
  const once = (id: string, f: () => void) => { if (!asked.has(id)) { asked.add(id); f(); } };
  const put = (name: string, t: THREE.DataTexture) => { if (dead) { t.dispose(); return; } made.push(t); U![name].value = t; };
  if (U) U.uReads.value = READINGS;
  // what the CPU forms remember (living-sim.ts), uploaded while one of them is up
  const atlas = new Float32Array(SIM_W * SIM_H * 4), simTex = tex({ w: SIM_W, h: SIM_H, d: atlas }, THREE.RGBAFormat);
  if (U) U.uSim.value = simTex;
  const flock = createFlock(), market = createMarket(), board = createBoard(), press = { x: 0, z: 0, depth: 0 }, flat = { x: 0, z: 0, depth: 0 }, a0 = new THREE.Vector3(), a1 = new THREE.Vector3();
  const hero: HeroState = { limit: -225, limitX: marbleX(-225), focal: 0.5, aper: 0.2, chimes: createChimes(CHIMES, CHIME_TOP), pick: -1, head: -1 };
  let settled = '', D: ReturnType<typeof marbles> | null = null;

  return {
    hero, days: () => V?.r ?? null,
    update(form: FormId, dt: number, t: number, reduced: boolean, camera: THREE.PerspectiveCamera, rig: THREE.Object3D) {
      if (form === 'marbles' || form === 'vessel') once('var', () => { varRecord().then((v) => { V = v; D = marbles(v.r); if (U) put('uSeries', tex(seriesTexture(v), THREE.RedFormat)); }, () => asked.delete('var')); });
      if (!U) return;
      if (form === 'arena') once('apex', () => { apexRecord().then((a) => put('uBook', tex(bookTexture(a), THREE.RGBAFormat)), () => asked.delete('apex')); });
      U.uStiff.value += ((STIFF[form] ?? 12) - U.uStiff.value) * Math.min(1, dt * 3);

      // the pointer, on the plane through the form that faces the camera
      // a room's heading block covers the whole stage; Veritas only picks right of the text, so it may listen through it
      const there = (live.free || form === 'veritas') && Math.abs(live.ndcX) <= 1 && !reduced;
      if (there) {
        rig.getWorldPosition(o); camera.getWorldDirection(n); ray.set(live.ndcX, live.ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
        const k = n.dot(o.sub(camera.position)) / Math.max(1e-3, n.dot(ray)); hand.copy(camera.position).addScaledVector(ray, k); rig.worldToLocal(hand);
        // the loss surface is a floor, not a wall: meet the ray with the ground
        if (form === 'ai') { rig.worldToLocal(a0.copy(camera.position)); a1.copy(hand).sub(a0); let y = -0.3; for (let k = 0; k < 3; k++) { const s = (y - a0.y) / Math.min(-1e-3, a1.y); hand.copy(a0).addScaledVector(a1, Math.max(0, s)); y = loss(hand.x, hand.z, flat)[0] * 0.9 - 0.31; } }
      }
      const near = there && Math.hypot(hand.x, form === 'ai' ? hand.z : hand.y) < 3.2 ? 1 : 0;
      presence += (near - presence) * (reduced ? 1 : 1 - Math.exp(-(near ? 7 : 2.2) * dt));
      const H = U.uHandle.value as THREE.Vector4, f = 1 - Math.exp(-14 * dt);
      H.set(H.x + (hand.x - H.x) * f, H.y + (hand.y - H.y) * f, H.z + (hand.z - H.z) * f, presence);

      // AI: the dent, and the paths downhill over the dented ground
      press.x = H.x; press.z = H.z; press.depth = form === 'ai' ? 1.45 * presence : 0;
      U.uPress.value = press.depth;
      // AI safety: the light is the pointer; left alone it drifts, sometimes out of the ring
      const [lx, ly] = presence > 0.5 ? [H.x, H.y] : idleLight(t);
      const held = near ? { x: H.x, y: H.y } : null;
      if (form === 'ai' || form === 'safety' || form === 'tides' || form === 'layout' || form === 'chimes') {
        if (reduced) {
          // one settled still: the light just outside, the flock on its way to it; a price with a past
          if (settled !== form) {
            settled = form;
            if (form === 'ai') descend(atlas, press);
            if (form === 'safety') { for (let i = 0; i < 200; i++) flock.step(1 / 60, 0.2, 0); for (let i = 0; i < 75; i++) flock.step(1 / 60, 1.3, 0.45); flock.write(atlas); }
            if (form === 'tides') market.write(atlas);
            if (form === 'layout') board.write(atlas);
            if (form === 'chimes') hero.chimes.write(atlas);
            simTex.needsUpdate = true;
          }
        } else {
          settled = '';
          if (form === 'ai') descend(atlas, press);
          if (form === 'safety') { flock.step(dt, lx, ly); flock.write(atlas); }
          if (form === 'tides') { market.step(dt, held); market.write(atlas); }
          if (form === 'layout') { board.step(dt, held); board.write(atlas); }
          if (form === 'chimes') { hero.chimes.step(dt, near ? { x: hand.x, y: hand.y } : null).forEach((c) => emit('chime', { hz: CHIMES[c.i].hz, force: c.force })); hero.chimes.write(atlas); }
          simTex.needsUpdate = true;
        }
      }
      // Risk: the pointer slides the limit along the shelf; left alone it walks between −1.5% and −3.5%
      const idle = reduced ? -250 : -250 + 100 * Math.sin(t * 0.4), bp = Math.max(-780, Math.min(-40, idle * (1 - presence) + marbleBp(H.x) * presence));
      U.uLimit.value = hero.limit = bp; hero.limitX = marbleX(bp);
      let say = '';
      if (form === 'marbles' && D && V) { const k = Math.round(-bp / 5) * 5, { real, expected } = D.worse(k); say = `Worse than −${(k / 100).toFixed(2)}%: ${real} of ${V.r.length.toLocaleString('en-GB')} days. A bell curve expected ${expected < 1 ? 'fewer than 1' : Math.round(expected)}.`; }
      if (say !== note && (say === '' || performance.now() - noteAt > 250)) { noteAt = performance.now(); note = say; const el = document.getElementById('form-note'); if (el) el.textContent = say; }
      // Photography: across pulls focus, up and down sets the aperture
      const focal = reduced ? 0.5 : (0.5 + 0.42 * Math.sin(t * 0.5)) * (1 - presence) + Math.max(0, Math.min(1, (H.x + 1.6) / 3.2)) * presence;
      const aper = 0.24 * (1 - presence) + (0.05 + 0.33 * Math.max(0, Math.min(1, (H.y + 1) / 2))) * presence;
      hero.focal = focal; hero.aper = aper;
      U.uFocal.value = focal; U.uAper.value = aper;
      // Veritas: the pointer picks a telling; the buttons under the scene do the same from a keyboard
      U.uPick.value = hero.pick = form === 'veritas' && presence > 0.5 && H.x > 0.1 && H.x < 2.6 ? Math.max(0, Math.min(4, Math.round((H.x - 0.38) / 0.47))) : live.workCtrl.veritasPick;

      const w = live.workCtrl;
      U.uAlarm.value += (w.navalThreshold - U.uAlarm.value) * (reduced ? 1 : 1 - Math.exp(-9 * dt));
      const want = RECORD_ROWS.indexOf(w.varMethod) + (w.varConf === 99 ? 9 : 0), R = U.uRow.value as THREE.Vector3;
      if (want !== row) { R.set(want, row, 0); row = want; blend = 0; }
      blend = reduced ? 1 : Math.min(1, blend + dt / 0.9); R.z = blend * blend * (3 - 2 * blend);
      if (form === 'arena') {
        if (!wasArena) { wasArena = true; head = 0.12; }
        if (apexSeq !== w.apexSeq) { apexSeq = w.apexSeq; if (w.apexAction === 'crash') { head = 146 / 299; verb('splash', { strength: 0.9 }); } else if (w.apexAction === 'replay') head = 0; else { U.uJolt.value = 1; verb('splash', { strength: 0.35 }); } }
        head = reduced ? 0.6 : head + dt / PLAY; if (head > 1 + REST / PLAY) head = 0.02;
        U.uHead.value = hero.head = Math.min(1, head);
      } else wasArena = false;
      U.uJolt.value = Math.max(0, U.uJolt.value - dt * 0.8);
      if (readSeq !== w.readSeq) { readSeq = w.readSeq; feed = 0; }
      feed += dt; U.uFeed.value = reduced ? 5.5 : feed;
      const S = U.uStrand.value as THREE.Vector3, at = ON_THREAD[live.proj] ?? 3; // the strand is still in the world, so undo the scene's own turn and scale
      S.set(live.mode === 'hub' && live.proj >= 0 ? 1 : 0, S.y + (at - S.y) * (reduced ? 1 : 1 - Math.exp(-3 * dt)), S.z);
      if (S.x) (U.uUnrig.value as THREE.Matrix3).setFromMatrix4(m4.makeRotationFromQuaternion(rig.quaternion).transpose()).multiplyScalar(1 / rig.scale.x);
      U.uClimb.value += w.creditState === 'verifying' && !reduced ? dt * 0.35 : 0;
    },
    dispose() { dead = true; simTex.dispose(); made.forEach((x) => x.dispose()); },
  };
}
