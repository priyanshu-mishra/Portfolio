import * as THREE from 'three';
import { live } from './bridge';

const NODES = 260, MAX_SEGMENTS = 56, NEAREST = 14, LINK = 0.62;

export const POLES = [
  { label: 'Quant / Risk', pos: [1.72, 0.92, 0.42] },
  { label: 'AI / Systems', pos: [-1.62, 1.02, -0.3] },
  { label: 'Infrastructure', pos: [-1.38, -1.1, 0.62] },
  { label: 'Design', pos: [1.5, -1.02, -0.58] },
] as const;

/**
 * About: hairline segments linking shell nodes near the pointer, plus four labelled domain poles.
 * `shell` is the About target positions (p0) of the particle body.
 */
export function createConstellation(parent: THREE.Object3D, shell: Float32Array, labelHost: HTMLElement | null) {
  const step = Math.floor(shell.length / 3 / NODES);
  const base = Array.from({ length: NODES }, (_, i) => new THREE.Vector3().fromArray(shell, i * step * 3));
  const now = base.map((v) => v.clone());
  const ndc = base.map(() => new THREE.Vector3());

  const pos = new Float32Array(MAX_SEGMENTS * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const mat = new THREE.LineBasicMaterial({ color: '#0E0E0E', transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  parent.add(lines);

  const labels = labelHost
    ? POLES.map((p) => {
        const el = document.createElement('span');
        el.className = 'pole';
        el.textContent = p.label;
        labelHost.appendChild(el);
        return { el, v: new THREE.Vector3(...p.pos), w: new THREE.Vector3() };
      })
    : [];

  const order: number[] = [];
  const center = new THREE.Vector3();
  function update(w0: number, t: number, camera: THREE.PerspectiveCamera, width: number, height: number, aspect: number) {
    const on = w0 > 0.01 && live.mode === 'hub';
    lines.visible = on;
    labels.forEach((l) => { l.el.style.opacity = '0'; });
    if (!on) return;

    // pointer, or a slow wandering point when there is no mouse
    const px = live.ndcX < 5 ? live.ndcX : Math.sin(t * 0.21) * 0.45;
    const py = live.ndcY < 5 ? live.ndcY : Math.cos(t * 0.17) * 0.35;

    parent.updateWorldMatrix(true, false);
    order.length = 0;
    for (let i = 0; i < NODES; i++) {
      const a = base[i], s = 0.11 * Math.sin(t * 0.8 + a.y * 3 + a.x * 2) * w0;
      const len = Math.max(a.length(), 1e-4);
      now[i].copy(a).multiplyScalar(1 + s / len);
      ndc[i].copy(now[i]).applyMatrix4(parent.matrixWorld).project(camera);
      const dx = (ndc[i].x - px) * aspect, dy = ndc[i].y - py;
      if (dx * dx + dy * dy < 0.16 && ndc[i].z < 1) order.push(i);
    }
    order.sort((i, j) => {
      const di = ((ndc[i].x - px) * aspect) ** 2 + (ndc[i].y - py) ** 2, dj = ((ndc[j].x - px) * aspect) ** 2 + (ndc[j].y - py) ** 2;
      return di - dj;
    });
    const near = order.slice(0, NEAREST);
    let n = 0;
    for (let a = 0; a < near.length && n < MAX_SEGMENTS; a++)
      for (let b = a + 1; b < near.length && n < MAX_SEGMENTS; b++) {
        if (now[near[a]].distanceTo(now[near[b]]) > LINK) continue;
        now[near[a]].toArray(pos, n * 6);
        now[near[b]].toArray(pos, n * 6 + 3);
        n++;
      }
    geo.setDrawRange(0, n * 2);
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 0.2 * w0;

    if (live.wide) labels.forEach((l) => {
      l.w.copy(l.v).applyMatrix4(parent.matrixWorld);
      parent.getWorldPosition(center);
      const n = l.w.clone().sub(center).normalize(), toCam = camera.position.clone().sub(l.w).normalize();
      const facing = 0.35 + 0.65 * Math.min(1, Math.max(0, (n.dot(toCam) + 0.2) / 0.4));
      l.w.project(camera);
      const x = (l.w.x * 0.5 + 0.5) * width, y = (-l.w.y * 0.5 + 0.5) * height;
      l.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      l.el.style.opacity = String((w0 * w0 * facing).toFixed(3));
    });
  }

  function dispose() { geo.dispose(); mat.dispose(); parent.remove(lines); labels.forEach((l) => l.el.remove()); }
  return { update, dispose };
}
