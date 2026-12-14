/**
 * Phase 4 P2: Six architecturally distinct 3D Work districts (`w2 > 0.002`, disabled under ?shots=legacy).
 * Strictly contained within x in [-2.35, 2.35], y in [-0.45, 0.95], z in [-1.55, 1.55],
 * Y-compacted (`1 - 0.35 * room`) in inner routes so all pixels stay inside the top 28vh strip,
 * and frozen under reduced motion (`diff <= 0.0005`).
 */
import * as THREE from 'three';
import { grammar, live, setVerb, setWorkCtrl, verb } from './bridge';
import { WORK_PALETTES, type WorkPalette } from './worlds';
import type { createLinks, LinkSegment } from './links';
import type { createSwarm } from './swarm';

interface VarJsonCompact {
  dates: string[];
  scale: number;
  levels: Record<'95' | '99', {
    var: Record<string, number[]>;
    breach: Record<string, string>;
  }>;
}

const varSurfaceVert = /* glsl */ `
attribute float aHeat;
varying vec2 vUv;
varying float vHeat;
varying float vY;

void main() {
  vUv = uv;
  vHeat = aHeat;
  vY = position.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const varSurfaceFrag = /* glsl */ `
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uOpacity;
uniform float uT;
varying vec2 vUv;
varying float vHeat;
varying float vY;

void main() {
  float gx = abs(fract(vUv.x * 28.0) - 0.5);
  float gz = abs(fract(vUv.y * 8.0) - 0.5);
  float gridX = 1.0 - smoothstep(0.02, 0.14, gx);
  float gridZ = 1.0 - smoothstep(0.03, 0.18, gz);
  float contour = 1.0 - smoothstep(0.02, 0.12, abs(fract((vY + 0.4) * 5.0) - 0.5));
  float wire = max(max(gridX, gridZ * 0.95), contour * 0.65);
  float sweep = 1.0 - smoothstep(0.0, 0.08, abs(vUv.x - fract(uT * 0.14)));
  vec3 col = mix(uColA, uColB, clamp(vHeat, 0.0, 1.0));
  col = mix(col, vec3(1.0, 0.95, 0.85), sweep * 0.35);
  float alpha = uOpacity * (0.08 + 0.64 * wire + 0.18 * vHeat + 0.15 * sweep);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

function hexRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

export function createWorkDistricts(
  parent: THREE.Object3D,
  swarm: ReturnType<typeof createSwarm>,
  links: ReturnType<typeof createLinks>,
) {
  const root = new THREE.Group();
  root.visible = false;
  parent.add(root);

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // ── Shared Datum Grid (shown faintly in Work before any project is hovered) ──
  const gridPos: number[] = [];
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.25;
    gridPos.push(x, -0.38, -1.1, x, -0.38, 1.1);
  }
  for (let j = -4; j <= 4; j++) {
    const z = j * 0.275;
    gridPos.push(-2.0, -0.38, z, 2.0, -0.38, z);
  }
  const gridGeo = track(new THREE.BufferGeometry());
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPos, 3));
  const gridMat = track(new THREE.LineBasicMaterial({ color: '#45E0BC', transparent: true, opacity: 0, depthTest: false }));
  const datumGrid = new THREE.LineSegments(gridGeo, gridMat);
  datumGrid.frustumCulled = false;
  root.add(datumGrid);

  // ═══════════════════════════════════════════════════════════════════════════
  // District 0 — Aegis: risk (VaR surface + real breach lasers + Basel floor)
  // ═══════════════════════════════════════════════════════════════════════════
  const d0Group = new THREE.Group();
  root.add(d0Group);

  const VAR_NX = 128;
  const VAR_NZ = 10;
  const varGeo = track(new THREE.PlaneGeometry(3.8, 1.5, VAR_NX - 1, VAR_NZ - 1));
  varGeo.rotateX(-Math.PI / 2);
  const varVerts = varGeo.attributes.position.count;
  const varHeat = new Float32Array(varVerts);
  varGeo.setAttribute('aHeat', new THREE.BufferAttribute(varHeat, 1));
  const varUniforms = {
    uColA: { value: new THREE.Color('#45E0BC') },
    uColB: { value: new THREE.Color('#FF5A45') },
    uOpacity: { value: 0 },
    uT: { value: 0 },
  };
  const varMat = track(new THREE.ShaderMaterial({
    uniforms: varUniforms,
    vertexShader: varSurfaceVert,
    fragmentShader: varSurfaceFrag,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  }));
  const varMesh = new THREE.Mesh(varGeo, varMat);
  varMesh.frustumCulled = false;
  d0Group.add(varMesh);

  // Breach pillars (real indices from aegis-var.json when loaded)
  const MAX_PILLARS = 72;
  const pillarGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 1, 8));
  const pillarMat = track(new THREE.MeshBasicMaterial({ color: '#FF4A38', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, MAX_PILLARS);
  pillarInst.count = 0;
  pillarInst.frustumCulled = false;
  d0Group.add(pillarInst);

  // Basel traffic-light floor bands (Green / Amber / Red)
  const baselBandGeo = track(new THREE.PlaneGeometry(3.8, 0.14));
  baselBandGeo.rotateX(-Math.PI / 2);
  const baselMats = ['#45E0BC', '#FFC857', '#FF4A38'].map((hex, k) => {
    const m = track(new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const band = new THREE.Mesh(baselBandGeo, m);
    band.position.set(0, -0.37, 0.56 + k * 0.17);
    d0Group.add(band);
    return m;
  });

  let varJson: VarJsonCompact | null = null;
  let varFetching = false;
  let lastVarConf: 95 | 99 = 99;
  let lastVarMethod = '';
  let d0Links: LinkSegment[] = [];

  function rebuildVarDistrict(conf: 95 | 99, method: string) {
    lastVarConf = conf;
    lastVarMethod = method;
    const posArr = varGeo.attributes.position as THREE.BufferAttribute;
    const heatArr = varGeo.attributes.aHeat as THREE.BufferAttribute;
    const laneMethods = ['aci', 'dtaci', 'garch', 'hist'];

    if (!varJson) {
      // Preview heightfield while /data/aegis-var.json fetches (~20 ms)
      for (let iz = 0; iz < VAR_NZ; iz++) {
        for (let ix = 0; ix < VAR_NX; ix++) {
          const i = iz * VAR_NX + ix;
          const u = ix / (VAR_NX - 1);
          const v = iz / (VAR_NZ - 1);
          const covid = Math.exp(-Math.pow((u - 0.12) / 0.045, 2)) * 0.72;
          const mid = Math.exp(-Math.pow((u - 0.52) / 0.08, 2)) * 0.32;
          const ridge = 0.08 + covid + mid + 0.06 * Math.sin(u * 26 + v * 3);
          posArr.setY(i, -0.34 + ridge * (0.7 + 0.3 * v));
          heatArr.setX(i, Math.min(1, ridge * 1.15));
        }
      }
      posArr.needsUpdate = true;
      heatArr.needsUpdate = true;
      pillarInst.count = 0;
      d0Links = [];
      return;
    }

    const lvl = varJson.levels[String(conf) as '95' | '99'];
    const totalDays = varJson.dates.length;
    const scale = varJson.scale || 10000;
    const activeSeries = lvl.var[method] ?? lvl.var.aci;

    for (let iz = 0; iz < VAR_NZ; iz++) {
      const mIdx = Math.min(laneMethods.length - 1, Math.floor((iz / VAR_NZ) * laneMethods.length));
      const series = mIdx === 0 ? activeSeries : (lvl.var[laneMethods[mIdx]] ?? activeSeries);
      for (let ix = 0; ix < VAR_NX; ix++) {
        const i = iz * VAR_NX + ix;
        const day = Math.min(totalDays - 1, Math.floor((ix / (VAR_NX - 1)) * (totalDays - 1)));
        const vAbs = Math.abs(series[day] ?? 0) / scale;
        const y = -0.34 + Math.min(0.88, vAbs * 7.2);
        posArr.setY(i, y);
        heatArr.setX(i, Math.min(1, vAbs * 8.5));
      }
    }
    posArr.needsUpdate = true;
    heatArr.needsUpdate = true;

    // Extract real breach days for active method & confidence
    const breachStr = lvl.breach[method] ?? lvl.breach.aci ?? '';
    const breachDays: number[] = [];
    for (let d = 0; d < breachStr.length; d++) {
      if (breachStr[d] === '1') breachDays.push(d);
    }
    const stride = Math.max(1, Math.ceil(breachDays.length / MAX_PILLARS));
    const shown: number[] = [];
    for (let k = 0; k < breachDays.length && shown.length < MAX_PILLARS; k += stride) shown.push(breachDays[k]);

    d0Links = [];
    for (let k = 0; k < shown.length; k++) {
      const day = shown[k];
      const u = day / Math.max(1, totalDays - 1);
      const x = (u - 0.5) * 3.8;
      const vAbs = Math.abs(activeSeries[day] ?? 0) / scale;
      const h = 0.24 + Math.min(0.75, vAbs * 6.5);
      dummy.position.set(x, -0.34 + h * 0.5, -0.15);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(k, dummy.matrix);
      if (k < 48) {
        d0Links.push({
          a: [x, -0.34 + h, -0.15],
          b: [x, -0.37, 0.90],
          col: [1.0, 0.32, 0.25],
          seed: u,
        });
      }
    }
    pillarInst.count = shown.length;
    pillarInst.instanceMatrix.needsUpdate = true;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // District 1 — Apex Arena (Order-Book Canyon + Crash / Replay / Order)
  // ═══════════════════════════════════════════════════════════════════════════
  const d1Group = new THREE.Group();
  root.add(d1Group);
  const CANYON_COLS = 8; // per side (bids -X, asks +X)
  const CANYON_ROWS = 5;
  const CANYON_TOTAL = CANYON_COLS * CANYON_ROWS * 2;
  const blockGeo = track(new THREE.BoxGeometry(0.19, 1, 0.32));
  const blockMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const canyonInst = new THREE.InstancedMesh(blockGeo, blockMat, CANYON_TOTAL);
  canyonInst.frustumCulled = false;
  d1Group.add(canyonInst);

  const laserGeo = track(new THREE.PlaneGeometry(0.025, 2.2));
  laserGeo.rotateX(-Math.PI / 2);
  const laserMat = track(new THREE.MeshBasicMaterial({ color: '#8FF7FF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const midLaser = new THREE.Mesh(laserGeo, laserMat);
  midLaser.position.set(0, -0.25, 0);
  d1Group.add(midLaser);

  let lastApexSeq = -1;
  let apexCrashAge = 99;
  let apexFlashAge = 99;
  let apexSeed = 42;
  let apexMidX = 0;

  // ═══════════════════════════════════════════════════════════════════════════
  // District 2 — Naval telemetry (Synthetic sonar arena + threshold disc)
  // ═══════════════════════════════════════════════════════════════════════════
  const d2Group = new THREE.Group();
  root.add(d2Group);
  const sonarPts: number[] = [];
  for (let ring = 1; ring <= 5; ring++) {
    const r = ring * 0.26;
    const segs = 48;
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      sonarPts.push(Math.cos(a0) * r, -0.35, Math.sin(a0) * r * 0.72, Math.cos(a1) * r, -0.35, Math.sin(a1) * r * 0.72);
    }
  }
  for (let sp = 0; sp < 8; sp++) {
    const a = (sp / 8) * Math.PI * 2;
    sonarPts.push(0, -0.35, 0, Math.cos(a) * 1.32, -0.35, Math.sin(a) * 1.32 * 0.72);
  }
  const sonarGeo = track(new THREE.BufferGeometry());
  sonarGeo.setAttribute('position', new THREE.Float32BufferAttribute(sonarPts, 3));
  const sonarMat = track(new THREE.LineBasicMaterial({ color: '#45E0BC', transparent: true, opacity: 0, depthTest: false }));
  const sonarGrid = new THREE.LineSegments(sonarGeo, sonarMat);
  d2Group.add(sonarGrid);

  const sweepGeo = track(new THREE.CircleGeometry(1.3, 24, 0, 0.55));
  sweepGeo.rotateX(-Math.PI / 2);
  sweepGeo.scale(1, 1, 0.72);
  const sweepMat = track(new THREE.MeshBasicMaterial({ color: '#45E0BC', transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const sweepCone = new THREE.Mesh(sweepGeo, sweepMat);
  sweepCone.position.y = -0.34;
  d2Group.add(sweepCone);

  const threshGeo = track(new THREE.RingGeometry(0.1, 1.32, 48));
  threshGeo.rotateX(-Math.PI / 2);
  threshGeo.scale(1, 1, 0.72);
  const threshMat = track(new THREE.MeshBasicMaterial({ color: '#FF5A45', transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const threshDisc = new THREE.Mesh(threshGeo, threshMat);
  d2Group.add(threshDisc);

  const SPIKE_N = 28;
  const spikeData = Array.from({ length: SPIKE_N }, (_, i) => {
    const ang = i * 2.3999632;
    const rad = 0.22 + Math.sqrt((i + 0.5) / SPIKE_N) * 1.02;
    const baseAmp = 0.16 + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.78;
    return { x: Math.cos(ang) * rad, z: Math.sin(ang) * rad * 0.72, ang, amp: baseAmp };
  });
  const spikeGeo = track(new THREE.CylinderGeometry(0.014, 0.024, 1, 6));
  const spikeMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const spikeInst = new THREE.InstancedMesh(spikeGeo, spikeMat, SPIKE_N);
  spikeInst.frustumCulled = false;
  d2Group.add(spikeInst);

  // ═══════════════════════════════════════════════════════════════════════════
  // District 3 — Data-centre finance (13 capital stacks + 1.20x covenant plane)
  // ═══════════════════════════════════════════════════════════════════════════
  const d3Group = new THREE.Group();
  root.add(d3Group);
  const DC_COUNT = 13;
  // Illustrative leverage spectrum spanning base DSCR 1.09x..1.66x across 13 structures
  const dcConfigs = Array.from({ length: DC_COUNT }, (_, i) => {
    const t = i / (DC_COUNT - 1);
    const angle = (t - 0.5) * 2.15;
    const x = Math.sin(angle) * 1.65;
    const z = -0.35 + (1 - Math.cos(angle)) * 0.95;
    const noi = 64 + (i % 5) * 4.5 + t * 18;
    const debt = 980 - (i % 4) * 45 + (1 - t) * 140;
    return { x, z, noi, debt, eqShare: 0.22 + (i % 3) * 0.06, mezShare: 0.18 + ((i + 1) % 3) * 0.04 };
  });
  const towerGeo = track(new THREE.BoxGeometry(0.18, 1, 0.18));
  const dcMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const dcInst = new THREE.InstancedMesh(towerGeo, dcMat, DC_COUNT * 3); // 3 strata per tower
  dcInst.frustumCulled = false;
  d3Group.add(dcInst);

  const covPlaneGeo = track(new THREE.PlaneGeometry(3.8, 1.35));
  covPlaneGeo.rotateX(-Math.PI / 2);
  const covMat = track(new THREE.MeshBasicMaterial({ color: '#FF4A38', transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const covPlane = new THREE.Mesh(covPlaneGeo, covMat);
  d3Group.add(covPlane);

  // ═══════════════════════════════════════════════════════════════════════════
  // District 4 — Kodu (Twin settlement rails & parabolic liquidity bridge)
  // ═══════════════════════════════════════════════════════════════════════════
  const d4Group = new THREE.Group();
  root.add(d4Group);
  const bridgeVerts: number[] = [];
  // Two horizontal rails at z = -0.78 & z = +0.78
  bridgeVerts.push(-1.9, -0.32, -0.78, 1.9, -0.32, -0.78);
  bridgeVerts.push(-1.9, -0.32, 0.78, 1.9, -0.32, 0.78);
  // Four parabolic twin-arch ribs across the bridge
  for (const ax of [-1.25, -0.42, 0.42, 1.25]) {
    const steps = 20;
    for (let s = 0; s < steps; s++) {
      const u0 = (s / steps) * 2 - 1, u1 = ((s + 1) / steps) * 2 - 1;
      bridgeVerts.push(
        ax, -0.32 + (1 - u0 * u0) * 0.62, u0 * 0.78,
        ax, -0.32 + (1 - u1 * u1) * 0.62, u1 * 0.78,
      );
    }
  }
  const bridgeGeo = track(new THREE.BufferGeometry());
  bridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(bridgeVerts, 3));
  const bridgeMat = track(new THREE.LineBasicMaterial({ color: '#45E0BC', transparent: true, opacity: 0, depthTest: false }));
  const bridgeLines = new THREE.LineSegments(bridgeGeo, bridgeMat);
  d4Group.add(bridgeLines);

  const pylonGeo = track(new THREE.BoxGeometry(0.06, 0.28, 0.06));
  const pylonMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const pylonInst = new THREE.InstancedMesh(pylonGeo, pylonMat, 16);
  for (let i = 0; i < 8; i++) {
    const x = -1.6 + (i / 7) * 3.2;
    dummy.position.set(x, -0.20, -0.78); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    pylonInst.setMatrixAt(i * 2, dummy.matrix);
    pylonInst.setColorAt(i * 2, tmpColor.set('#45E0BC'));
    dummy.position.set(x, -0.20, 0.78); dummy.updateMatrix();
    pylonInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    pylonInst.setColorAt(i * 2 + 1, tmpColor.set('#FFC857'));
  }
  pylonInst.instanceMatrix.needsUpdate = true;
  if (pylonInst.instanceColor) pylonInst.instanceColor.needsUpdate = true;
  d4Group.add(pylonInst);

  let lastKoduSeq = -1;
  let koduFlashAge = 99;
  let ownMelt = false;

  // ═══════════════════════════════════════════════════════════════════════════
  // District 5 — Aegis: credit (Verification Chamber)
  // ═══════════════════════════════════════════════════════════════════════════
  const d5Group = new THREE.Group();
  root.add(d5Group);

  // 8 Filing Archive Monoliths
  const slabGeo = track(new THREE.BoxGeometry(0.06, 0.58, 1.35));
  const slabMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const slabInst = new THREE.InstancedMesh(slabGeo, slabMat, 8);
  d5Group.add(slabInst);

  // Movable As-Of Cutoff Wall
  const wallGeo = track(new THREE.PlaneGeometry(0.02, 0.78));
  wallGeo.scale(1, 1, 1);
  const asOfPlaneGeo = track(new THREE.PlaneGeometry(1.55, 0.78));
  asOfPlaneGeo.rotateY(Math.PI / 2);
  const asOfMat = track(new THREE.MeshBasicMaterial({ color: '#FFC857', transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const asOfWall = new THREE.Mesh(asOfPlaneGeo, asOfMat);
  asOfWall.position.set(-1.1, 0.02, 0);
  d5Group.add(asOfWall);
  void wallGeo;

  // 3 Analyst Corridor Tracks + 3 Kernel Hash Nodes (UPS / VOD / CMCSA)
  const trackVerts: number[] = [];
  for (const lz of [-0.68, 0.0, 0.68]) {
    trackVerts.push(-2.05, -0.34, lz, 1.75, -0.34, lz);
  }
  const trackGeo = track(new THREE.BufferGeometry());
  trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(trackVerts, 3));
  const trackMat = track(new THREE.LineBasicMaterial({ color: '#45E0BC', transparent: true, opacity: 0, depthTest: false }));
  d5Group.add(new THREE.LineSegments(trackGeo, trackMat));

  const kernelGeo = track(new THREE.OctahedronGeometry(0.10, 0));
  const kernelMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, wireframe: true }));
  const kernelInst = new THREE.InstancedMesh(kernelGeo, kernelMat, 3);
  d5Group.add(kernelInst);

  // 9 Concentric Verifier Rings
  const ringGeo = track(new THREE.TorusGeometry(0.32, 0.015, 10, 42));
  ringGeo.rotateY(Math.PI / 2);
  const ringMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const ringInst = new THREE.InstancedMesh(ringGeo, ringMat, 9);
  d5Group.add(ringInst);

  // Approval Gate Halo
  const gateGeo = track(new THREE.TorusGeometry(0.38, 0.02, 12, 48));
  gateGeo.rotateY(Math.PI / 2);
  const gateMat = track(new THREE.MeshBasicMaterial({ color: '#45E0BC', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const gateMesh = new THREE.Mesh(gateGeo, gateMat);
  gateMesh.position.set(1.88, 0.08, 0);
  d5Group.add(gateMesh);

  let lastCreditRunSeq = -1;
  let creditRunAge = 99;
  let creditRingHit = -1;
  let lastHoldTriggered = false;

  // Per-district smoothed weights
  const dw = [0, 0, 0, 0, 0, 0];
  const groups = [d0Group, d1Group, d2Group, d3Group, d4Group, d5Group];
  groups.forEach((g) => { g.visible = false; });

  const segBuf: LinkSegment[] = [];

  function update(args: {
    dt: number; real: number; t: number; w2: number; room: number;
    px: number; pxScale: number; reduced: boolean; enabled: boolean; palette: WorkPalette;
  }) {
    const { dt, t, w2, room, px, pxScale, reduced, enabled, palette } = args;
    const pal = WORK_PALETTES[palette];
    const colA = hexRgb(pal.c);
    const colB = hexRgb(pal.c2);

    if (!enabled || (w2 <= 0.002 && grammar.level.swarm <= 0.01 && grammar.level.links <= 0.01)) {
      if (ownMelt) { setVerb('melt', 0); ownMelt = false; }
      root.visible = false;
      swarm.update({ dt, t, level: 0, proj: -1, room, px, reduced, enabled: false, pxScale });
      links.update(t, 0, reduced, room);
      return;
    }

    const activeProj = live.proj;
    const motionDt = reduced ? 0 : dt * (1 - 0.85 * room);
    const kFade = reduced ? 1 : 1 - Math.exp(-9 * args.real);

    root.visible = w2 > 0.002;
    root.scale.set(1, 1 - 0.35 * room, 1);

    for (let k = 0; k < 6; k++) {
      dw[k] += ((activeProj === k ? 1 : 0) - dw[k]) * kFade;
      if (dw[k] < 0.005) dw[k] = 0;
    }

    const maxDw = Math.max(...dw);
    gridMat.color.set(pal.c);
    gridMat.opacity = w2 * (0.18 - 0.06 * maxDw) * (1 - 0.35 * room);
    datumGrid.visible = gridMat.opacity > 0.01;

    segBuf.length = 0;
    let burst = 0;

    // ── District 0: Aegis: risk ──
    const wD0 = w2 * dw[0];
    d0Group.visible = wD0 > 0.01;
    if (d0Group.visible) {
      if (!varJson && !varFetching) {
        varFetching = true;
        rebuildVarDistrict(live.workCtrl.varConf, live.workCtrl.varMethod);
        fetch('/data/aegis-var.json')
          .then((r) => (r.ok ? r.json() as Promise<VarJsonCompact> : null))
          .then((j) => {
            if (j) { varJson = j; rebuildVarDistrict(live.workCtrl.varConf, live.workCtrl.varMethod); }
          })
          .catch(() => { /* fallback preview already active */ });
      }
      if (lastVarConf !== live.workCtrl.varConf || lastVarMethod !== live.workCtrl.varMethod) {
        rebuildVarDistrict(live.workCtrl.varConf, live.workCtrl.varMethod);
      }
      varUniforms.uColA.value.set(pal.c);
      varUniforms.uColB.value.set(pal.c2);
      varUniforms.uOpacity.value = wD0 * 0.92;
      varUniforms.uT.value = reduced || room > 0.5 ? 0 : t;
      pillarMat.opacity = wD0 * 0.85;
      baselMats.forEach((m, k) => { m.opacity = wD0 * (0.16 + 0.08 * k); });
      for (const l of d0Links) segBuf.push(l);
    }

    // ── District 1: Apex Arena ──
    const wD1 = w2 * dw[1];
    d1Group.visible = wD1 > 0.01;
    if (d1Group.visible) {
      if (live.workCtrl.apexSeq !== lastApexSeq) {
        lastApexSeq = live.workCtrl.apexSeq;
        if (live.workCtrl.apexAction === 'crash') {
          apexCrashAge = 0;
          setVerb('melt', 0.72);
          ownMelt = true;
          verb('splash', { x01: 0.5, strength: 1.0 });
        } else if (live.workCtrl.apexAction === 'order') {
          apexFlashAge = 0;
          verb('splash', { x01: 0.45, strength: 0.9 });
        } else if (live.workCtrl.apexAction === 'replay') {
          apexSeed = 42;
          apexFlashAge = 0;
          apexCrashAge = 99;
          verb('gather', { strength: 0.85 });
        }
      }
      if (!reduced) {
        apexCrashAge += motionDt;
        apexFlashAge += motionDt;
      }
      const crashing = apexCrashAge < 1.8;
      if (!crashing && !reduced && activeProj === 1 && ownMelt && grammar.level.melt > 0.05) {
        setVerb('melt', 0);
        ownMelt = false;
        verb('gather', { strength: 0.5 });
      }
      const crashDepth = crashing ? Math.sin((apexCrashAge / 1.8) * Math.PI) : 0;
      const flash = apexFlashAge < 0.75 ? 1 - apexFlashAge / 0.75 : 0;
      burst = Math.max(burst, crashDepth, flash * 0.8);
      apexMidX = crashing ? -0.28 * crashDepth : 0.04 * Math.sin((reduced || room > 0.5 ? 0 : t) * 0.9 + apexSeed);

      blockMat.opacity = wD1 * 0.78;
      laserMat.opacity = wD1 * (0.55 + 0.45 * flash);
      midLaser.position.x = apexMidX;

      let idx = 0;
      const tt = reduced || room > 0.5 ? 0 : t;
      for (const side of [-1, 1] as const) {
        for (let r = 0; r < CANYON_ROWS; r++) {
          const z = (r - (CANYON_ROWS - 1) * 0.5) * 0.44;
          for (let c = 0; c < CANYON_COLS; c++) {
            const levelFrac = (c + 1) / CANYON_COLS;
            const x = apexMidX + side * (0.20 + c * 0.21);
            const shimmer = Math.sin(tt * 2.2 + c * 0.8 + r * 1.3 + side) * 0.06;
            const liquidity = side > 0 && crashing && c < 4 ? Math.max(0.08, 1 - crashDepth * 0.85) : 1;
            const h = (0.14 + Math.pow(levelFrac, 1.3) * 0.82 + shimmer) * liquidity;
            dummy.position.set(x, -0.36 + h * 0.5, z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, h, 1);
            dummy.updateMatrix();
            canyonInst.setMatrixAt(idx, dummy.matrix);
            const cHex = side < 0 ? pal.c : pal.c2;
            tmpColor.set(cHex).lerp(new THREE.Color('#FFFFFF'), flash * (c < 2 ? 0.55 : 0.1));
            canyonInst.setColorAt(idx, tmpColor);
            idx++;
          }
        }
      }
      canyonInst.instanceMatrix.needsUpdate = true;
      if (canyonInst.instanceColor) canyonInst.instanceColor.needsUpdate = true;

      for (let r = 0; r < CANYON_ROWS; r++) {
        const z = (r - (CANYON_ROWS - 1) * 0.5) * 0.44;
        segBuf.push({
          a: [apexMidX - 0.25, -0.18 + flash * 0.25, z],
          b: [apexMidX + 0.25, -0.18 + flash * 0.25, z],
          col: crashing ? [1.0, 0.35, 0.25] : colA,
          seed: r / CANYON_ROWS,
        });
      }
    }

    // ── District 2: Naval telemetry ──
    const wD2 = w2 * dw[2];
    d2Group.visible = wD2 > 0.01;
    if (d2Group.visible) {
      const thresh = live.workCtrl.navalThreshold;
      const sweepAngle = reduced || room > 0.5 ? 0.62 : (t * 1.15) % (Math.PI * 2);
      sweepCone.rotation.y = -sweepAngle;
      threshDisc.position.y = -0.35 + thresh * 0.82;
      sonarMat.color.set(pal.c);
      sonarMat.opacity = wD2 * 0.42;
      sweepMat.color.set(pal.c);
      sweepMat.opacity = wD2 * 0.22;
      threshMat.color.set(pal.c2);
      threshMat.opacity = wD2 * 0.18;
      spikeMat.opacity = wD2 * 0.88;

      const alertPts: [number, number, number][] = [];
      for (let i = 0; i < SPIKE_N; i++) {
        const s = spikeData[i];
        const pulse = reduced ? 0 : Math.max(0, Math.cos(sweepAngle - s.ang)) * 0.14;
        const amp = Math.min(1, s.amp + pulse * 0.4);
        const h = Math.max(0.08, amp * 0.82);
        const alert = amp >= thresh;
        dummy.position.set(s.x, -0.35 + h * 0.5, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(alert ? 1.35 : 0.8, h, alert ? 1.35 : 0.8);
        dummy.updateMatrix();
        spikeInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(alert ? pal.c2 : pal.c);
        spikeInst.setColorAt(i, tmpColor);
        if (alert) alertPts.push([s.x, -0.35 + h, s.z]);
      }
      spikeInst.instanceMatrix.needsUpdate = true;
      if (spikeInst.instanceColor) spikeInst.instanceColor.needsUpdate = true;

      for (let i = 0; i < alertPts.length - 1; i++) {
        segBuf.push({ a: alertPts[i], b: alertPts[i + 1], col: colB, seed: i / Math.max(1, alertPts.length) });
      }
    }

    // ── District 3: Data-centre finance ──
    const wD3 = w2 * dw[3];
    d3Group.visible = wD3 > 0.01;
    if (d3Group.visible) {
      const shockBp = live.workCtrl.dcShockBp;
      const rate = 0.05 + shockBp / 10000;
      const covY = -0.36 + 0.42; // 1.20x covenant horizon height
      covPlane.position.y = covY;
      covMat.opacity = wD3 * (0.14 + (shockBp / 250) * 0.22);
      dcMat.opacity = wD3 * 0.84;

      let breached = 0;
      for (let i = 0; i < DC_COUNT; i++) {
        const dc = dcConfigs[i];
        const dscr = dc.noi / (dc.debt * rate);
        const totalH = Math.max(0.18, Math.min(0.95, (dscr / 1.8) * 0.72));
        const isBreached = dscr < 1.20;
        if (isBreached) breached++;

        // 3 strata per tower: Senior (bottom), Mezzanine (middle), Equity (crown)
        const eqH = totalH * dc.eqShare;
        const mezH = totalH * dc.mezShare;
        const senH = Math.max(0.08, totalH - eqH - mezH);

        // Senior
        dummy.position.set(dc.x, -0.36 + senH * 0.5, dc.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, senH, 1);
        dummy.updateMatrix();
        dcInst.setMatrixAt(i * 3, dummy.matrix);
        dcInst.setColorAt(i * 3, tmpColor.set(pal.c));

        // Mezzanine
        dummy.position.set(dc.x, -0.36 + senH + mezH * 0.5 + 0.015, dc.z);
        dummy.scale.set(0.92, mezH, 0.92);
        dummy.updateMatrix();
        dcInst.setMatrixAt(i * 3 + 1, dummy.matrix);
        dcInst.setColorAt(i * 3 + 1, tmpColor.set('#FFC857'));

        // Equity crown (tilts & lifts slightly on DSCR breach)
        const gap = isBreached ? 0.09 : 0.025;
        dummy.position.set(dc.x, -0.36 + senH + mezH + eqH * 0.5 + gap, dc.z);
        dummy.rotation.set(isBreached ? 0.14 : 0, 0, isBreached ? (i % 2 ? 0.12 : -0.12) : 0);
        dummy.scale.set(0.84, eqH, 0.84);
        dummy.updateMatrix();
        dcInst.setMatrixAt(i * 3 + 2, dummy.matrix);
        dcInst.setColorAt(i * 3 + 2, tmpColor.set(isBreached ? '#FF3B30' : pal.c2));

        if (isBreached) {
          segBuf.push({
            a: [dc.x, -0.36 + totalH + gap, dc.z],
            b: [dc.x, covY, dc.z],
            col: [1.0, 0.25, 0.2],
            seed: i / DC_COUNT,
          });
        }
      }
      dcInst.instanceMatrix.needsUpdate = true;
      if (dcInst.instanceColor) dcInst.instanceColor.needsUpdate = true;
      if (!reduced && activeProj === 3 && Math.abs(grammar.level.melt - (breached / DC_COUNT) * 0.65) > 0.04) {
        setVerb('melt', (breached / DC_COUNT) * 0.65);
        ownMelt = true;
      }
    }

    // ── District 4: Kodu ──
    const wD4 = w2 * dw[4];
    d4Group.visible = wD4 > 0.01;
    if (d4Group.visible) {
      if (live.workCtrl.koduSeq !== lastKoduSeq) {
        lastKoduSeq = live.workCtrl.koduSeq;
        koduFlashAge = 0;
        verb('splash', { x01: 0.5, strength: 0.9 });
      }
      if (!reduced) koduFlashAge += motionDt;
      const pulse = koduFlashAge < 1.0 ? 1 - koduFlashAge : 0;
      burst = Math.max(burst, pulse);
      bridgeMat.color.set(pal.c);
      bridgeMat.opacity = wD4 * (0.48 + 0.35 * pulse);
      pylonMat.opacity = wD4 * (0.7 + 0.25 * pulse);

      for (let i = 0; i < 8; i++) {
        const x = -1.6 + (i / 7) * 3.2;
        segBuf.push({
          a: [x, -0.06, -0.78],
          b: [x, -0.06, 0.78],
          col: i % 2 === 0 ? colA : [1.0, 0.78, 0.34],
          seed: i / 8,
        });
      }
    }

    // ── District 5: Aegis: credit (Verification Chamber) ──
    const wD5 = w2 * dw[5];
    d5Group.visible = wD5 > 0.01;
    if (d5Group.visible) {
      if (live.workCtrl.creditRunSeq !== lastCreditRunSeq) {
        lastCreditRunSeq = live.workCtrl.creditRunSeq;
        creditRunAge = 0;
        creditRingHit = -1;
        setWorkCtrl({ creditState: 'verifying' });
      }
      if (!reduced) creditRunAge += motionDt;

      const asOf = Math.max(1, Math.min(8, live.workCtrl.creditAsOf));
      const wallX = -2.14 + asOf * 0.125;
      asOfWall.position.x = wallX;
      asOfMat.opacity = wD5 * 0.28;
      slabMat.opacity = wD5 * 0.75;
      trackMat.color.set(pal.c);
      trackMat.opacity = wD5 * 0.42;
      kernelMat.opacity = wD5 * 0.85;
      ringMat.opacity = wD5 * 0.82;
      gateMat.opacity = wD5 * (0.55 + 0.45 * live.workCtrl.creditHold);

      // Slabs
      for (let i = 0; i < 8; i++) {
        const active = i + 1 <= asOf;
        dummy.position.set(-2.14 + (i + 0.5) * 0.125, -0.06, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, active ? 1 : 0.55, 1);
        dummy.updateMatrix();
        slabInst.setMatrixAt(i, dummy.matrix);
        slabInst.setColorAt(i, tmpColor.set(active ? pal.c : '#304044'));
      }
      slabInst.instanceMatrix.needsUpdate = true;
      if (slabInst.instanceColor) slabInst.instanceColor.needsUpdate = true;

      // 3 Kernel Hash Nodes
      const kernelZ = [-0.68, 0, 0.68];
      const spinK = reduced || room > 0.5 ? 0.5 : t * 0.9;
      for (let i = 0; i < 3; i++) {
        dummy.position.set(-0.22, -0.04, kernelZ[i]);
        dummy.rotation.set(spinK * 0.7, spinK + i, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        kernelInst.setMatrixAt(i, dummy.matrix);
        kernelInst.setColorAt(i, tmpColor.set(i === 0 ? pal.c : i === 1 ? '#FFC857' : pal.c2));
        // Links from active archive cutoff to kernel
        segBuf.push({
          a: [wallX, -0.04, kernelZ[i] * 0.7],
          b: [-0.22, -0.04, kernelZ[i]],
          col: i === 1 ? [1.0, 0.78, 0.34] : colA,
          seed: i * 0.33,
        });
      }
      kernelInst.instanceMatrix.needsUpdate = true;
      if (kernelInst.instanceColor) kernelInst.instanceColor.needsUpdate = true;

      // 9 Verifier Torus Rings + Repair Loop Sweep
      const sweepIdx = creditRunAge < 2.8 ? Math.floor((creditRunAge / 2.8) * 10) : -1;
      if (sweepIdx >= 0 && sweepIdx <= 8 && sweepIdx !== creditRingHit) {
        creditRingHit = sweepIdx;
        verb('scan', { x01: (sweepIdx + 0.5) / 9, axis: [1, 0, 0], strength: 0.9 });
        if (sweepIdx === 5) setWorkCtrl({ creditState: 'repair' });
        else if (sweepIdx === 8) setWorkCtrl({ creditState: 'idle' });
      }
      const inRepair = creditRunAge >= 1.4 && creditRunAge < 1.9;
      for (let i = 0; i < 9; i++) {
        const rx = 0.14 + i * 0.18;
        const lit = i <= sweepIdx;
        const repairGlow = i === 5 && inRepair;
        dummy.position.set(rx, 0.06, 0);
        dummy.rotation.set(0, 0, 0);
        const s = lit ? 1.1 : 0.96;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        ringInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(repairGlow ? '#FFC857' : lit ? '#45E0BC' : '#4C6470');
        ringInst.setColorAt(i, tmpColor);
        if (lit) {
          segBuf.push({ a: [-0.22, -0.04, kernelZ[i % 3]], b: [rx, 0.06, 0], col: repairGlow ? [1.0, 0.78, 0.34] : colA, seed: i / 9 });
        }
      }
      if (inRepair) {
        // Explicit repair-loop arc from Ring 6 back to Kernel
        segBuf.push({ a: [0.14 + 5 * 0.18, 0.34, 0], b: [-0.22, 0.24, 0], col: [1.0, 0.65, 0.2], seed: 0.5 });
      }
      ringInst.instanceMatrix.needsUpdate = true;
      if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;

      // Approval Gate
      const hold = live.workCtrl.creditHold;
      const stale = live.workCtrl.creditStale;
      if (hold >= 0.98 && !lastHoldTriggered) {
        lastHoldTriggered = true;
        if (stale) {
          setWorkCtrl({ creditState: 'stale409', creditHold: 0 });
          verb('splash', { x01: 0.92, strength: 1.0 });
        } else {
          setWorkCtrl({ creditState: 'approved' });
          verb('gather', { strength: 1.0 });
        }
      } else if (hold < 0.2) {
        lastHoldTriggered = false;
      }
      const is409 = live.workCtrl.creditState === 'stale409';
      gateMat.color.set(is409 ? '#FF3B30' : live.workCtrl.creditState === 'approved' ? '#FFC857' : pal.c);
      gateMesh.scale.setScalar(1 + hold * 0.22);
    }

    if (ownMelt && activeProj !== 1 && activeProj !== 3) {
      setVerb('melt', 0);
      ownMelt = false;
    }

    // Drive real swarm & links verbs
    const swarmLevel = activeProj >= 0 ? Math.max(grammar.level.swarm, w2 * (dw[activeProj] > 0.05 ? dw[activeProj] : 0)) : grammar.level.swarm;
    swarm.update({
      dt, t, level: swarmLevel, proj: activeProj, room, px, pxScale, reduced, enabled, burst,
      creditAsOf: live.workCtrl.creditAsOf, paletteAccentA: colA, paletteAccentB: colB,
    });

    const hasLinks = segBuf.length > 0;
    if (hasLinks) links.setSegments(segBuf);
    const linkAlpha = hasLinks ? Math.max(w2 * (activeProj >= 0 ? dw[activeProj] : 0), grammar.level.links) : 0;
    links.update(t, linkAlpha, reduced, room);
  }

  function dispose() {
    groups.forEach((g) => root.remove(g));
    disposables.forEach((d) => d.dispose());
    parent.remove(root);
  }

  return { update, dispose };
}
