/**
 * Phase 5 P2: Side rooms 3D set (audio-reactive frequency petals, jiu-jitsu pressure orbits,
 * and 30-node AI safety cohort constellation). Active when `w3 > 0.002` and shotsMode !== 'legacy'.
 */
import * as THREE from 'three';
import { live } from './bridge';

const PETAL_N = 36;
const COHORT_N = 30;

export function createSideSet(parent: THREE.Object3D) {
  const root = new THREE.Group();
  root.visible = false;
  parent.add(root);

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // 1. 36 Audio-reactive radial petals
  const petalGeo = track(new THREE.BoxGeometry(0.032, 0.24, 0.08));
  const petalMat = track(new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
  }));
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_N);
  petalInst.frustumCulled = false;
  root.add(petalInst);

  // 2. Jiu-jitsu paired pressure orbits (two interlocked counter-rotating rings)
  const orbitGeo = track(new THREE.TorusGeometry(1.08, 0.012, 8, 64));
  orbitGeo.rotateX(Math.PI / 2);
  const bjjMat1 = track(new THREE.MeshBasicMaterial({ color: '#B8432F', transparent: true, opacity: 0, depthTest: false }));
  const bjjMat2 = track(new THREE.MeshBasicMaterial({ color: '#2A1426', transparent: true, opacity: 0, depthTest: false }));
  const bjjRing1 = new THREE.Mesh(orbitGeo, bjjMat1);
  const bjjRing2 = new THREE.Mesh(orbitGeo, bjjMat2);
  bjjRing1.rotation.z = 0.28;
  bjjRing2.rotation.z = -0.28;
  root.add(bjjRing1, bjjRing2);

  // 3. Teaching AI safety: 30-node cohort constellation ring & hub spokes
  const nodeGeo = track(new THREE.SphereGeometry(0.022, 8, 8));
  const nodeMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false }));
  const nodeInst = new THREE.InstancedMesh(nodeGeo, nodeMat, COHORT_N);
  nodeInst.frustumCulled = false;
  root.add(nodeInst);

  const spokePos = new Float32Array(COHORT_N * 6);
  for (let i = 0; i < COHORT_N; i++) {
    const a = (i / COHORT_N) * Math.PI * 2;
    spokePos[i * 6] = Math.cos(a) * 0.42;
    spokePos[i * 6 + 1] = 0.22;
    spokePos[i * 6 + 2] = Math.sin(a) * 0.42;
    spokePos[i * 6 + 3] = Math.cos(a) * 1.62;
    spokePos[i * 6 + 4] = 0.28 + Math.sin(a * 3) * 0.10;
    spokePos[i * 6 + 5] = Math.sin(a) * 1.62;
  }
  const spokeGeo = track(new THREE.BufferGeometry());
  spokeGeo.setAttribute('position', new THREE.BufferAttribute(spokePos, 3));
  const spokeMat = track(new THREE.LineBasicMaterial({ color: '#B8432F', transparent: true, opacity: 0, depthTest: false }));
  const cohortSpokes = new THREE.LineSegments(spokeGeo, spokeMat);
  cohortSpokes.frustumCulled = false;
  root.add(cohortSpokes);

  function update(w3: number, t: number, room: number, reduced: boolean, enabled: boolean) {
    if (!enabled || w3 <= 0.002) {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.scale.set(1, 1 - 0.35 * room, 1);

    const focus = live.sideFocus;
    const motion = reduced ? 0 : 1 - 0.55 * room;
    const tt = reduced ? 0 : t;
    const vis = w3 * w3;

    const musicBoost = focus === 'music' ? 1.35 : focus === 'all' ? 1.0 : 0.45;
    const bjjBoost = focus === 'bjj' ? 1.45 : focus === 'all' ? 1.0 : 0.4;
    const teachBoost = focus === 'teaching' ? 1.45 : focus === 'all' ? 1.0 : 0.4;

    // Audio-reactive petals
    petalMat.opacity = vis * 0.62 * Math.min(1, musicBoost);
    for (let i = 0; i < PETAL_N; i++) {
      const a = (i / PETAL_N) * Math.PI * 2 + tt * 0.08 * motion;
      const band = i % 3 === 0 ? live.bass : i % 3 === 1 ? live.mid : live.high;
      const h = (0.35 + band * 1.65 + live.beat * 0.45 + 0.15 * Math.sin(a * 3 + tt * motion)) * (focus === 'music' ? 1.25 : 1);
      const r = 1.48;
      dummy.position.set(Math.cos(a) * r, -0.05 + h * 0.08, Math.sin(a) * r);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(1, Math.max(0.25, h), 1);
      dummy.updateMatrix();
      petalInst.setMatrixAt(i, dummy.matrix);
      tmpColor.set(i % 2 === 0 ? '#B8432F' : '#2A1426');
      petalInst.setColorAt(i, tmpColor);
    }
    petalInst.instanceMatrix.needsUpdate = true;
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;

    // Jiu-jitsu pressure orbits
    bjjMat1.opacity = vis * 0.48 * Math.min(1.2, bjjBoost);
    bjjMat2.opacity = vis * 0.34 * Math.min(1.2, bjjBoost);
    bjjRing1.rotation.y = tt * 0.26 * motion;
    bjjRing2.rotation.y = -tt * 0.22 * motion;
    const pressure = 1 + live.bass * 0.08;
    bjjRing1.scale.setScalar(pressure);
    bjjRing2.scale.setScalar(1 / pressure);

    // 30-person AI safety cohort constellation
    nodeMat.opacity = vis * 0.72 * Math.min(1.2, teachBoost);
    spokeMat.opacity = vis * 0.26 * Math.min(1.2, teachBoost);
    cohortSpokes.rotation.y = tt * 0.06 * motion;
    for (let i = 0; i < COHORT_N; i++) {
      const a = (i / COHORT_N) * Math.PI * 2 + tt * 0.06 * motion;
      const y = 0.28 + Math.sin((i / COHORT_N) * Math.PI * 6) * 0.10;
      dummy.position.set(Math.cos(a) * 1.62, y, Math.sin(a) * 1.62);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(i % 5 === 0 ? 1.35 : 0.95);
      dummy.updateMatrix();
      nodeInst.setMatrixAt(i, dummy.matrix);
      tmpColor.set(i % 4 === 0 ? '#B8432F' : '#4E2A3C');
      nodeInst.setColorAt(i, tmpColor);
    }
    nodeInst.instanceMatrix.needsUpdate = true;
    if (nodeInst.instanceColor) nodeInst.instanceColor.needsUpdate = true;
  }

  function dispose() {
    disposables.forEach((d) => d.dispose());
    parent.remove(root);
  }

  return { update, dispose };
}
