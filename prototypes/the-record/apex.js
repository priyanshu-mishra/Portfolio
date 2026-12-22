import { THREE, stage, rail, clock, clamp, ease, thread, pin } from './common.js';
import { canyon, X, Z, W } from './shapes.js';
document.body.classList.add('dark');
// One real run of the public Rust kernel (seed 42, 300 ticks, crash injected at tick 150). Every rib is one tick, every step one price level.
const D = await (await fetch('data/apex.json')).json(), F = D.f, S = stage({ bg: '#070d1f', env: .10, fov: 34, bloom: .3 }), { scene, cam } = S; S.r.toneMappingExposure = 1.15;
scene.fog = new THREE.Fog('#070d1f', 16, 46);
const rows = canyon(F);
const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(rows.map((r) => r[0])), 1));
const uT = { value: 0 }, grow = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float g = clamp((uT - aT) / 3., 0., 1.); transformed.y *= 1. - pow(1. - g, 3.); transformed *= step(.0001, g); }'); }; return m; };
const walls = new THREE.InstancedMesh(g, grow(new THREE.MeshStandardMaterial({ roughness: .72 })), rows.length); walls.customDepthMaterial = grow(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
const M = new THREE.Matrix4(), bid = new THREE.Color('#6f86c9'), ask = new THREE.Color('#c9d3ee');
rows.forEach(([t, x, w, h, s], i) => { M.makeScale(w, h, W).setPosition(x, 0, Z(t)); walls.setMatrixAt(i, M); walls.setColorAt(i, s < 0 ? bid : ask); }); walls.castShadow = walls.receiveShadow = true; walls.frustumCulled = false; scene.add(walls);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#08184a', roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.002; floor.receiveShadow = true; scene.add(floor);
const mid = F.map((f, i) => new THREE.Vector3(X(f[0]), .03, Z(i + 1))), river = thread(mid, new THREE.Color('#eaf0ff').multiplyScalar(1.6), 3); scene.add(river);
const xs = X(F[149][0]), cut = thread([new THREE.Vector3(xs + .3, .03, Z(150.5)), new THREE.Vector3(xs + 2.9, .03, Z(150.5))], new THREE.Color('#ff3a20').multiplyScalar(1.8), 4); scene.add(cut);
const tag = pin('Tick 150: one sell order left', new THREE.Vector3(xs + 2.9, .05, Z(150.5)), 'red');
const sun = new THREE.DirectionalLight('#ffd9ae', 3.6); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .01; sun.position.set(-9, 11, 8); scene.add(sun, new THREE.HemisphereLight('#6f92f0', '#0a1020', .6));
const at = (t, y = 0, dx = 0) => [X(F[t - 1][0]) + dx, y, Z(t)];
const move = rail([{ t: 0, eye: at(1, 3.4, -1.6).map((v, i) => i === 2 ? v + 4 : v), at: at(30, .2), fov: 38 }, { t: .17, eye: at(8, 1.3), at: at(45, .35), fov: 44 }, { t: .38, eye: at(104, .55), at: at(140, .3), fov: 50 }, { t: .5, eye: [xs + .5, 4.6, Z(138)], at: [xs + .5, 0, Z(151)], fov: 36 }, { t: .6, eye: [xs + .3, 3.9, Z(141)], at: [xs + .3, 0, Z(153)], fov: 36 }, { t: .7, eye: at(158, 3.6), at: at(200, 0), fov: 44 }, { t: .82, eye: at(206, 2.8), at: at(262, 0), fov: 46 }, { t: 1, eye: [-3, 19, 18], at: [2.2, 0, -3.6], fov: 44 }]);
const n = document.querySelector('#n'), cap = document.querySelector('#cap'), copy = document.querySelector('#copy');
window.__count = { ticks: F.length, levels: rows.length, asks150: F[149][2].length / 2, hash: D.hash };
clock(20, (t) => {
  const k = t < .44 ? clamp((t - .02) / .42) * 149 : t < .6 ? 149 + (t - .44) / .16 * 14 : 163 + clamp((t - .6) / .3) * 146; uT.value = k + 3 * clamp(t * 20) ; const i = Math.round(clamp(k, 1, 300)) - 1, f = F[i];
  river.draw(k / 300); cut.visible = k >= 150; n.textContent = `$${f[0].toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; cap.textContent = `Tick ${i + 1} of 300. Buy levels ${f[1].length / 2}, sell levels ${f[2].length / 2}. Simulated market.`;
  copy.style.opacity = t < .1 ? 1 : 0; move(t, cam, S.ptr, .05); cam.setViewOffset(innerWidth, innerHeight, innerWidth > 800 ? -innerWidth * .08 : 0, 0, innerWidth, innerHeight); tag.put(cam, k >= 150 && t < .8 ? 1 : 0); S.comp.render();
});
