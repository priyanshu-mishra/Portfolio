/**
 * Phase 5 P2: Contact constellation reveal (`w4 > 0.05` on hub ONLY: `room < 0.05`).
 * Shows miniature geometric constellations representing About, Path, Work and Side connected
 * by quiet hairlines, leaving inner route strips (/colophon, /writing/*) completely clear.
 */
import * as THREE from 'three';

export function createContactSet(parent: THREE.Object3D) {
  const root = new THREE.Group();
  root.visible = false;
  parent.add(root);

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };

  const darkMat = track(new THREE.MeshBasicMaterial({ color: '#0E0E0E', wireframe: true, transparent: true, opacity: 0, depthTest: false }));
  const accMat = track(new THREE.MeshBasicMaterial({ color: '#B8432F', wireframe: true, transparent: true, opacity: 0, depthTest: false }));

  // Four miniature world glyphs above the horizon line
  const aboutMesh = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.24, 1)), darkMat);
  aboutMesh.position.set(-1.95, 0.56, -0.1);

  const pathMesh = new THREE.Mesh(track(new THREE.TorusGeometry(0.22, 0.025, 8, 28)), accMat);
  pathMesh.position.set(-0.68, 0.64, 0.05);

  const workMesh = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.25, 0)), darkMat);
  workMesh.position.set(0.68, 0.64, 0.05);

  const sideMesh = new THREE.Mesh(track(new THREE.TorusKnotGeometry(0.16, 0.025, 36, 6)), accMat);
  sideMesh.position.set(1.95, 0.56, -0.1);

  root.add(aboutMesh, pathMesh, workMesh, sideMesh);

  // Connecting constellation filaments back down to the central Contact point (0, 0, 0)
  const linkVerts = new Float32Array([
    -1.95, 0.56, -0.1, -0.68, 0.64, 0.05,
    -0.68, 0.64, 0.05, 0.68, 0.64, 0.05,
    0.68, 0.64, 0.05, 1.95, 0.56, -0.1,
    -1.95, 0.56, -0.1, 0, 0, 0,
    -0.68, 0.64, 0.05, 0, 0, 0,
    0.68, 0.64, 0.05, 0, 0, 0,
    1.95, 0.56, -0.1, 0, 0, 0,
  ]);
  const linkGeo = track(new THREE.BufferGeometry());
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkVerts, 3));
  const linkMat = track(new THREE.LineBasicMaterial({ color: '#0E0E0E', transparent: true, opacity: 0, depthTest: false }));
  const links = new THREE.LineSegments(linkGeo, linkMat);
  links.frustumCulled = false;
  root.add(links);

  function update(w4: number, t: number, room: number, reduced: boolean, enabled: boolean) {
    if (!enabled || room >= 0.05 || w4 <= 0.05) {
      root.visible = false;
      return;
    }
    root.visible = true;
    const vis = w4 * w4 * (1 - room * 20);
    darkMat.opacity = vis * 0.28;
    accMat.opacity = vis * 0.42;
    linkMat.opacity = vis * 0.14;

    const tt = reduced ? 0 : t;
    aboutMesh.rotation.y = tt * 0.22;
    aboutMesh.position.y = 0.56 + Math.sin(tt * 0.5) * 0.04;
    pathMesh.rotation.x = 0.5 + tt * 0.18;
    pathMesh.rotation.y = tt * 0.25;
    workMesh.rotation.y = -tt * 0.24;
    workMesh.position.y = 0.64 + Math.cos(tt * 0.45) * 0.04;
    sideMesh.rotation.z = tt * 0.18;
    sideMesh.rotation.x = tt * 0.14;
  }

  function dispose() {
    disposables.forEach((d) => d.dispose());
    parent.remove(root);
  }

  return { update, dispose };
}
