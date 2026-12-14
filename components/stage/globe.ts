import * as THREE from 'three';
import { PLACES, ROUTE_IDS, ROUTE_STOP, placeIndex, placeThreads } from '@/content/path';
import { GLOBE_R, onSphere } from './organism';
import { dashedFrag, lineFrag, orbitVert, routeVert } from './shaders/globe-lines';
import { live } from './bridge';
import { createDiorama } from './diorama';
import { createAtmosphere } from './atmosphere';
import { createCityLights } from './city-lights';
import { createTrails } from './trails';

const v3 = (lat: number, lon: number, r = GLOBE_R) => new THREE.Vector3(...onSphere(lat, lon, r));
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sub-solar point for a UTC instant (declination plus equation of time); good to a fraction of a degree. */
export function subsolar(date: Date): [number, number] {
  const doy = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000;
  const decl = -23.44 * Math.cos(((2 * Math.PI) / 365) * (doy + 10));
  const B = ((2 * Math.PI) / 365) * (doy - 81);
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const utcH = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const lon = ((-15 * (utcH - 12 + eot / 60) + 540) % 360) - 180;
  return [decl, lon];
}

function arc(a: THREE.Vector3, b: THREE.Vector3, lift: number, steps: number) {
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, v = a.clone().lerp(b, t);
    const len = Math.max(v.length(), 1e-4);
    pts.push(v.multiplyScalar((GLOBE_R * (1 + lift * Math.sin(Math.PI * t))) / len));
  }
  return pts;
}

/** Legs 4 and 5 are the 2026 Frankfurt → New York → Frankfurt loop; lifted differently so the loop reads as two arcs. */
const LEG_LIFT = [0.3, 0.3, 0.3, 0.3, 0.4, 0.22];

export function createGlobe(parent: THREE.Object3D) {
  const group = new THREE.Group();
  parent.add(group);
  const disposables: { dispose(): void }[] = [];
  let hovered = -1;
  const track = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  // pins: anchors solid, orbits hollow rings facing outward
  const dotGeo = track(new THREE.SphereGeometry(0.016, 16, 16));
  const ringGeo = track(new THREE.RingGeometry(0.02, 0.027, 36));
  const pins = PLACES.map((p) => {
    const mat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(p.tier === 'anchor' ? dotGeo : ringGeo, mat);
    mesh.position.copy(v3(p.lat, p.lon, GLOBE_R * 1.004));
    if (p.tier === 'orbit') mesh.lookAt(mesh.position.clone().multiplyScalar(2));
    group.add(mesh);
    return { mesh, mat, place: p, threads: placeThreads(p), hemi: 0, sx: 0, sy: 0 };
  });

  const haloMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false }));
  const halo = new THREE.Mesh(track(new THREE.RingGeometry(0.05, 0.056, 48)), haloMat);
  group.add(halo);
  const halo2Mat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false }));
  const halo2 = new THREE.Mesh(track(new THREE.RingGeometry(0.068, 0.074, 48)), halo2Mat);
  group.add(halo2);

  const lineUniforms = () => ({ uCenter: { value: new THREE.Vector3() }, uR: { value: GLOBE_R }, uColor: { value: new THREE.Color('#9DB8FF') }, uOpacity: { value: 0 } });

  // the primary route, as segments so legs never join; aLeg = leg + fraction
  const legs: THREE.Vector3[][] = [];
  const routePos: number[] = [], routeLeg: number[] = [];
  for (let i = 0; i < ROUTE_IDS.length - 1; i++) {
    const A = PLACES[placeIndex(ROUTE_IDS[i])], B = PLACES[placeIndex(ROUTE_IDS[i + 1])];
    const pts = arc(v3(A.lat, A.lon), v3(B.lat, B.lon), LEG_LIFT[i] ?? 0.3, 80);
    legs.push(pts);
    for (let k = 0; k < pts.length - 1; k++) {
      routePos.push(...pts[k].toArray(), ...pts[k + 1].toArray());
      routeLeg.push(i + k / 80, i + (k + 1) / 80);
    }
  }
  const routeGeo = track(new THREE.BufferGeometry());
  routeGeo.setAttribute('position', new THREE.Float32BufferAttribute(routePos, 3));
  routeGeo.setAttribute('aLeg', new THREE.Float32BufferAttribute(routeLeg, 1));
  const routeU = { ...lineUniforms(), uDraw: { value: 0 } };
  const routeMat = track(new THREE.ShaderMaterial({ uniforms: routeU, vertexShader: routeVert, fragmentShader: lineFrag, transparent: true, depthTest: false, depthWrite: false }));
  const route = new THREE.LineSegments(routeGeo, routeMat);
  route.frustumCulled = false;
  group.add(route);

  // dashed arcs from each orbit's parent
  const oPos: number[] = [], oIdx: number[] = [], oDist: number[] = [];
  PLACES.forEach((p, idx) => {
    if (p.tier !== 'orbit' || !p.parent) return;
    const par = PLACES[placeIndex(p.parent)];
    const pts = arc(v3(par.lat, par.lon), v3(p.lat, p.lon), 0.12, 48);
    for (let k = 0; k < pts.length - 1; k++) {
      oPos.push(...pts[k].toArray(), ...pts[k + 1].toArray());
      oIdx.push(idx, idx);
      oDist.push(k / 48, (k + 1) / 48);
    }
  });
  const orbitGeo = track(new THREE.BufferGeometry());
  orbitGeo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
  orbitGeo.setAttribute('aOrbit', new THREE.Float32BufferAttribute(oIdx, 1));
  orbitGeo.setAttribute('aDist', new THREE.Float32BufferAttribute(oDist, 1));
  const orbitU = { ...lineUniforms(), uActive: { value: -1 } };
  const orbitMat = track(new THREE.ShaderMaterial({ uniforms: orbitU, vertexShader: orbitVert, fragmentShader: dashedFrag, transparent: true, depthTest: false, depthWrite: false }));
  const orbits = new THREE.LineSegments(orbitGeo, orbitMat);
  orbits.frustumCulled = false;
  group.add(orbits);

  const runnerMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false }));
  const runner = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 12, 12)), runnerMat);
  group.add(runner);
  const diorama = track(createDiorama(group));
  const atmosphere = track(createAtmosphere(group));
  const cityLights = track(createCityLights(group));
  const trails = track(createTrails(group));

  const tmp = new THREE.Vector3(), center = new THREE.Vector3(), camPos = new THREE.Vector3(), worldScale = new THREE.Vector3();
  const sunVec = new THREE.Vector3(1, 0, 0), flagCol = new THREE.Color();
  let sunUpdatedAt = -1;
  let draw = 0;

  /** Per frame. w1 is the globe's world weight; dt in seconds; t is scene time. */
  function update(w1: number, dt: number, t: number, camera: THREE.PerspectiveCamera, width: number, height: number, reduced: boolean, sun?: THREE.Vector3) {
    group.visible = w1 > 0.002;
    if (!group.visible) {
      draw = 0;
      halo2Mat.opacity = 0;
      diorama.update(0, dt, center, GLOBE_R, 1, reduced, false);
      atmosphere.update(0, sunVec, false);
      cityLights.update(0, sunVec, center, GLOBE_R, 1, t, reduced, false);
      trails.update(0, center, GLOBE_R, 1, t, reduced, false);
      return;
    }
    const vis = w1 * w1;
    group.updateWorldMatrix(true, false);
    group.getWorldPosition(center);
    group.getWorldScale(worldScale);
    camera.getWorldPosition(camPos);
    const R = GLOBE_R * worldScale.x;

    const place = PLACES[live.city];
    const stopId = place.tier === 'anchor' ? place.id : place.parent ?? place.id;
    const target = ROUTE_STOP[stopId] ?? 0;
    draw = reduced ? target : draw + (target - draw) * (1 - Math.exp(-2.2 * dt));

    const centerView = center.clone().applyMatrix4(camera.matrixWorldInverse);
    for (const U of [routeU, orbitU]) { U.uCenter.value.copy(centerView); U.uR.value = R; U.uOpacity.value = vis * 0.8; }
    routeU.uDraw.value = draw;
    orbitU.uActive.value = place.tier === 'orbit' ? live.city : -1;
    orbitU.uOpacity.value = vis * 0.7;

    const thread = live.thread;
    pins.forEach((pin, j) => {
      pin.mesh.getWorldPosition(tmp);
      const n = tmp.clone().sub(center).normalize();
      const toCam = camPos.clone().sub(tmp).normalize();
      pin.hemi = smooth(-0.05, 0.25, n.dot(toCam));
      const dim = thread !== 'all' && !pin.threads.includes(thread) ? 0.3 : 1;
      pin.mat.opacity = vis * pin.hemi * dim * (pin.place.tier === 'orbit' ? 0.85 : 1);
      if (j === live.city) pin.mat.color.set('#FFFFFF').lerp(flagCol.set(pin.place.flag[0]), 0.35);
      else pin.mat.color.set('#FFFFFF');
      const s = j === live.city ? 1.9 : j === hovered ? 1.6 : 1;
      pin.mesh.scale.setScalar(pin.mesh.scale.x + (s - pin.mesh.scale.x) * (1 - Math.exp(-6 * dt)));
      tmp.project(camera);
      pin.sx = (tmp.x * 0.5 + 0.5) * width;
      pin.sy = (-tmp.y * 0.5 + 0.5) * height;
    });

    const here = pins[live.city];
    halo.position.copy(here.mesh.position).multiplyScalar(1.004);
    halo.lookAt(group.localToWorld(here.mesh.position.clone().multiplyScalar(2)));
    halo.scale.setScalar(1 + 0.6 * ((t * 0.6) % 1));
    haloMat.color.set(here.place.flag[0]);
    haloMat.opacity = vis * here.hemi * (0.52 + 0.38 * Math.sin(t * 3));
    halo2.position.copy(here.mesh.position).multiplyScalar(1.005);
    halo2.quaternion.copy(halo.quaternion);
    halo2.scale.setScalar(1 + 0.65 * ((t * 0.6 + 0.5) % 1));
    halo2Mat.color.set(here.place.flag[2]);
    halo2Mat.opacity = vis * here.hemi * 0.38 * (0.5 + 0.5 * Math.cos(t * 3));

    // the runner travels the drawn part of the route
    if (draw > 0.05) {
      const u = (t * 0.09) % 1 * draw, li = Math.min(legs.length - 1, Math.floor(u)), pts = legs[li];
      runner.position.copy(pts[Math.min(pts.length - 1, Math.floor((u - li) * (pts.length - 1)))]);
      runner.getWorldPosition(tmp);
      const rh = smooth(-0.05, 0.25, tmp.clone().sub(center).normalize().dot(camPos.clone().sub(tmp).normalize()));
      runnerMat.opacity = vis * 0.9 * Math.max(rh, 0.15);
    } else runnerMat.opacity = 0;

    const px = (Math.min(window.devicePixelRatio || 1, 2) * height) / 900;
    const cine = live.shotsMode !== 'legacy';
    if (sun) sunVec.copy(sun);
    else if (sunUpdatedAt < 0 || t - sunUpdatedAt > 60) {
      sunUpdatedAt = t;
      const [sLat, sLon] = subsolar(new Date());
      sunVec.set(...onSphere(sLat, sLon, 1));
    }
    atmosphere.update(w1, sunVec, cine);
    cityLights.update(w1, sunVec, centerView, R, px, t, reduced, cine);
    diorama.update(w1, dt, centerView, R, px, reduced, cine);
    trails.update(w1, centerView, R, px, t, reduced, cine);
  }

  /** Screen-space picking: nearest front-facing pin within `radius` px. */
  function pick(x: number, y: number, radius = 16) {
    let best = -1, bestD = radius * radius;
    pins.forEach((pin, j) => {
      if (pin.hemi < 0.5 || pin.mat.opacity < 0.05) return;
      const d = (pin.sx - x) ** 2 + (pin.sy - y) ** 2;
      if (d < bestD) { bestD = d; best = j; }
    });
    return best;
  }

  /** Globe centre and radius on screen, for deciding whether a drag starts on the globe. */
  function screenDisc(camera: THREE.PerspectiveCamera, width: number, height: number) {
    const c = center.clone().project(camera);
    const dist = camPos.distanceTo(center);
    const R = GLOBE_R * worldScale.x;
    const px = (R / (dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * (height / 2);
    return { x: (c.x * 0.5 + 0.5) * width, y: (-c.y * 0.5 + 0.5) * height, r: px };
  }

  function dispose() { disposables.forEach((d) => d.dispose()); parent.remove(group); }

  /** Pin under the pointer, highlighted until the pointer leaves it. */
  function setHover(i: number) { hovered = i; }
  function pinScreen(i: number) { return { x: pins[i]?.sx ?? 0, y: pins[i]?.sy ?? 0 }; }

  /** World position of pin i, written into `out`. */
  function pinWorld(i: number, out: THREE.Vector3) { return pins[i].mesh.getWorldPosition(out); }

  return { group, update, pick, screenDisc, setHover, pinScreen, pinWorld, dispose };
}
