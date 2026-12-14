import * as THREE from 'three';
import { PLACES } from '@/content/path';
import { live } from './bridge';

const rad = THREE.MathUtils.degToRad;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Camera keyframes per shape (prototype v3, cinematic): position, look-at, field of view; rig pose [x, y, rotX, rotY]. */
export const KEY = [
  { cam: [0, 0, 6.2], look: [0, 0, 0], fov: 38, rig: [1.3, 0, 0.15, 0] }, // left edge drifts behind the hero veil
  { cam: [0, 0.25, 4.7], look: [0.45, 0, 0], fov: 32, rig: [1.25, 0, 0, 0] },
  { cam: [-1.3, 1.25, 3.9], look: [1.5, -0.55, -0.2], fov: 50, rig: [1.3, -0.85, 0.06, -0.35] },
  { cam: [0, 0.2, 6.0], look: [0, 0, 0], fov: 34, rig: [-2.1, 0, 1.0, 0] },
  { cam: [0, 0, 7.4], look: [0, 0, 0], fov: 38, rig: [0, -1.15, 0, 0] },
] as const;

/**
 * The opening pose: close in, square to a plane through `look` at distance INTRO_DIST, no roll.
 * The name's particles are laid on that plane so they cover the overlay's SVG name exactly.
 * ARC bends the pull-back out of a straight line; it is zero at both ends.
 */
export const INTRO_DIST = 3.2;
export const INTRO_FOV = 38;
export function introPose(wide: boolean) {
  const look: [number, number, number] = wide ? [0.9, 0.05, 0] : [0, 0.55, 0];
  return {
    look, fov: INTRO_FOV,
    pos: [look[0], look[1], look[2] + INTRO_DIST] as [number, number, number],
    arc: (wide ? [-0.95, 0.55, 0.7] : [-0.45, 0.7, 0.6]) as [number, number, number],
  };
}

/** Each project's terrain is seen from its own side. */
const PROJ_YAW = [0.25, -0.75, -0.1, -1.05, 0.5, 0.95];

export interface FrameInput {
  dt: number; real: number; t: number; p: number;
  w: [number, number, number, number, number];
  /** Smoothed scroll velocity in px/s. */
  sv: number;
  reduced: boolean;
  /** 0 on the hub, 1 in a room (eased). */
  room: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Calm poses for the quiet strip on inner routes. The engine shifts the view so the look-at
 * point sits in the middle of the top 28vh; these frame each shape for that strip.
 */
function roomPose(shape: number, proj: number, t: number, hubYaw: number, reduced: boolean) {
  if (shape === 2) return { cam: [0, 2.2, 4.8], look: [0, -0.35, 0], fov: 36, rx: 0.05, ry: PROJ_YAW[Math.max(0, proj)] + 0.35 + (reduced ? 0 : Math.sin(t * 0.08) * 0.12) };
  if (shape === 3) return { cam: [0, 0.15, 8.6], look: [0, 0, 0], fov: 34, rx: 0.28, ry: hubYaw };
  return { cam: [0, 0, 7.4], look: [0, 0, 0], fov: 38, rx: 0, ry: 0 };
}

export function createCameraRig(camera: THREE.PerspectiveCamera, rig: THREE.Group) {
  const roomPos = new THREE.Vector3(), roomLook = new THREE.Vector3();
  const camPos = new THREE.Vector3(0, 0, 6.2), camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3(), goalLook = new THREE.Vector3(), home = new THREE.Vector3(), off = new THREE.Vector3(), rigWorld = new THREE.Vector3();
  const toCam = new THREE.Vector3(), outPos = new THREE.Vector3(), outLook = new THREE.Vector3();
  let fovNow = camera.fov;
  let spin = 0, roll = 0, dragYaw = 0, dragPitch = 0, dragging = false, lastCity = live.city;

  function update({ dt, real, t, p, w, sv, reduced, room }: FrameInput) {
    const [w0, w1, w2, w3] = w;
    const i = Math.min(Math.floor(p), 3), f = Math.min(p, 4) - i, A = KEY[i], B = KEY[i + 1];
    const k = 1 - Math.exp(-4.5 * real);
    const cine = reduced ? 0.18 : 1;                       // calm keyframes under reduced motion
    const wide = live.wide;
    // idle spin belongs to About and Side only; wrapped so it can never wind up between visits
    if (!reduced) spin = wrap(spin + dt * 0.12 * w0 + dt * 0.05 * w3);
    if (live.city !== lastCity) { lastCity = live.city; dragYaw = 0; dragPitch = 0; }
    if (!dragging) { const d = Math.exp(-0.45 * real); dragYaw *= d; dragPitch *= d; }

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
    const cityRx = wrap(a) - lerp(A.rig[2], B.rig[2], f);
    const cityRy = wrap(Math.atan2(toCam.x, vz) - rad(place.lon) - lerp(A.rig[3], B.rig[3], f));
    const proj = live.proj;
    const parallax = 1 - 0.75 * w1; // keep the pointer from sliding the pin away from the city
    let rx = lerp(A.rig[2], B.rig[2], f) + w1 * cityRx + w1 * dragPitch
      + w3 * cine * lerp(0.5, -0.18, live.sideT) + live.py * 0.1 * parallax;
    let ry = lerp(A.rig[3], B.rig[3], f) + spin * (1 - w1) + w1 * cityRy + w1 * dragYaw
      + w2 * cine * (proj >= 0 ? PROJ_YAW[proj] + 0.35 : Math.sin(t * 0.12) * 0.09) + live.px * 0.16 * parallax;
    let rigX = wide ? lerp(A.rig[0], B.rig[0], f) : 0;
    let rigY = wide ? lerp(A.rig[1], B.rig[1], f) : p > 3.5 ? -0.9 : 1.15;
    const R = room > 0 ? roomPose(live.roomShape, proj, t, ry, reduced) : null;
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
    rig.scale.setScalar(wide ? 1 : 0.82);

    // blend keyframes, then add the moves that make it feel flown, not placed
    goalPos.set(lerp(A.cam[0], B.cam[0], f), lerp(A.cam[1], B.cam[1], f), lerp(A.cam[2], B.cam[2], f));
    goalLook.set(lerp(A.look[0], B.look[0], f), lerp(A.look[1], B.look[1], f), lerp(A.look[2], B.look[2], f));

    // Path: long-haul flights lift into orbit with a bank, then push in low on arrival
    const T = live.transit, H = live.haul, arrive = Math.sin(Math.PI * T) * (1 - T);
    goalPos.z += w1 * (H * (3.0 * T * T - 0.55 * arrive) + (1 - H) * 0.8 * T * T);
    goalPos.y += w1 * H * (0.9 * T * T - 0.25 * arrive);
    let rollGoal = reduced ? 0 : w1 * live.bank * H * 0.12 * Math.sin(Math.PI * T);

    // Work: idle sway (halved), skim lower when a project is selected
    goalPos.x += w2 * Math.sin(t * 0.25) * 0.175;
    goalPos.y += w2 * (proj >= 0 ? -0.35 : 0);
    // About: slow breath and 3D pointer parallax
    goalPos.z += w0 * Math.sin(t * 0.2) * 0.25;
    goalPos.x += w0 * live.px * 0.5 * cine;
    goalPos.y -= w0 * live.py * 0.35 * cine;

    if (!wide) { goalPos.x = 0; goalLook.x = 0; goalLook.y *= 0.4; goalPos.z = Math.max(goalPos.z, 5.2) + 1.6; goalPos.y *= 0.6; }
    goalPos.lerp(home.set(0, 0, wide ? 6.2 : 7.6), 1 - cine);
    goalLook.multiplyScalar(cine);
    if (R) {
      goalPos.lerp(roomPos.set(R.cam[0], R.cam[1], R.cam[2] + (wide ? 0 : 1.2)), room);
      goalLook.lerp(roomLook.set(R.look[0], R.look[1], R.look[2]), room);
    }

    // field of view, with a dolly-zoom through each world transition that settles as the next form locks
    const fovBase = lerp(lerp(38, lerp(A.fov, B.fov, f), cine), R ? R.fov : 38, room);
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

    const kc = reduced ? 1 : k * 0.8;
    camPos.lerp(goalPos, kc); camLook.lerp(goalLook, kc);
    roll += (rollGoal - roll) * (reduced ? 1 : k);
    fovNow += (fov - fovNow) * (reduced ? 1 : k);

    // opening sequence: weight 1 holds the intro pose exactly; on the way to 0 the camera pulls back
    // along an arc, banks a few degrees and breathes its field of view, landing on the normal pose
    const ik = live.intro.cam;
    let fovOut = fovNow, rollOut = roll;
    outPos.copy(camPos); outLook.copy(camLook);
    if (ik > 0) {
      const I = introPose(wide), arc = Math.sin(Math.PI * ik);
      outPos.set(lerp(camPos.x, I.pos[0], ik) + arc * I.arc[0], lerp(camPos.y, I.pos[1], ik) + arc * I.arc[1], lerp(camPos.z, I.pos[2], ik) + arc * I.arc[2]);
      outLook.set(lerp(camLook.x, I.look[0], ik), lerp(camLook.y, I.look[1], ik), lerp(camLook.z, I.look[2], ik));
      fovOut = lerp(fovNow, I.fov, ik) + arc * 7;
      rollOut = roll * (1 - ik) + arc * rad(3.5);
    }
    camera.position.copy(outPos);
    camera.lookAt(outLook);
    camera.rotateZ(rollOut);
    if (Math.abs(camera.fov - fovOut) > 0.001) { camera.fov = fovOut; camera.updateProjectionMatrix(); }

    rig.getWorldPosition(rigWorld);
    // P2 owns lens keyframes; today's lens is constant
    return { subject: outPos.distanceTo(rigWorld), dof: reduced ? 0.3 : 0.6, focusBias: 0 };
  }

  return {
    update,
    dragStart() { dragging = true; },
    dragBy(dx: number, dy: number) { dragYaw += dx * 0.006; dragPitch = Math.max(-0.7, Math.min(0.7, dragPitch + dy * 0.004)); },
    dragEnd() { dragging = false; },
    resetDrag() { dragYaw = 0; dragPitch = 0; },
  };
}
