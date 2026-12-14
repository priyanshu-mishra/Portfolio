import * as THREE from 'three';
import type { Shots } from '../shots';

/** Path line, knot handles (cam = amber, look = cyan) and look-at connectors, added to the scene. */
export interface Gizmo {
  update(shots: Shots, sel: number, path: Float32Array | null): void;
  setNow(v: THREE.Vector3): void;
  dispose(): void;
}

const C_CAM = new THREE.Color('#ffb454'), C_SEL = new THREE.Color('#ffffff'), C_LOOK = new THREE.Color('#5ad1ff');

export function createGizmo(scene: THREE.Scene): Gizmo {
  const group = new THREE.Group();
  group.name = 'director-gizmo';
  group.renderOrder = 999;
  const mats: THREE.Material[] = [];
  const mk = <T extends THREE.Material>(m: T) => { m.depthTest = false; m.transparent = true; mats.push(m); return m; };

  const pathLine = new THREE.Line(new THREE.BufferGeometry(), mk(new THREE.LineBasicMaterial({ color: 0xffb454, opacity: 0.85 })));
  const links = new THREE.LineSegments(new THREE.BufferGeometry(), mk(new THREE.LineBasicMaterial({ color: 0x5ad1ff, opacity: 0.25 })));
  const camPts = new THREE.Points(new THREE.BufferGeometry(), mk(new THREE.PointsMaterial({ size: 11, sizeAttenuation: false, vertexColors: true })));
  const lookPts = new THREE.Points(new THREE.BufferGeometry(), mk(new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, color: C_LOOK })));
  const nowPt = new THREE.Points(new THREE.BufferGeometry(), mk(new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, color: 0xff4d6d })));
  nowPt.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  for (const o of [pathLine, links, camPts, lookPts, nowPt]) { o.frustumCulled = false; o.renderOrder = 999; group.add(o); }
  scene.add(group);

  function update(shots: Shots, sel: number, path: Float32Array | null) {
    const ks = shots.knots;
    const pts = path && path.length >= 6 && path.length % 3 === 0 ? path : Float32Array.from(ks.flatMap((k) => k.cam));
    pathLine.geometry.dispose(); pathLine.geometry = new THREE.BufferGeometry();
    pathLine.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));

    const cp = new Float32Array(ks.length * 3), lp = new Float32Array(ks.length * 3), cc = new Float32Array(ks.length * 3), ln = new Float32Array(ks.length * 6);
    ks.forEach((k, i) => {
      cp.set(k.cam, i * 3); lp.set(k.look, i * 3);
      (i === sel ? C_SEL : C_CAM).toArray(cc, i * 3);
      ln.set(k.cam, i * 6); ln.set(k.look, i * 6 + 3);
    });
    camPts.geometry.dispose(); camPts.geometry = new THREE.BufferGeometry();
    camPts.geometry.setAttribute('position', new THREE.BufferAttribute(cp, 3));
    camPts.geometry.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    lookPts.geometry.dispose(); lookPts.geometry = new THREE.BufferGeometry();
    lookPts.geometry.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    links.geometry.dispose(); links.geometry = new THREE.BufferGeometry();
    links.geometry.setAttribute('position', new THREE.BufferAttribute(ln, 3));
  }

  return {
    update,
    setNow(v) {
      const a = nowPt.geometry.getAttribute('position') as THREE.BufferAttribute;
      a.setXYZ(0, v.x, v.y, v.z); a.needsUpdate = true;
    },
    dispose() {
      scene.remove(group);
      for (const o of [pathLine, links, camPts, lookPts, nowPt]) o.geometry.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
