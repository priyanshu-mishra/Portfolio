/**
 * The WebGL stage. Dynamically imported by Stage.tsx after idle, and only when WebGL2 is available,
 * so three.js never lands in the initial bundle. One clock: gsap.ticker.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { emit, introRunning, live, on, readShotsMode, setIntroPhase, splash } from './bridge';
import { chooseEngine, createClassicBody, type Body } from './body';
import { createSimBody } from './sim';
import { exposeQa } from './qa';
import { PLACES } from '@/content/path';
import { LINE_HALF, onSphere } from './organism';
import { createGlobe, subsolar } from './globe';
import { flagSvg } from './flags';
import { createConstellation } from './constellation';
import { createCameraRig, introPose, INTRO_DIST } from './camera';
import { sampleHero, sampleName, type NameSamples } from './intro';
import { prefetchDepthAsset } from './depth';
import { createLinks } from './links';
import { createSwarm } from './swarm';
import { createWorkDistricts } from './districts';
import { createSideSet } from './side-set';
import { createContactSet } from './contact-set';
import { worldLook, type WorkPalette } from './worlds';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';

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

function buildScene(labelHost: HTMLElement | null, renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  const rig = new THREE.Group();
  scene.add(rig);
  const body = pickBody(renderer);
  const { geo, material, uniforms } = body;
  rig.add(body.points);
  const globe = createGlobe(rig);
  const constellation = createConstellation(rig, body.shell, labelHost);
  const links = createLinks(rig);
  const swarm = createSwarm(rig);
  const districts = createWorkDistricts(rig, swarm, links);
  const sideSet = createSideSet(rig);
  const contactSet = createContactSet(rig);
  const cam = createCameraRig(camera, rig);
  const dispose = () => { body.dispose(); globe.dispose(); constellation.dispose(); districts.dispose(); sideSet.dispose(); contactSet.dispose(); swarm.dispose(); links.dispose(); };
  return { scene, camera, rig, body, geo, material, uniforms, globe, constellation, districts, sideSet, contactSet, swarm, links, cam, dispose };
}

export function startStage(canvas: HTMLCanvasElement, labelHost: HTMLElement | null, opts: StageOptions = {}) {
  if (opts.palette) live.palette = opts.palette;
  live.shotsMode = readShotsMode();
  if (live.shotsMode !== 'legacy') prefetchDepthAsset('portrait', false, 128);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  let S = buildScene(labelHost, renderer);
  let viewCam: THREE.Camera | null = null, offDirector: (() => void) | null = null, offQa: (() => void) | null = null;
  let width = 1, height = 1, aspect = 1, paused = false, losses = 0, dead = false;
  let lastScrollY = window.scrollY, sv = 0, w1Now = 0, hoverPin = -1;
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
  let fpsAcc = 0, fpsN = 0;

  // ── opening sequence (first hub visit per session; components/chrome/Intro.tsx owns the overlay) ──
  // gather: hold portrait relief briefly (0.68 s), then converge into the name; hold: shimmer; fly: pull back onto h1
  const PORTRAIT_LINGER = 0.68, GATHER = 1.48, FLY = 1.15, LAND = 0.28, SETTLE = 0.9;
  let it = 0, hold = 0.4, nameDot = 1.6, heroDot = 1.6, dpr = 1, preparing = false, heroOk = false;
  let samples: NameSamples | null = null;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const dotFor = (inkPerParticle: number) => Math.min(2.4, Math.max(1.05, 1.9 * Math.sqrt(inkPerParticle)));
  function prepareIntro() {
    if (preparing) return;
    preparing = true;
    sampleName(width, height, introPose(live.wide), S.body.capacity).then((r) => {
      preparing = false;
      if (dead || live.intro.phase !== 'wait') return;
      if (!r) { setIntroPhase('fallback'); return; }
      samples = r;
      const g = S.geo;
      (g.getAttribute('aName') as THREE.BufferAttribute).copyArray(r.name).needsUpdate = true;
      (g.getAttribute('aFrom') as THREE.BufferAttribute).copyArray(r.from).needsUpdate = true;
      // dots small enough to read as type, never thinner than a hairline
      nameDot = dotFor(r.inkPerParticle);
      // arriving late: keep the hold short so the page is never held back for long
      hold = performance.now() > 1600 ? 0.12 : 0.4;
      it = 0;
      setIntroPhase('gather');
    }, () => { preparing = false; if (live.intro.phase === 'wait') setIntroPhase('fallback'); });
  }
  /** Measured as the flight starts, when the page's layout and fonts have settled. */
  function prepareHero() {
    heroOk = false;
    if (!samples) return;
    const h = sampleHero(width, height, samples.uv); // samples.uv has body.capacity entries
    if (!h) return;
    (S.geo.getAttribute('aHero') as THREE.BufferAttribute).copyArray(h.ndc).needsUpdate = true;
    heroDot = dotFor(h.inkPerParticle);
    heroOk = true;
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
    live.wide = width >= 860;
  }

  const setSun = () => { const [lat, lon] = subsolar(new Date()); S.uniforms.uSun.value.set(...onSphere(lat, lon, 1)); };

  // ── pointer: parallax, repulsion, ripple, pin picking, globe drag ──
  let drag: { x: number; y: number; moved: number } | null = null;
  const isNonDrag = (el: EventTarget | null) => el instanceof Element && !!el.closest(NON_DRAG);

  function onMove(e: PointerEvent) {
    live.px = e.clientX / width - 0.5; live.py = e.clientY / height - 0.5;
    if (e.pointerType === 'mouse') { live.ndcX = live.px * 2; live.ndcY = -live.py * 2; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      S.cam.dragBy(dx, dy);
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
    if (e.button !== 0 || e.pointerType === 'touch' || w1Now < 0.6 || isNonDrag(e.target)) return;
    const disc = S.globe.screenDisc(S.camera, width, height);
    if ((e.clientX - disc.x) ** 2 + (e.clientY - disc.y) ** 2 > (disc.r * 1.05) ** 2) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    S.cam.dragStart();
    document.body.classList.add('dragging');
    e.preventDefault();
  }
  function onUp(e: PointerEvent) {
    if (!drag) return;
    const click = drag.moved < 5;
    drag = null; S.cam.dragEnd(); document.body.classList.remove('dragging');
    // pick again at the release point: the pin under the cursor now, not whichever was hovered last
    const idx = click ? S.globe.pick(e.clientX, e.clientY) : -1;
    if (idx >= 0) { setHover(-1); emit('pinClick', idx); }
  }
  function setHover(idx: number) {
    hoverPin = idx;
    S.globe.setHover(idx);
    document.body.classList.toggle('pin-hover', idx >= 0);
    pinLabel.hidden = idx < 0;
    if (idx >= 0) pinLabel.textContent = `${PLACES[idx].name} · ${PLACES[idx].when}`;
    emit('pinHover', idx);
  }
  function placePinLabel(idx: number) {
    const p = S.globe.pinScreen(idx);
    pinLabel.style.transform = `translate3d(${(p.x + 14).toFixed(1)}px, ${(p.y - 8).toFixed(1)}px, 0)`;
  }
  function onLeave() { live.ndcX = 9; live.ndcY = 9; }

  // ── frame ──
  function tick(_time: number, deltaMs: number) {
    if (paused || dead || document.hidden) return;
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
    if (ip === 'wait') { U.uIntro.value = 1; U.uGather.value = 0; U.uShimmer.value = 0; U.uLand.value = 0; live.intro.cam = 1; }
    else if (introRunning(ip)) {
      it += real;
      U.uGather.value = inOut(clamp01((it - PORTRAIT_LINGER) / (GATHER - PORTRAIT_LINGER)));
      const t1 = GATHER + hold, t2 = t1 + FLY, t3 = t2 + (heroOk ? LAND : 0), t4 = t3 + (heroOk ? SETTLE : 0.5);
      if (ip === 'gather' && it >= GATHER) setIntroPhase('hold');
      else if (ip === 'hold' && it >= t1) { prepareHero(); setIntroPhase('fly'); }
      const f = clamp01((it - t1) / FLY);
      if (live.intro.phase === 'fly' && it >= t2) setIntroPhase(heroOk ? 'land' : 'settle');
      if (live.intro.phase === 'land' && it >= t3) setIntroPhase('settle');
      U.uShimmer.value = Math.sin(Math.PI * clamp01((it - GATHER * 0.6) / (hold + GATHER * 0.4)));
      live.intro.cam = 1 - inOut(f);
      if (heroOk) {
        // the name flies onto the heading, waits there while the DOM letters fade in, then lets go
        U.uLand.value = inOut(f);
        U.uIntro.value = 1 - inOut(clamp01((it - t3) / SETTLE));
      } else {
        // no heading to land on: the name dissolves straight into the body during the flight
        U.uLand.value = 0;
        U.uIntro.value = 1 - inOut(clamp01((f - 0.04) / 0.9));
      }
      if (it >= t4) setIntroPhase('done');
    }
    if (live.intro.phase !== 'wait' && !introRunning(live.intro.phase)) {
      U.uIntro.value = 0; U.uGather.value = 1; U.uShimmer.value = 0; U.uLand.value = 0; live.intro.cam = 0;
    }
    const nameVis = U.uIntro.value;

    const p = live.p;
    const w: [number, number, number, number, number] = [0, 1, 2, 3, 4].map((n) => Math.max(0, 1 - Math.abs(p - n))) as [number, number, number, number, number];
    w1Now = w[1];

    const { subject, dof, focusBias } = S.cam.update({ dt, real, t, p, w, sv, reduced, room });
    // shift the view so the subject sits in the middle of the top 28vh strip
    if (room > 0) S.camera.setViewOffset(width, height, 0, room * 0.36 * height, width, height);
    else if (S.camera.view?.enabled) S.camera.clearViewOffset();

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

    const W = worldLook(live.world, live.palette);
    U.uColor.value.lerp(tmpC.set(W.c), k * 0.8);
    U.uColor2.value.lerp(tmpC.set(W.c2), k * 0.8);
    const seen = live.wide || inRoom ? 1 : live.seen;
    // reduced alpha in the strip, quieter still once the page scrolls under it
    const under = 1 - 0.7 * Math.min(1, vy / (0.28 * height));
    const roomAlpha = 1 + (0.5 * under - 1) * room;
    U.uAlpha.value += (W.alpha * (0.24 + 0.76 * seen) * roomAlpha - U.uAlpha.value) * k;
    U.uSize.value += (W.size - U.uSize.value) * k;
    const blend = W.add ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (S.material.blending !== blend) { S.material.blending = blend; S.material.needsUpdate = true; }
    for (let j = 0; j < 6; j++) U.uProj.value[j] += ((live.proj === j ? 1 : 0) - U.uProj.value[j]) * k * 0.8;
    const kb = reduced ? 1 : k * 2;
    U.uBeat.value += (live.beat - U.uBeat.value) * kb;
    U.uBass.value += (live.bass - U.uBass.value) * kb;
    U.uMid.value += (live.mid - U.uMid.value) * kb;
    U.uHigh.value += (live.high - U.uHigh.value) * kb;
    const focusGoal = subject + focusBias - (live.proj >= 0 ? 0.6 * w[2] : 0);
    U.uFocus.value += (focusGoal - U.uFocus.value) * k;
    U.uDof.value = dof;
    U.uRepel.value = reduced ? 0 : 1 - room;
    U.uNameZ.value = INTRO_DIST;
    const dot = nameDot + (heroDot - nameDot) * U.uLand.value;
    U.uNameSize.value = (dot * dpr * INTRO_DIST) / Math.max(1e-3, U.uSize.value * U.uPx.value);
    U.uPtr.value.set(live.ndcX, live.ndcY);

    S.globe.update(w[1], real, t, S.camera, width, height, reduced, U.uSun.value);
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
    S.constellation.update(w[0] * (1 - nameVis), t, S.camera, width, height, aspect);
    S.districts.update({
      dt, real, t, w2: w[2] * (1 - nameVis), room, px: live.px,
      pxScale: U.uPx.value, reduced, enabled: live.shotsMode !== 'legacy', palette: live.palette,
    });
    S.sideSet.update(w[3] * (1 - nameVis), t, room, reduced, live.shotsMode !== 'legacy');
    S.contactSet.update(w[4] * (1 - nameVis), t, room, reduced, live.shotsMode !== 'legacy');
    // while the overlay waits for the name to be sampled, draw nothing: the SVG name is the picture
    S.body.step(renderer, { dt, real, t, reduced, introRunning: introRunning(live.intro.phase), additive: W.add });
    if (live.intro.phase !== 'wait') renderer.render(S.scene, viewCam ?? S.camera);
    else renderer.clear();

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
    S = buildScene(labelHost, renderer);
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
