import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
export { THREE };
export const Q = new URLSearchParams(location.search);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export function stage({ bg, bloom = 0, ao = 0, fov = 34, env = .5, flat = false }) {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = flat ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; document.body.prepend(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = env;
  const cam = new THREE.PerspectiveCamera(fov, 1, .05, 200);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new EffectComposer(r, rt); comp.addPass(new RenderPass(scene, cam));
  let gt; if (ao) { gt = new GTAOPass(scene, cam, 4, 4); gt.updateGtaoMaterial({ radius: ao, distanceExponent: 1.4, thickness: 1, scale: 1.2, samples: 12 }); comp.addPass(gt); }
  let bl; if (bloom) { bl = new UnrealBloomPass(new THREE.Vector2(4, 4), bloom, .55, 1.0); comp.addPass(bl); }
  comp.addPass(new OutputPass());
  const size = () => { r.setSize(innerWidth, innerHeight); comp.setPixelRatio(r.getPixelRatio()); comp.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', size); size();
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; });
  return { r, scene, cam, comp, ptr, bl, gt };
}

/** Smooth camera path: keys are { t, eye, at, fov }. Centripetal curve through both, so no corner is ever visible. */
export function rail(keys) {
  const V = (a) => new THREE.Vector3(...a);
  const E = new THREE.CatmullRomCurve3(keys.map((k) => V(k.eye)), false, 'centripetal'), A = new THREE.CatmullRomCurve3(keys.map((k) => V(k.at)), false, 'centripetal');
  const n = keys.length - 1;
  return (t, cam, ptr, sway = .12) => {
    let i = 0; while (i < n - 1 && t > keys[i + 1].t) i++;
    const u = clamp((t - keys[i].t) / (keys[i + 1].t - keys[i].t)), e = ease(u) * .65 + u * .35, g = (i + e) / n;
    E.getPoint(g, cam.position); const at = A.getPoint(g);
    ptr.sx += (ptr.x - ptr.sx) * .06; ptr.sy += (ptr.y - ptr.sy) * .06;
    const d = cam.position.distanceTo(at), side = new THREE.Vector3().subVectors(at, cam.position).cross(cam.up).normalize();
    cam.position.addScaledVector(side, ptr.sx * d * sway); cam.position.y -= ptr.sy * d * sway * .6;
    cam.fov = keys[i].fov + (keys[i + 1].fov - keys[i].fov) * e; if (cam.aspect < 1) cam.fov = Math.min(72, cam.fov * 1.75); cam.updateProjectionMatrix(); cam.lookAt(at);
  };
}

/** One clock for autoplay, the scrubber and screenshots (?s=0.4 freezes a frame). */
export function clock(seconds, tick) {
  const bar = document.querySelector('#scrub'); let t = Q.has('s') ? +Q.get('s') : 0, play = !Q.has('s'), last = performance.now();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { t = 1; play = false; }
  bar?.addEventListener('input', () => { t = +bar.value; play = false; });
  document.querySelector('#play')?.addEventListener('click', () => { if (t >= 1) t = 0; play = !play; });
  window.__set = (v) => { t = v; play = false; };
  const loop = (now) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (play) t = Math.min(1, t + dt / seconds);
    if (bar) bar.value = t; const b = document.querySelector('#play'); if (b) b.textContent = play && t < 1 ? 'Pause' : 'Play';
    tick(t, dt, now / 1000); window.__ready = (window.__ready || 0) + 1; requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** Constant-pixel-width line that can be drawn on from 0 to 1. */
export function thread(pts, color, width) {
  const g = new LineGeometry(); g.setPositions(pts.flatMap((p) => [p.x, p.y, p.z]));
  const m = new LineMaterial({ color, linewidth: width, worldUnits: false }), l = new Line2(g, m), n = pts.length - 1; l.frustumCulled = false;
  l.draw = (u) => { l.visible = u > 0; g.instanceCount = Math.max(1, Math.ceil(clamp(u) * n)); }; return l;
}
/** HTML label pinned to a 3D point. */
export function pin(text, at, cls = '') {
  const e = document.createElement('div'); e.className = 'pin ' + cls; e.textContent = text; document.body.append(e); const v = new THREE.Vector3();
  return { e, at, put(cam, a) { v.copy(this.at).project(cam); e.style.opacity = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 ? a : 0; e.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px)`; } };
}
