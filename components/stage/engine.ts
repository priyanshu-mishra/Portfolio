/**
 * The WebGL stage. Dynamically imported by Stage.tsx after idle, and only when WebGL2 is available,
 * so three.js never lands in the initial bundle. One clock: gsap.ticker.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { emit, introRunning, live, on, type World, readShotsMode, setIntroPhase, splash } from './bridge';
import { chooseEngine, createClassicBody, type Body } from './body';
import { createSimBody } from './sim';
import { exposeQa } from './qa';
import { PLACES, greatCircleKm, km } from '@/content/path';
import { LINE_HALF, onSphere } from './organism';
import { createGlobe, subsolar } from './globe';
import { flagSvg } from './flags';
import { createCameraRig, INTRO_DIST } from './camera';
import { sampleHero } from './intro';
import { createFormLoader } from './form-loader';
import { createNetwork } from './network';
import { createSky } from './sky';
import { createHorizon } from './horizon';
import { createLivingDrive } from './living-drive';
import { createRibbon } from './ribbon';
import { createWorkModels } from './work-models';
import { createToys } from './toys';
import { createHeroModels } from './hero-models';
import { worldLook, type WorkPalette } from './worlds';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';

/** Work forms by project index (content terrainIndex). */
const WORK_FORMS = ['vessel', 'arena', 'signal', 'stacks', 'rails', 'roots', 'reader', 'veritas'] as const;
const ANSWERS = new Set(['ai', 'safety', 'marbles', 'tides', 'lens', 'chimes', 'layout']);
/** How far the globe's solid parts have arrived: only once its dots have, and gone before they leave. */
const solid = (p: number) => { const u = Math.min(1, Math.max(0, p < 1 ? (p - 0.8) / 0.2 : 1 - (p - 1) / 0.35)); return u * u * (3 - 2 * u); };

const NON_DRAG = 'a, button, input, textarea, select, summary, label, [role="tab"], [role="dialog"], table, header, .col, .wide, .hud';

export interface StageOptions { palette?: WorkPalette; onFallback?: () => void }

function pickBody(renderer: THREE.WebGLRenderer): Body {
  let body: Body | null = null;
  if (chooseEngine(renderer) === 'sim') { try { body = createSimBody(renderer); } catch { body = null; } }
  body ??= createClassicBody();
  live.engine = body.kind; live.tier = body.tier;
  live.debug.engine = body.kind; live.debug.tier = body.tier; live.debug.particles = body.count;
  return body;
}

function buildScene(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  const rig = new THREE.Group();
  scene.add(rig);
  const body = pickBody(renderer);
  const { geo, material, uniforms } = body;
  rig.add(body.points);
  const globe = createGlobe(rig, scene);
  const forms = createFormLoader(body);
  const horizon = createHorizon(scene, uniforms), ribbon = createRibbon(scene, uniforms.uRes), drive = createLivingDrive(body), sky = createSky(scene, uniforms), net = createNetwork(rig, uniforms);
  const models = createWorkModels(rig);
  const toys = createToys(rig), heroes = createHeroModels(rig, drive.days);
  const cam = createCameraRig(camera, rig);
  const dispose = () => { forms.dispose(); horizon.dispose(); ribbon.dispose(); drive.dispose(); sky.dispose(); net.dispose(); body.dispose(); globe.dispose(); models.dispose(); toys.dispose(); heroes.dispose(); };
  return { scene, camera, rig, body, geo, material, uniforms, forms, horizon, ribbon, drive, sky, net, globe, models, toys, heroes, cam, dispose };
}

export function startStage(canvas: HTMLCanvasElement, opts: StageOptions = {}) {
  if (opts.palette) live.palette = opts.palette;
  live.shotsMode = readShotsMode();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  let S = buildScene(renderer);
  let viewCam: THREE.Camera | null = null, offDirector: (() => void) | null = null, offQa: (() => void) | null = null;
  let width = 1, height = 1, aspect = 1, paused = false, losses = 0, dead = false;
  let heroK = 0, netK = 1, lastScrollY = window.scrollY, sv = 0, w1Now = 0, hoverPin = -1;
  // names the pin under the pointer; aria-hidden because every place is also a real button in Path
  const pinLabel = document.createElement('div');
  pinLabel.className = 'pinlabel mono'; pinLabel.hidden = true; pinLabel.setAttribute('aria-hidden', 'true');
  document.body.appendChild(pinLabel);
  const pinFlag = document.createElement('div');
  pinFlag.className = 'pinflag'; pinFlag.hidden = true; pinFlag.setAttribute('aria-hidden', 'true');
  document.body.appendChild(pinFlag);
  let lastFlagCity = -1;
  let ripX = 0, lastRipple = -9, t = 0, lastSplash = 0;
  const tmpC = new THREE.Color(), prevCamPos = new THREE.Vector3(), camDelta = new THREE.Vector3(), camVelTmp = new THREE.Vector2();
  let hasPrevCam = false;
  // the OS setting, unless the palette has overridden it for this session
  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  live.reduced = reducedMotion();
  const onReduced = () => { live.reduced = reducedMotion(); };
  reducedMq.addEventListener('change', onReduced);
  window.addEventListener(MOTION_CHANGE, onReduced);
  let fpsAcc = 0, fpsN = 0, lastEdge = 0;
  /** The hub's sections, top to bottom. */
  const ORDER: World[] = ['about', 'path', 'work', 'side', 'about'];

  // ── opening sequence (first hub visit per session; components/chrome/Intro.tsx owns the overlay) ──
  // gather: the camera flies through the stars toward a spiral of dust; hold: inside it, the dots link up into
  // the network; fly: light opens from its centre, night turns to paper, and a third of the dots cross to the
  // heading's letters; land: the DOM heading fades in under them; settle: they let go and the page rises.
  const FLIGHT = 1.9, LINK = 1.05, FRONT = 0.85, NAME_AT = 0.25, LANDING = 1.05, LAND = 0.2, SETTLE = 0.65; // about 5 s in all
  /** Distance to the heart of the spiral (chunks.ts puts it at 37). */
  const TRAVEL = 34;
  let it = 0, dpr = 1, heroDot = 1.6, heroOk = false, preparing = false;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const dotFor = (inkPerParticle: number) => Math.min(2.4, Math.max(1.05, 1.9 * Math.sqrt(inkPerParticle)));
  function prepareIntro() {
    if (preparing) return;
    preparing = true;
    S.forms.show(0, 'network', true);
    // the flight can start at once: the network has three seconds to arrive before the dots need it
    it = 0;
    setIntroPhase('gather');
  }
  /** Measured as the light opens, when the page's layout and fonts have settled. */
  function prepareHero() {
    const h = sampleHero(width, height, S.body.capacity);
    heroOk = !!h;
    if (!h) return;
    (S.geo.getAttribute('aHero') as THREE.BufferAttribute).copyArray(h.ndc).needsUpdate = true;
    heroDot = dotFor(h.inkPerParticle / 0.34);
  }
  const offIntro = on('intro', (ph) => { if (ph === 'wait') prepareIntro(); });

  function resize() {
    width = window.innerWidth; height = window.innerHeight; aspect = width / height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    S.camera.aspect = aspect; S.camera.updateProjectionMatrix();
    S.uniforms.uPx.value = (dpr * height) / 900;
    S.uniforms.uAspect.value = aspect;
    renderer.getDrawingBufferSize(S.uniforms.uRes.value);
    live.wide = width >= 860;
  }

  const setSun = () => { const [lat, lon] = subsolar(new Date()); S.uniforms.uSun.value.set(...onSphere(lat, lon, 1)); };

  // ── pointer: parallax, repulsion, ripple, pin picking, globe drag ──
  let drag: { x: number; y: number; moved: number; at: number } | null = null;
  const isNonDrag = (el: EventTarget | null) => el instanceof Element && !!el.closest(NON_DRAG);

  function onMove(e: PointerEvent) {
    live.px = e.clientX / width - 0.5; live.py = e.clientY / height - 0.5;
    live.free = !isNonDrag(e.target);
    if (e.pointerType === 'mouse' || drag) { live.ndcX = live.px * 2; live.ndcY = -live.py * 2; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      S.cam.dragBy(dx, dy, (e.timeStamp - drag.at) / 1000); drag.at = e.timeStamp;
      return;
    }
    // Hover only highlights and names a pin. Flying on hover turned the globe under the pointer,
    // so sweeping toward Frankfurt across London ended on London. A click flies.
    if (w1Now > 0.5 && e.pointerType !== 'touch') {
      const idx = isNonDrag(e.target) ? -1 : S.globe.pick(e.clientX, e.clientY);
      if (idx !== hoverPin) setHover(idx);
      if (idx >= 0) placePinLabel(idx);
    } else if (hoverPin !== -1) setHover(-1);
    // Contact: a ripple leaves the pointer along the horizon
    if (live.world === 'about' && live.p > 3.5 && t - lastRipple > 0.6) {
      const dist = S.camera.position.length();
      const halfW = dist * Math.tan(THREE.MathUtils.degToRad(S.camera.fov / 2)) * aspect / Math.max(S.rig.scale.x, 1e-3);
      const x = Math.max(-LINE_HALF, Math.min(LINE_HALF, live.px * 2 * halfW - S.rig.position.x));
      if (Math.abs(x - ripX) > 0.15 || t - lastRipple > 2.5) { ripX = x; lastRipple = t; S.uniforms.uRipX.value = x; S.uniforms.uRipAge.value = 0; }
    }
  }
  function onDown(e: PointerEvent) {
    if (e.button !== 0 || w1Now < 0.6 || isNonDrag(e.target)) return;
    const disc = S.globe.screenDisc(S.camera, width, height);
    if ((e.clientX - disc.x) ** 2 + (e.clientY - disc.y) ** 2 > (disc.r * 1.05) ** 2) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0, at: e.timeStamp };
    S.cam.dragStart();
    document.body.classList.add('dragging');
    if (e.pointerType !== 'touch') e.preventDefault(); // a finger moving up or down still scrolls (path.css)
  }
  function onUp(e: PointerEvent) {
    if (!drag) return;
    const click = drag.moved < 5;
    drag = null; S.cam.dragEnd(); document.body.classList.remove('dragging');
    // pick again at the release point: the pin under the cursor now, not whichever was hovered last
    const idx = click ? S.globe.pick(e.clientX, e.clientY) : -1;
    if (idx >= 0) { setHover(-1); emit('pinClick', idx); }
    else if (click && !live.reduced) S.globe.tap((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2, S.camera);
    if (e.pointerType !== 'mouse') onLeave();
  }
  function setHover(idx: number) {
    hoverPin = idx;
    S.globe.setHover(idx);
    document.body.classList.toggle('pin-hover', idx >= 0);
    pinLabel.hidden = idx < 0;
    if (idx >= 0) pinLabel.textContent = `${PLACES[idx].name}, ${PLACES[idx].when}${idx === live.city ? '' : `. ${km(greatCircleKm(PLACES[live.city], PLACES[idx]))} km from ${PLACES[live.city].name}`}`;
    emit('pinHover', idx);
  }
  function placePinLabel(idx: number) {
    const p = S.globe.pinScreen(idx);
    pinLabel.style.transform = `translate3d(${Math.max(8, p.x + 24 + pinLabel.offsetWidth > width ? p.x - 14 - pinLabel.offsetWidth : p.x + 14).toFixed(1)}px, ${(p.y - 8).toFixed(1)}px, 0)`;
  }
  function onLeave() { live.ndcX = 9; live.ndcY = 9; }

  // ── frame ──
  function tick(_time: number, deltaMs: number) {
    if (paused || dead || document.hidden || live.hold) return;
    const real = Math.min(deltaMs / 1000, 0.25), dt = Math.min(real, 1 / 30);
    const reduced = live.reduced;
    const U = S.uniforms;
    const k = reduced ? 1 : 1 - Math.exp(-4.5 * real);

    const vy = window.scrollY, rawV = real > 0 ? (vy - lastScrollY) / real : 0;
    lastScrollY = vy;
    sv += (rawV - sv) * (1 - Math.exp(-5 * real));
    if (reduced) sv = 0;

    // inner routes: ease into the quiet strip (about 0.9 s), hold the page's shape
    const inRoom = live.mode === 'room';
    live.roomK = reduced ? (inRoom ? 1 : 0) : live.roomK + ((inRoom ? 1 : 0) - live.roomK) * (1 - Math.exp(-4 * real));
    if (Math.abs(live.roomK - (inRoom ? 1 : 0)) < 1e-3) live.roomK = inRoom ? 1 : 0;
    const room = live.roomK;
    const goal = inRoom ? live.roomShape : live.goalP;
    live.p = reduced ? Math.round(goal) : live.p + (goal - live.p) * (1 - Math.exp(-6 * real));
    if (!reduced) t += dt;
    U.uT.value = t; U.uP.value = live.p;
    live.transit = reduced ? 0 : live.transit * Math.exp(-1.5 * real);
    U.uRipAge.value += dt;
    if (splash.seq !== lastSplash) { lastSplash = splash.seq; U.uRipX.value = (splash.x * 2 - 1) * LINE_HALF; U.uRipAge.value = 0; }

    // opening sequence timeline, on the same clock
    const ip = live.intro.phase;
    if (introRunning(ip)) {
      it += Math.min(real, 0.05); // a dropped frame slows the opening; it never skips part of it
      const t1 = FLIGHT + LINK, t2 = t1 + NAME_AT + LANDING, t3 = t2 + LAND, t4 = t3 + SETTLE, tau = it - t1;
      if (ip === 'gather' && it >= FLIGHT) setIntroPhase('hold');
      else if (ip === 'hold' && it >= t1) { prepareHero(); setIntroPhase('fly'); }
      else if (ip === 'fly' && it >= t2) setIntroPhase('land');
      else if (ip === 'land' && it >= t3) setIntroPhase('settle');
      // unhurried, then fast, then braking inside the spiral
      const u = clamp01(it / FLIGHT);
      U.uFlight.value = TRAVEL * (0.14 * u + 0.86 * u * u * u * (u * (u * 6 - 15) + 10)) + it * 0.2;
      U.uWarp.value = 16 * u * u * (1 - u) * (1 - u) * 0.95;
      U.uGather.value = clamp01((it - FLIGHT + 0.25) / LINK);
      U.uLand.value = clamp01((tau - NAME_AT) / LANDING);
      U.uIntro.value = heroOk || tau < 0 ? Math.max(1e-3, 1 - clamp01((it - t3) / SETTLE)) : 1e-3;
      if (it >= t4) setIntroPhase('done');
    }
    const opening = introRunning(live.intro.phase);
    if (!opening) { U.uIntro.value = 0; U.uGather.value = 1; U.uFlight.value = 0; U.uWarp.value = 0; U.uLand.value = 1; U.uWipe.value.set(0, 0, 0, 0); }
    const nameVis = opening ? 1 : 0;

    const p = live.p;
    const w: [number, number, number, number, number] = [0, 1, 2, 3, 4].map((n) => Math.max(0, 1 - Math.abs(p - n))) as [number, number, number, number, number];
    w1Now = w[1];

    const { subject, dof, focusBias } = S.cam.update({ dt, real, t, p, w, sv, reduced, room, scroll: clamp01(vy / height), read: inRoom ? clamp01((vy - height) / Math.max(1, document.documentElement.scrollHeight - 2 * height)) : 0 });
    // shift the view so the subject sits in the middle of the top 28vh strip
    // a project room fills the screen: the subject sits right of the title, or above it on a phone
    const hero = inRoom && live.world === 'work';
    heroK += ((hero ? 1 : 0) - heroK) * (reduced ? 1 : 1 - Math.exp(-5 * real));
    if (room > 0) S.camera.setViewOffset(width, height, -room * heroK * (live.wide ? 0.2 : 0) * width, room * (0.36 * (1 - heroK) + (live.wide ? 0 : 0.25) * heroK) * height, width, height);
    else if (opening) {
      // in the night the network hangs in the middle of the screen; it slides to its place as the name lands
      const e = clamp01((it - FLIGHT - LINK - NAME_AT) / LANDING), home = 1 - e * e * (3 - 2 * e), near = clamp01((it - FLIGHT + 0.25) / (LINK + 0.5));
      S.camera.clearViewOffset(); S.camera.translateZ(3.4 * Math.pow(1 - near, 3)); S.camera.updateMatrixWorld();
      const c = S.net.centre(S.camera), cx = c.x, cy = c.y;
      S.camera.setViewOffset(width, height, cx * width * 0.5 * home, -cy * height * 0.5 * home, width, height);
      // the light starts at the centre node and slows as it reaches the corners
      const f = clamp01((it - FLIGHT - LINK) / FRONT), far = Math.hypot(aspect, 1) * 1.7;
      U.uWipe.value.set(cx * (1 - home) * aspect, cy * (1 - home), f > 0 ? far * f * f * (3 - 2 * f) : 0, f < 1 || home > 0.02 ? 1 : 0);
      S.sky.mesh.visible = f < 1; S.sky.setFov(S.camera.fov);
    } else if (S.camera.view?.enabled) S.camera.clearViewOffset();
    if (!opening) S.sky.mesh.visible = false;

    // camera velocity for shutter blur & speed-linked grain (disabled on intro, reduced motion, or legacy shots)
    if (hasPrevCam && real > 1e-4 && !reduced && !introRunning(live.intro.phase) && live.shotsMode !== 'legacy') {
      camDelta.copy(S.camera.position).sub(prevCamPos);
      const speed = Math.min(1.5, camDelta.length() / real * 0.14);
      live.camSpeed += (speed - live.camSpeed) * (1 - Math.exp(-8 * real));
      const uCamVel = (U as Record<string, THREE.IUniform>).uCamVel;
      if (uCamVel) {
        const vx = Math.max(-1, Math.min(1, camDelta.x / real * 0.12));
        const vy = Math.max(-1, Math.min(1, camDelta.y / real * 0.12));
        (uCamVel.value as THREE.Vector2).lerp(camVelTmp.set(vx, -vy), 1 - Math.exp(-10 * real));
      }
      document.documentElement.style.setProperty('--grain-boost', (0.04 * Math.min(1, live.camSpeed)).toFixed(4));
    } else {
      live.camSpeed = 0;
      const uCamVel = (U as Record<string, THREE.IUniform>).uCamVel;
      if (uCamVel) (uCamVel.value as THREE.Vector2).set(0, 0);
      document.documentElement.style.removeProperty('--grain-boost');
    }
    prevCamPos.copy(S.camera.position);
    hasPrevCam = true;

    // two worlds share the screen while a horizon crosses it: this one above, the next one below
    const edge = S.horizon.update(t, width, height, live.mode === 'hub' && !opening && !!document.getElementById('about')), look = (x: World) => worldLook(x, live.palette, live.proj, live.sideForm, live.heroForm);
    const W = look(edge ? ORDER[edge - 1] : live.world), snapTo = edge !== lastEdge ? 1 : k * 0.8; lastEdge = edge;
    U.uColor.value.lerp(tmpC.set(W.c), snapTo); U.uColor2.value.lerp(tmpC.set(W.c2), snapTo); U.uAdd.value += ((W.add ? 1 : 0) - U.uAdd.value) * snapTo;
    if (edge) { const B = look(ORDER[edge]); U.uColorB.value.set(B.c); U.uColorB2.value.set(B.c2); U.uAddB.value = B.add ? 1 : 0; U.uAlphaB.value = B.alpha * U.uAlpha.value / Math.max(0.1, W.alpha); }
    const seen = live.wide || inRoom ? 1 : live.seen;
    // reduced alpha in the strip, quieter still once the page scrolls under it
    const under = 1 - 0.7 * Math.min(1, vy / (0.28 * height));
    const roomAlpha = 1 + ((hero ? 0.8 - 0.3 * clamp01(vy / height - 0.4) : 0.5 * under) - 1) * room;
    U.uAlpha.value += (W.alpha * (0.24 + 0.76 * seen) * roomAlpha - U.uAlpha.value) * k;
    U.uSize.value += (W.size - U.uSize.value) * k;
    for (let j = 0; j < 6; j++) U.uProj.value[j] += ((live.proj === j ? 1 : 0) - U.uProj.value[j]) * k * 0.8;
    const kb = reduced ? 1 : k * 2;
    U.uBeat.value += (live.beat - U.uBeat.value) * kb;
    U.uBass.value += (live.bass - U.uBass.value) * kb;
    U.uMid.value += (live.mid - U.uMid.value) * kb;
    U.uHigh.value += (live.high - U.uHigh.value) * kb;
    const focusGoal = subject + focusBias - (live.proj >= 0 ? 0.6 * w[2] : 0);
    U.uFocus.value += (focusGoal - U.uFocus.value) * k;
    // the playground's lens: wide open blurs, stopped down keeps everything sharp
    U.uDof.value = live.sideForm === 'iris' ? dof * (1 + w[3] * (2.4 * (1 - live.toy.stop) - 0.9)) : dof;
    // forms that answer the pointer themselves need no hole punched under it
    U.uRepel.value = reduced ? 0 : (1 - room) * (1 - 0.8 * w[0] * netK) * (1 - (ANSWERS.has(live.heroForm) ? w[0] : 0));
    U.uNameZ.value = INTRO_DIST;
    U.uNameSize.value = (heroDot * dpr * INTRO_DIST) / Math.max(1e-3, U.uSize.value * U.uPx.value);
    U.uPtr.value.set(live.ndcX, live.ndcY);

    // which form each section holds
    S.forms.show(0, live.heroForm); S.forms.show(2, live.proj >= 0 ? WORK_FORMS[live.proj] : 'thread'); S.forms.show(3, live.sideForm); S.forms.show(4, 'line');
    S.drive.update(w[0] > 0.5 ? live.heroForm : live.proj >= 0 ? WORK_FORMS[live.proj] : 'thread', dt, t, reduced, S.camera, S.rig);
    S.ribbon.update(live.mode === 'hub' && live.proj >= 0 && w[2] > 0.5, dt, reduced ? 9 : t, S.rig, U.uColor.value, dpr);
    const L = (U as Record<string, THREE.IUniform>).uLive?.value as THREE.Vector3 | undefined;
    if (L) { L.set(live.heroForm === 'network' ? 0.014 : 0, 0, L.z + ((live.sideForm === 'waves' ? 1 : 0) - L.z) * k); (U as Record<string, THREE.IUniform>).uBand.value = 0; }

    // the network's lines and names: drawn on as the dots link up, named once the page has settled
    const netGoal = live.heroForm === 'network' ? 1 : 0;
    netK += (netGoal - netK) * (reduced ? 1 : 1 - Math.exp(-(netGoal ? 2.6 : 7) * real));
    S.net.update(w[0] * w[0] * netK * (1 - room), opening ? clamp01((it - FLIGHT - 0.45) / LINK) : 1, (opening ? clamp01((it - FLIGHT - LINK - NAME_AT - LANDING - LAND) / SETTLE) : 1) * clamp01(1 - vy / (0.3 * height)), real, S.camera, width, height);
    S.globe.update(solid(p), real, t, S.camera, width, height, reduced, U.uSun.value); U.uHand.value.copy(S.globe.hand);
    const showFlag = w[1] > 0.25 && room < 0.1 && !introRunning(live.intro.phase) && live.shotsMode !== 'legacy' && hoverPin !== live.city && S.globe.pinHemi(live.city) > 0.35;
    if (showFlag) {
      if (live.city !== lastFlagCity) {
        lastFlagCity = live.city;
        pinFlag.innerHTML = flagSvg(PLACES[live.city].country);
      }
      const fp = S.globe.pinScreen(live.city);
      const fx = Math.max(8, Math.min(width - 28, fp.x + 11));
      const fy = Math.max(8, Math.min(height - 20, fp.y - 14));
      const hemi = S.globe.pinHemi(live.city);
      const op = Math.max(0, Math.min(0.84, w[1] * w[1] * hemi * (1 - live.transit * 0.85) * 0.84));
      pinFlag.hidden = op < 0.03;
      pinFlag.style.opacity = op.toFixed(3);
      pinFlag.style.transform = `translate3d(${fx.toFixed(1)}px, ${fy.toFixed(1)}px, 0)`;
    } else {
      pinFlag.hidden = true;
      pinFlag.style.opacity = '0';
    }
    S.models.update(w[2] * (1 - nameVis), real, t, reduced, S.drive.hero);
    S.heroes.update(clamp01((w[0] - 0.4) / 0.5) * (1 - nameVis) * (1 - room), live.heroForm, real, t, reduced, S.drive.hero);
    S.toys.update(clamp01((w[3] - 0.5) / 0.35) * (1 - nameVis), real, t, reduced);
    // while the overlay waits for the name to be sampled, draw nothing: the SVG name is the picture
    S.body.step(renderer, { dt, real, t, reduced, introRunning: introRunning(live.intro.phase), additive: W.add });
    if (live.intro.phase !== 'wait') renderer.render(S.scene, viewCam ?? S.camera);
    else renderer.clear();
    if (live.snap) { live.snap(canvas); live.snap = null; }

    const D = live.debug;
    if (D.on) {
      fpsAcc += real; fpsN++;
      if (fpsAcc >= 0.5) { D.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
      D.focus = U.uFocus.value; D.particles = S.body.count; D.engine = S.body.kind; D.tier = S.body.tier;
      D.cx = S.camera.position.x; D.cy = S.camera.position.y; D.cz = S.camera.position.z;
    }
  }

  // ── context loss: rebuild on restore; after a second loss fall back to type and colour only ──
  function onLost(e: Event) {
    e.preventDefault();
    paused = true; losses++;
    if (losses >= 2) { stop(); opts.onFallback?.(); }
  }
  function onRestored() {
    if (dead) return;
    S.dispose();
    S = buildScene(renderer);
    resize(); setSun();
    paused = false;
    // the rebuilt body has no name samples: finish the opening sequence instead of replaying it
    if (live.intro.phase !== 'off' && live.intro.phase !== 'fallback') setIntroPhase('done');
  }

  resize(); setSun();
  if (live.intro.phase === 'wait') prepareIntro(); // after resize: the samples need the real viewport
  const sunTimer = window.setInterval(setSun, 60000);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  document.documentElement.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  gsap.ticker.add(tick);
  live.running = true;
  document.body.classList.add('staged');
  offQa = exposeQa({ engine: () => S.body.kind, tier: () => S.body.tier, count: () => S.body.count, globe: () => S.globe, camera: () => S.camera });
  // director mode: dev only; the branch (and the chunk behind it) is removed from production builds
  if (process.env.NODE_ENV !== 'production' && new URLSearchParams(location.search).has('director')) {
    import('./director').then((m) => {
      if (dead) return;
      offDirector = m.mountDirector({ scene: S.scene, camera: S.camera, renderer, canvas, cam: S.cam, setViewCamera: (c) => { viewCam = c; } });
    });
  }

  function stop() {
    if (dead) return;
    dead = true; live.running = false;
    document.body.classList.remove('staged');
    offIntro(); offQa?.(); offDirector?.(); viewCam = null;
    if (live.intro.phase === 'wait' || introRunning(live.intro.phase)) setIntroPhase('done');
    gsap.ticker.remove(tick);
    window.clearInterval(sunTimer);
    pinLabel.remove();
    pinFlag.remove();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    reducedMq.removeEventListener('change', onReduced);
    window.removeEventListener(MOTION_CHANGE, onReduced);
    document.body.classList.remove('pin-hover', 'dragging');
    document.documentElement.style.removeProperty('--grain-boost');
    live.camSpeed = 0;
    S.dispose();
    renderer.dispose();
  }
  return stop;
}
