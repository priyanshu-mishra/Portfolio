/**
 * Feeds the living forms (sim/shaders/motion.ts) once a frame: where the pointer is in the form's own space, the
 * settings each form listens to, and the data textures, fetched the first time a form needs them.
 */
import * as THREE from 'three';
import type { Body } from './body';
import { live, verb } from './bridge';
import { READINGS, RECORD_ROWS } from './form-data';
import { apexRecord, varRecord, type FormId, type VarRecord } from './forms';
import { SAND_X, bookTexture, daysPast, seriesTexture, throwPoses } from './living';

/** How tightly dots follow each form; heavy crowds lag, limbs do not. */
const STIFF: Partial<Record<FormId, number>> = { flock: 8, wave: 15, throw: 22, obscura: 20, sand: 17, plate: 11, layout: 15, signal: 20, vessel: 12, arena: 15, reader: 17, thread: 9 };
/** Where each project (by terrainIndex) falls on the thread, oldest first. */
const ON_THREAD = [3, 4, 0, 2, 1, 6, 5];
/** Seconds for the arena to play its 300 ticks, and to rest at the end. */
const PLAY = 17, REST = 3;

const tex = (t: { w: number; h: number; d: Float32Array }, format: THREE.PixelFormat) => { const x = new THREE.DataTexture(t.d as Float32Array<ArrayBuffer>, t.w, t.h, format, THREE.FloatType); x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true; return x; };

export function createLivingDrive(body: Body) {
  const U = body.sim, made: THREE.Texture[] = [], asked = new Set<string>();
  const ray = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), hand = new THREE.Vector3(), m4 = new THREE.Matrix4();
  let presence = 0, lastX = 0, V: VarRecord | null = null, row = 16, blend = 1, apexSeq = live.workCtrl.apexSeq, readSeq = live.workCtrl.readSeq, feed = 99, head = 0, wasArena = false, dead = false, note = '';
  const once = (id: string, f: () => void) => { if (!asked.has(id)) { asked.add(id); f(); } };
  const put = (name: string, t: THREE.DataTexture) => { if (dead) { t.dispose(); return; } made.push(t); U![name].value = t; };
  if (U) U.uReads.value = READINGS;

  return {
    update(form: FormId, dt: number, t: number, reduced: boolean, camera: THREE.PerspectiveCamera, rig: THREE.Object3D) {
      if (!U) return;
      if (form === 'sand' || form === 'vessel') once('var', () => { varRecord().then((v) => { V = v; put('uSeries', tex(seriesTexture(v), THREE.RedFormat)); }, () => asked.delete('var')); });
      if (form === 'arena') once('apex', () => { apexRecord().then((a) => put('uBook', tex(bookTexture(a), THREE.RGBAFormat)), () => asked.delete('apex')); });
      if (form === 'throw') once('throw', () => put('uSkel', tex(throwPoses(), THREE.RGBAFormat)));
      U.uStiff.value += ((STIFF[form] ?? 12) - U.uStiff.value) * Math.min(1, dt * 3);

      // the pointer, on the plane through the form that faces the camera
      const there = live.free && Math.abs(live.ndcX) <= 1 && !reduced;
      if (there) {
        rig.getWorldPosition(o); camera.getWorldDirection(n); ray.set(live.ndcX, live.ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
        const k = n.dot(o.sub(camera.position)) / Math.max(1e-3, n.dot(ray)); hand.copy(camera.position).addScaledVector(ray, k); rig.worldToLocal(hand);
      }
      const near = there && Math.hypot(hand.x, hand.y) < 3.2 ? 1 : 0;
      presence += (near - presence) * (reduced ? 1 : 1 - Math.exp(-(near ? 7 : 2.2) * dt));
      const H = U.uHandle.value as THREE.Vector4, f = 1 - Math.exp(-14 * dt);
      H.set(H.x + (hand.x - H.x) * f, H.y + (hand.y - H.y) * f, H.z + (hand.z - H.z) * f, presence);
      const dx = H.x - lastX; lastX = H.x;

      // Risk: left alone, the limit walks between the worst day in twenty and the worst in a hundred
      const idle = reduced ? -290 : -225 + 75 * Math.sin(t * 0.32), bp = Math.max(-700, Math.min(-40, idle * (1 - presence) + (H.x / SAND_X) * presence));
      U.uLimit.value = bp * SAND_X;
      let say = '';
      if (form === 'sand' && V) { const k = Math.round(bp / 5) * 5; say = `Limit at ${(k / 100).toFixed(2).replace('-', '−')}%: ${daysPast(V, k)} of ${V.r.length.toLocaleString('en-GB')} days ran off the edge.`; }
      if (say !== note) { note = say; const el = document.getElementById('form-note'); if (el) el.textContent = say; }
      // Light: up opens the hole
      const open = reduced ? 0.02 : 0.018 + 0.05 * Math.pow(0.5 - 0.5 * Math.cos(t * 0.5), 2);
      U.uHole.value = open * (1 - presence) + (0.006 + 0.2 * Math.pow(Math.max(0, Math.min(1, (H.y + 0.9) / 1.8)), 1.6)) * presence;
      // Mat: it runs by itself, and the pointer drags it back and forth
      U.uShift.value += reduced ? 0 : dt * 0.045 * (1 - presence) + dx * 0.11 * presence;

      const w = live.workCtrl;
      U.uAlarm.value += (w.navalThreshold - U.uAlarm.value) * (reduced ? 1 : 1 - Math.exp(-9 * dt));
      const want = RECORD_ROWS.indexOf(w.varMethod) + (w.varConf === 99 ? 9 : 0), R = U.uRow.value as THREE.Vector3;
      if (want !== row) { R.set(want, row, 0); row = want; blend = 0; }
      blend = reduced ? 1 : Math.min(1, blend + dt / 0.9); R.z = blend * blend * (3 - 2 * blend);
      if (form === 'arena') {
        if (!wasArena) { wasArena = true; head = 0.12; }
        if (apexSeq !== w.apexSeq) { apexSeq = w.apexSeq; if (w.apexAction === 'crash') { head = 146 / 299; verb('splash', { strength: 0.9 }); } else if (w.apexAction === 'replay') head = 0; else { U.uJolt.value = 1; verb('splash', { strength: 0.35 }); } }
        head = reduced ? 0.6 : head + dt / PLAY; if (head > 1 + REST / PLAY) head = 0.02;
        U.uHead.value = Math.min(1, head);
      } else wasArena = false;
      U.uJolt.value = Math.max(0, U.uJolt.value - dt * 0.8);
      if (readSeq !== w.readSeq) { readSeq = w.readSeq; feed = 0; }
      feed += dt; U.uFeed.value = reduced ? 5.5 : feed;
      const S = U.uStrand.value as THREE.Vector3, at = ON_THREAD[live.proj] ?? 3; // the strand is still in the world, so undo the scene's own turn and scale
      S.set(live.mode === 'hub' && live.proj >= 0 ? 1 : 0, S.y + (at - S.y) * (reduced ? 1 : 1 - Math.exp(-3 * dt)), S.z);
      if (S.x) (U.uUnrig.value as THREE.Matrix3).setFromMatrix4(m4.makeRotationFromQuaternion(rig.quaternion).transpose()).multiplyScalar(1 / rig.scale.x);
      U.uClimb.value += w.creditState === 'verifying' && !reduced ? dt * 0.35 : 0;
    },
    dispose() { dead = true; made.forEach((x) => x.dispose()); },
  };
}
