import * as THREE from 'three';
import { PLACES } from '@/content/path';
import { live } from './bridge';
import { makeCurve, springV3, trackAt, type Curve, type V3 } from './spline';
import { parseShots, type Detour, type Shots } from './shots';
import shotsJson from './shots.json';
import type { FormId } from './forms';

const rad = THREE.MathUtils.degToRad;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The shots the camera flies through (data: shots.json; the director can replace them live). */
const BUILT_IN: Shots = parseShots(shotsJson);

/** Camera keyframes per shape (prototype v3, cinematic): position, look-at, field of view; rig pose [x, y, rotX, rotY]. Derived from the integer knots in shots.json. */
export const KEY = [0, 1, 2, 3, 4].map((p) => {
  const k = BUILT_IN.knots.find((n) => n.p === p)!;
  return { cam: k.cam, look: k.look, fov: k.lens.fov, rig: k.rig };
}) as readonly { cam: V3; look: V3; fov: number; rig: [number, number, number, number] }[];

/** Distance in front of the camera at which the opening's dots land on the heading. */
export const INTRO_DIST = 3.2;

/**
 * How each form sits in front of the camera: pitch, yaw, how far it sways, and whether it turns.
 * `k` shrinks the wide ones so they sit beside the copy; `phone` is the size and lift where the copy sits below. Used by the hero and the Side section; Work rooms have their own angles below.
 */
const POSE: Record<FormId, { rx: number; ry: number; sway: number; spin?: number; k?: number; x?: number; phone?: [k: number, up: number] }> = {
  network: { rx: 0.04, ry: -0.12, sway: 0.2, x: 0.3 }, portrait: { rx: 0, ry: -0.06, sway: 0.2, k: 0.78, x: 0.5 },   stacks: { rx: 0.4, ry: 0.5, sway: 0.1 }, rails: { rx: 0.4, ry: 0.6, sway: 0.1 }, roots: { rx: 0.05, ry: 0.2, sway: 0.2 }, earth: { rx: 0, ry: 0, sway: 0.34 },
  waves: { rx: 0.95, ry: 0, sway: 0, spin: 0.05, k: 0.82 }, iris: { rx: -0.08, ry: 0.5, sway: 0.22, k: 0.86 }, table: { rx: 0.62, ry: 0, sway: 0, spin: 0.08, k: 0.74 },
  pages: { rx: 0.72, ry: 0.35, sway: 0.12, k: 0.76 }, frame: { rx: 0.08, ry: -0.5, sway: 0.16, k: 0.78 }, line: { rx: 0, ry: 0, sway: 0 },
  ai: { rx: 0.66, ry: -0.35, sway: 0.08, k: 0.74, x: 0.62 }, safety: { rx: 0, ry: 0, sway: 0.03, k: 0.92, x: 0.7 }, marbles: { rx: 0.24, ry: -0.36, sway: 0.08, k: 0.78, x: 0.33, phone: [0.7, 0.62] },
  tides: { rx: 0.02, ry: -0.06, sway: 0.05, k: 0.82, x: 0.65 }, lens: { rx: 0.2, ry: 0.66, sway: 0.1, k: 0.88, x: 0.3, phone: [0.66, 0.42] }, chimes: { rx: 0.14, ry: -0.2, sway: 0.08, k: 0.76, x: 0.33, phone: [0.68, 0.32] }, layout: { rx: 0.06, ry: -0.2, sway: 0.05, k: 0.82, x: 0.35 },
  signal: { rx: 0.2, ry: 0, sway: 0.1 }, vessel: { rx: 0.2, ry: -0.6, sway: 0.1 }, arena: { rx: 0.6, ry: 0.2, sway: 0.1 }, reader: { rx: 0, ry: 0, sway: 0.1 }, veritas: { rx: 0, ry: 0, sway: 0.06 }, thread: { rx: 0.1, ry: 0, sway: 0.1 },
};

/** Work on the hub: each project's model has its own angle, height and size beside the copy. */
const WORK_POSE = [
  { rx: 0.12, ry: -0.9, y: -0.1, k: 0.8 }, { rx: 0.3, ry: -0.5, y: -0.1, k: 0.68 }, { rx: 0.12, ry: -0.75, y: 0.05, k: 0.88 },
  { rx: 0.0, ry: 0.75, y: -0.28, k: 0.88 }, { rx: 0.0, ry: 0.9, y: -0.3, k: 0.74 }, { rx: -0.3, ry: 0.1, y: -0.3, k: 0.8 },
  { rx: 0, ry: -0.5, y: -0.15, k: 0.72 }, { rx: 0, ry: -0.42, y: -0.1, k: 0.8 },
];
/** Project rooms open on a full-screen scene; scrolling flies the camera from the first view to the second. */
const ROOM_SHOT: { from: V3; at: V3; to: V3; at2: V3; fov: number }[] = [
  { from: [-3.6, 1.0, 3.1], at: [-0.3, 0, 0], to: [-3.0, 0.05, 0.1], at2: [0, 0, 0], fov: 42 },
  { from: [1.6, 2.5, 4.3], at: [0, -0.35, 0], to: [0.7, 0.05, 1.7], at2: [-0.2, -0.45, -0.6], fov: 40 },
  { from: [1.8, 0.75, 3.9], at: [0, -0.35, 0], to: [0.5, -0.2, 2.2], at2: [-0.1, -0.35, -0.8], fov: 42 },
  { from: [2.7, 1.1, 3.5], at: [0, -0.3, 0], to: [1.2, -0.35, 2.0], at2: [-0.3, -0.2, -0.3], fov: 40 },
  { from: [-3.3, 1.25, 4.3], at: [-0.45, -0.25, 0], to: [-2.6, -0.1, 0.25], at2: [1.5, -0.05, 0], fov: 44 },
  { from: [1.1, 1.0, 4.7], at: [0, 0.05, 0], to: [1.3, -0.7, 2.3], at2: [0, -0.8, 0], fov: 40 },
  { from: [0.9, 0.7, 5.6], at: [0.2, 0, 0], to: [-0.5, 0.15, 2.0], at2: [0.3, 0, 0], fov: 40 },
  { from: [0.8, 0.4, 5.9], at: [0.55, -0.1, 0], to: [2.2, 0.1, 3.0], at2: [1.1, 0, 0], fov: 42 },
];

export interface FrameInput {
  dt: number; real: number; t: number; p: number;
  w: [number, number, number, number, number];
  /** Smoothed scroll velocity in px/s. */
  sv: number;
  reduced: boolean;
  /** 0 on the hub, 1 in a room (eased). */
  room: number;
  /** Page scroll in screens, 0..1. */
  scroll: number;
  /** In a room: how far through the article the reader is, 0..1. */
  read: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Calm poses for the quiet strip on inner routes. The engine shifts the view so the look-at
 * point sits in the middle of the top 28vh; these frame each shape for that strip.
 */
function roomPose(shape: number, proj: number, t: number, hubYaw: number, reduced: boolean, scroll: number, read: number) {
  if (shape === 2) {
    const S = ROOM_SHOT[Math.max(0, proj)], u = reduced ? 0 : scroll * scroll * (3 - 2 * scroll), m = (a: V3, b: V3): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
    // then, as the article is read, the camera rises out of the close shot and crosses to the other side
    const r = reduced ? 0 : read * read * (3 - 2 * read), over = (a: V3, b: V3): V3 => [lerp(a[0], b[0], r), lerp(a[1], b[1], r), lerp(a[2], b[2], r)];
    return { cam: over(m(S.from, S.to), [-S.from[0] * 0.95, S.from[1] + 0.9, S.from[2] * 1.12]), look: over(m(S.at, S.at2), S.at), fov: live.wide ? S.fov : S.fov * 1.35, rx: 0, ry: reduced ? 0 : Math.sin(t * 0.13) * 0.09 * (1 - u) + live.px * 0.1 };
  }
  if (shape === 3) return { cam: [0, 0.15, 8.6], look: [0, 0, 0], fov: 34, rx: 0.28, ry: hubYaw };
  return { cam: [0, 0, 7.4], look: [0, 0, 0], fov: 38, rx: 0, ry: 0 };
}

/** Critically damped follow rate of the camera position and look-at (per second). */
const SPRING_OMEGA = 7;
const FRANKFURT_IDX = PLACES.findIndex((p) => p.id === 'frankfurt');

export function createCameraRig(camera: THREE.PerspectiveCamera, rig: THREE.Group) {
  // ?camera=linear: straight-line interpolation and the old first-order lerp (today's behaviour exactly)
  const legacy = typeof location !== 'undefined' && new URLSearchParams(location.search).get('camera') === 'linear';
  let shots: Shots = BUILT_IN;
  let detour: Detour | null = null;
  let ps: number[] = [], rigVals: number[][] = [], lensVals: number[][] = [];
  let camCurve!: Curve, lookCurve!: Curve;
  const scrub: { p: number | null } = { p: null };
  const rigNow = [0, 0, 0, 0], lensNow = [38, 0, 0.6, 0], pathTmp: V3 = [0, 0, 0], lookTmp: V3 = [0, 0, 0];
  const camVel = new THREE.Vector3(), lookVel = new THREE.Vector3();
  function setShots(s: Shots) {
    shots = s;
    const ks = legacy ? s.knots.filter((k) => Number.isInteger(k.p)) : s.knots;
    ps = ks.map((k) => k.p);
    rigVals = ks.map((k) => [...k.rig]);
    lensVals = ks.map((k) => [k.lens.fov, k.lens.roll, k.lens.dof, k.lens.focusBias]);
    const mode = legacy ? 'linear' : s.interp;
    camCurve = makeCurve(ks.map((k) => k.cam), ps, mode, s.alpha, s.tension);
    lookCurve = makeCurve(ks.map((k) => k.look), ps, mode, s.alpha, s.tension);
  }
  /** The one place the rig pose is read: feeds both the rig rotation/position and the exact city solve. */
  const rigAt = (p: number) => trackAt(ps, rigVals, p, rigNow);
  setShots(BUILT_IN);
  const roomPos = new THREE.Vector3(), roomLook = new THREE.Vector3();
  const camPos = new THREE.Vector3(0, 0, 6.2), camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3(), goalLook = new THREE.Vector3(), home = new THREE.Vector3(), off = new THREE.Vector3(), rigWorld = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  let fovNow = camera.fov;
  let raise = 0, poseX = 0, poseY = 0, swing = 0, side = POSE[live.heroForm].x ?? 0, size = 1, workK = 1, spin = 0, roll = 0, dragYaw = 0, dragPitch = 0, spinY = 0, spinX = 0, idle = 9, dragging = false, lastCity = live.city, frankfurtIdle = 0;

  function update({ dt, real, t, p: pIn, w, sv, reduced, room, scroll, read }: FrameInput) {
    const [w0, w1, w2, w3] = w;
    const p = scrub.p ?? pIn;
    // raw 0..4 world segment for the dolly-zoom and world weights (not the sub-knots)
    const f = Math.min(p, 4) - Math.min(Math.floor(p), 3);
    const rg = rigAt(p), rg0 = rg[0], rg1 = rg[1], rg2 = rg[2], rg3 = rg[3];
    const k = 1 - Math.exp(-4.5 * real);
    const cine = reduced ? 0.18 : 1;                       // calm keyframes under reduced motion
    const wide = live.wide;
    // each form has its own angle, eased when the form changes; turning ones wrap so they never wind up
    const P = POSE[w3 > w0 ? live.sideForm : live.heroForm], ke = reduced ? 1 : 1 - Math.exp(-2.6 * real);
    if (P.spin && !reduced) spin = wrap(spin + dt * P.spin); else spin -= spin * ke;
    poseX += (P.rx - poseX) * ke; poseY += (P.ry - poseY) * ke; swing += (P.sway - swing) * ke; size += (((wide ? undefined : P.phone?.[0]) ?? P.k ?? 1) - size) * ke; raise += ((P.phone?.[1] ?? 0) - raise) * ke; side += ((P.x ?? 0) - side) * ke;
    const wf = w0 + w3, turn = poseY + spin + (reduced ? 0 : Math.sin(t * 0.32) * swing);
    if (live.city !== lastCity) { lastCity = live.city; dragYaw = 0; dragPitch = 0; spinY = 0; spinX = 0; frankfurtIdle = 0; }
    // let go and the globe keeps turning, slows, rests a moment, then drifts back to its place
    if (!dragging) {
      dragYaw += spinY * real; dragPitch = Math.max(-0.7, Math.min(0.7, dragPitch + spinX * real));
      const f = Math.exp(-1.5 * real); spinY *= f; spinX *= f; idle += real;
      if (idle > 2.6) { dragYaw = wrap(dragYaw); const d = Math.exp(-Math.min(0.9, (idle - 2.6) * 0.5) * real); dragYaw *= d; dragPitch *= d; }
    } else { const f = Math.exp(-9 * real); spinY *= f; spinX *= f; }
    // Shot 5: gentle bounded orbit after settling on Frankfurt (bounded <= 0.016 rad so aimError stays well within 0.03 rad)
    if (!reduced && !dragging && w1 > 0.7 && live.city === FRANKFURT_IDX && live.transit < 0.02 && live.shotsMode !== 'legacy') {
      frankfurtIdle += dt;
    } else {
      frankfurtIdle = 0;
    }
    const frankfurtOrbit = frankfurtIdle > 4 ? Math.min(1, (frankfurtIdle - 4) / 3) * 0.016 * Math.sin((frankfurtIdle - 4) * 0.35) : 0;

    // Path: turn the globe so the chosen place faces the camera exactly. The camera sees the
    // globe off-axis, so aim at the direction from the globe's centre to the camera.
    const place = PLACES[live.city];
    toCam.copy(camPos).sub(rig.position).normalize();
    // Exact solve for Euler XYZ (yaw first, then pitch): Rx(a)·Ry(b)·city = toCam.
    // Yaw keeps the city's height, so pick the pitch that gives toCam that height, then the yaw.
    const sinLat = Math.sin(rad(place.lat)), rr = Math.hypot(toCam.y, toCam.z), phi = Math.atan2(toCam.z, toCam.y);
    const spread = Math.acos(Math.max(-1, Math.min(1, sinLat / Math.max(rr, 1e-4))));
    const near = rad(place.lat) - Math.asin(Math.max(-1, Math.min(1, toCam.y)));
    const a = Math.abs(wrap(phi + spread - near)) < Math.abs(wrap(phi - spread - near)) ? phi + spread : phi - spread;
    const vz = -toCam.y * Math.sin(a) + toCam.z * Math.cos(a);
    const cityRx = wrap(a) - rg2;
    const cityRy = wrap(Math.atan2(toCam.x, vz) - rad(place.lon) - rg3);
    const proj = live.proj, W = proj >= 0 ? WORK_POSE[proj] : null;
    workK += ((W ? W.k : 1) - workK) * ke;
    const parallax = 1 - 0.75 * w1; // keep the pointer from sliding the pin away from the city
    let rx = rg2 + w1 * cityRx + w1 * dragPitch
      + (poseX * wf - 0.15 * w0 - w3) + w3 * cine * lerp(0.14, -0.1, live.sideT) + (W ? w2 * W.rx * cine : 0) + live.py * 0.1 * parallax;
    let ry = rg3 + turn * wf + w1 * (cityRy + frankfurtOrbit) + w1 * dragYaw
      + w2 * cine * (W ? W.ry + 0.35 + Math.sin(t * 0.22) * 0.12 : Math.sin(t * 0.12) * 0.09) + live.px * 0.16 * parallax;
    let rigX = wide ? rg0 + w1 * 0.32 : 0; // the globe keeps clear of the Path copy
    let rigY = wide ? (W ? lerp(rg1, W.y, w2) : rg1) : p > 3.5 ? -0.9 : 1.15 + raise * w0;
    if (wide && W) rigX += w2 * 1.4;
    rigY -= w[4] * (wide ? 1.0 : 1.15) * (1 - room); // Contact: the line lies under the words
    if (wide) rigX += w3 * 0.62 + side * w0; // the playground's objects stay whole
    const R = room > 0 ? roomPose(live.roomShape, proj, t, ry, reduced, scroll, read) : null;
    if (R) {
      rx = lerp(rx, R.rx, room);
      ry += wrap(R.ry - ry) * room;
      rigX = lerp(rigX, 0, room); rigY = lerp(rigY, 0, room);
    }
    let dy = ry - rig.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    rig.rotation.y += reduced ? dy : dy * k * 0.75;
    rig.rotation.x += reduced ? rx - rig.rotation.x : (rx - rig.rotation.x) * k;
    rig.position.x += (rigX - rig.position.x) * k;
    rig.position.y += (rigY - rig.position.y) * k;
    rig.scale.setScalar((wide ? 1 : 0.82) * (1 + (size - 1) * wf * (1 - room)) * (1 - 0.1 * w1) * (1 + (workK - 1) * w2 * (1 - room)));

    // blend keyframes, then add the moves that make it feel flown, not placed
    camCurve.at(p, pathTmp); lookCurve.at(p, lookTmp);
    goalPos.set(pathTmp[0], pathTmp[1], pathTmp[2]);
    goalLook.set(lookTmp[0], lookTmp[1], lookTmp[2]);
    const lens = trackAt(ps, lensVals, p, lensNow);

    // Path: long-haul flights lift into orbit with a bank, then push in low on arrival
    const T = live.transit, H = live.haul, arrive = Math.sin(Math.PI * T) * (1 - T);
    goalPos.z += w1 * (H * (3.0 * T * T - 0.55 * arrive) + (1 - H) * 0.8 * T * T);
    goalPos.y += w1 * H * (0.9 * T * T - 0.25 * arrive);
    let rollGoal = reduced ? 0 : w1 * live.bank * H * 0.12 * Math.sin(Math.PI * T);
    if (lens[1] !== 0) rollGoal += lens[1] * cine * (1 - room);

    // Work: idle sway (halved), skim lower when a project is selected
    goalPos.x += w2 * Math.sin(t * 0.25) * 0.175;
    goalPos.y += w2 * (proj >= 0 ? -0.35 : 0);
    // About: slow breath and 3D pointer parallax
    goalPos.z += w0 * Math.sin(t * 0.2) * 0.25;
    goalPos.x += w0 * live.px * 0.5 * cine;
    goalPos.y -= w0 * live.py * 0.35 * cine;

    // Stress-test tremor (disabled under reduced motion)
    if (!reduced && live.stress > 0.01) {
      const st = live.stress;
      goalPos.x += Math.sin(t * 29) * 0.08 * st;
      goalPos.y += Math.cos(t * 23) * 0.06 * st;
      rollGoal += Math.sin(t * 34) * 0.04 * st;
    }

    if (!wide) { goalPos.x = 0; goalLook.x = 0; goalLook.y *= 0.4; goalPos.z = Math.max(goalPos.z, 5.2) + 1.6; goalPos.y *= 0.6; }
    goalPos.lerp(home.set(0, 0, wide ? 6.2 : 7.6), 1 - cine);
    goalLook.multiplyScalar(cine);
    if (R) {
      goalPos.lerp(roomPos.set(R.cam[0], R.cam[1], R.cam[2] + (wide ? 0 : 1.2)), room);
      goalLook.lerp(roomLook.set(R.look[0], R.look[1], R.look[2]), room);
    }

    // field of view, with a dolly-zoom through each world transition that settles as the next form locks
    const fovBase = lerp(lerp(38, lens[0], cine), R ? R.fov : 38, room);
    let fov = fovBase;
    if (!reduced) {
      const m = Math.sin(Math.PI * f) * (1 - room);
      fov = fovBase + 9 * m;
      const s = Math.tan(rad(fovBase) / 2) / Math.tan(rad(fov) / 2);
      off.copy(goalPos).sub(goalLook).multiplyScalar(s);
      goalPos.copy(goalLook).add(off);
      // scroll inertia: a field-of-view breath and a roll of at most about 2 degrees
      // the room strip stays calm: no scroll breath or roll
      fov += Math.min(5, (Math.abs(sv) / 2500) * 4) * (1 - room);
      rollGoal += Math.max(-1, Math.min(1, sv / 3000)) * rad(2) * (1 - room);
    }

    if (legacy) {
      const kc = reduced ? 1 : k * 0.8;
      camPos.lerp(goalPos, kc); camLook.lerp(goalLook, kc);
    } else if (reduced) {
      camPos.copy(goalPos); camLook.copy(goalLook); camVel.set(0, 0, 0); lookVel.set(0, 0, 0);
    } else {
      springV3(camPos, camVel, goalPos, SPRING_OMEGA, real); springV3(camLook, lookVel, goalLook, SPRING_OMEGA, real);
    }
    roll += (rollGoal - roll) * (reduced ? 1 : k);
    fovNow += (fov - fovNow) * (reduced ? 1 : k);

    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.rotateZ(roll);
    if (Math.abs(camera.fov - fovNow) > 0.001) { camera.fov = fovNow; camera.updateProjectionMatrix(); }

    rig.getWorldPosition(rigWorld);
    return { subject: camPos.distanceTo(rigWorld), dof: reduced ? 0.3 : lens[2], focusBias: lens[3] };
  }

  return {
    update,
    dragStart() { dragging = true; spinY = 0; spinX = 0; },
    dragBy(dx: number, dy: number, sec: number) {
      const s = 1 / Math.max(0.008, sec); spinY += (Math.max(-5, Math.min(5, dx * 0.006 * s)) - spinY) * 0.4; spinX += (Math.max(-2, Math.min(2, dy * 0.004 * s)) - spinX) * 0.4;
      dragYaw += dx * 0.006; dragPitch = Math.max(-0.7, Math.min(0.7, dragPitch + dy * 0.004)); },
    dragEnd() { dragging = false; idle = 0; },
    resetDrag() { dragYaw = 0; dragPitch = 0; spinY = 0; spinX = 0; },
    shots: { get: () => shots, set: setShots },
    setDetour(d: Detour | null) { detour = d; },
    getDetour() { return detour; },
    /** Director: a number overrides the scroll position the camera follows; null hands control back. */
    scrub,
    /** n camera positions (xyz triples) sampled evenly in p over the whole path, before lifts, sway and the spring. */
    pathSamples(n: number): Float32Array {
      const out = new Float32Array(n * 3), lo = ps[0], hi = ps[ps.length - 1];
      for (let j = 0; j < n; j++) {
        camCurve.at(n > 1 ? lo + ((hi - lo) * j) / (n - 1) : lo, pathTmp);
        out[j * 3] = pathTmp[0]; out[j * 3 + 1] = pathTmp[1]; out[j * 3 + 2] = pathTmp[2];
      }
      return out;
    },
  };
}
