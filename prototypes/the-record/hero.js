import { THREE, stage, rail, clock, Q, clamp, ease } from './common.js';
const dark = Q.get('t') === 'night'; document.body.classList.toggle('dark', dark);
document.querySelector('#theme').onclick = () => { location.search = dark ? '' : '?t=night'; };
const D = await (await fetch('data/aegis-var.json')).json();
const N = D.dates.length, ORDER = ['gaussian', 'hist', 'garch', 'gjr', 'fhs', 'split', 'rolling', 'aci', 'dtaci'];
const LX = 30, SY = 15, LZ = 4.6, X = (i) => (i / (N - 1) - .5) * LX, Zk = (k) => (k / 8 - .5) * LZ, Yv = (v) => v / D.scale * SY;
const S = stage({ bg: dark ? '#060A16' : '#EEECE6', bloom: dark ? .5 : 0, env: dark ? .3 : .8, flat: !dark });
const { scene, cam } = S; scene.fog = new THREE.Fog(scene.background, dark ? 9 : 10, 27);
const key = new THREE.DirectionalLight('#ffffff', dark ? 1.4 : 1.6); key.position.set(-5, 9, 6); scene.add(key);

// A cloth of fine threads. Eighteen are real (nine models, two confidence levels); the faint ones between only fill the weave.
const head = { value: 0 }, now = { value: -99 };
const thread = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending,
  uniforms: { uHead: head, uNow: now, uC: { value: new THREE.Color(o.c) }, uA: { value: o.a }, uFog: { value: new THREE.Vector2(scene.fog.near, scene.fog.far) } },
  vertexShader: 'varying float vX; varying float vD; void main(){ vX = position.x; vec4 m = modelViewMatrix * vec4(position, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }',
  fragmentShader: `varying float vX; varying float vD; uniform float uHead, uNow, uA; uniform vec3 uC; uniform vec2 uFog;
    void main(){ if (vX > uHead) discard; float lead = smoothstep(uNow - 1.6, uNow, vX) * (1. - step(uNow, vX)); float f = 1. - smoothstep(uFog.x, uFog.y, vD);
      f *= smoothstep(.15, 1.6, vD); gl_FragColor = vec4(uC * (1. + lead * ${dark ? '1.6' : '0.'}), min(1., uA * f * (1. + lead * 1.4))); }` });
const strands = (L, per, mat) => { const V = ORDER.map((m) => D.levels[L].var[m]), pos = [], idx = []; let r = 0;
  for (let j = 0; j <= 8 * per; j++) { const k = j / per, a = Math.floor(k), b = Math.min(8, a + 1), u = k - a; if (per > 1 && j % per === 0) continue;
    for (let i = 0; i < N; i++) { pos.push(X(i), Yv(V[a][i] * (1 - u) + V[b][i] * u), Zk(k)); if (i) idx.push(r * N + i - 1, r * N + i); } r++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  const o = new THREE.LineSegments(g, mat); o.frustumCulled = false; scene.add(o); };
const C = dark ? ['#8fb0ff', '#4d6fd0'] : ['#14151A', '#14151A'];
strands('95', 14, thread({ c: C[0], a: dark ? .13 : .15 })); strands('99', 14, thread({ c: C[1], a: dark ? .13 : .10 }));
strands('95', 1, thread({ c: dark ? '#dfe8ff' : '#14151A', a: dark ? .75 : .85 })); strands('99', 1, thread({ c: dark ? '#9db8ff' : '#14151A', a: dark ? .5 : .6 }));
// One needle per published breach, from the limit it broke to the loss that broke it.
const B = []; for (const L of ['95', '99']) ORDER.forEach((m, k) => { const f = D.levels[L].breach[m]; for (let i = 0; i < N; i++) if (f[i] === '1') B.push({ i, k, y0: Yv(D.levels[L].var[m][i]), y1: Yv(D.r[i]), L }); });
B.sort((a, b) => a.i - b.i);
const red = new THREE.MeshStandardMaterial({ color: dark ? '#ff4a26' : '#d23a1c', emissive: '#ff2f0c', emissiveIntensity: dark ? 1.7 : .3, roughness: .35 });
const rod = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0045, .0045, 1, 6), red, B.length), tip = new THREE.InstancedMesh(new THREE.SphereGeometry(.017, 16, 12), red, B.length);
rod.frustumCulled = tip.frustumCulled = false; scene.add(rod, tip);
// Days when all nine fail at 99%: one bar ties the nine tips together.
const nine = []; for (let i = 0; i < N; i++) if (ORDER.every((m) => D.levels[99].breach[m][i] === '1')) nine.push(i);
const bars = nine.map((i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, LZ, 10), red); b.rotation.x = Math.PI / 2; b.position.set(X(i), Yv(D.r[i]), 0); scene.add(b); return b; });
window.__count = { records: N * 18, breaches: B.length, nine: nine.length };

const c = X(43), move = rail([
  { t: 0, eye: [-19.5, 4.4, 8.6], at: [-8.6, -1.2, -.4], fov: 31 },
  { t: .15, eye: [c - 3.4, .9, 4.8], at: [c + .6, -.75, 0], fov: 38 },
  { t: .34, eye: [c + 2.4, -2.3, 4.6], at: [c - .1, -.8, 0], fov: 42 },
  { t: .50, eye: [c + 6.5, .95, 4.3], at: [c + 9.4, -.45, -.4], fov: 42 },
  { t: .68, eye: [X(960), 1.1, 4.4], at: [X(1330), -.3, -.3], fov: 42 },
  { t: .84, eye: [-1, 9.5, .6], at: [-1, -.5, 0], fov: 46 },
  { t: 1, eye: [-17.6, 2.9, 7.2], at: [-8.2, -1.0, -.4], fov: 33 },
]);
const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
const n = document.querySelector('#n'), cap = document.querySelector('#cap'), copy = document.querySelector('#copy');
clock(26, (t) => {
  const day = t < .34 ? -2 + ease((t - .05) / .27) * 96 : 94 + ease((t - .34) / .46) * (N - 94); head.value = -LX / 2 + (Q.has('s') ? 1 : ease(performance.now() / 2600)) * LX * 1.01; now.value = t < .03 || t > .82 ? -99 : X(day); let done = 0;
  B.forEach((b, j) => { const a = clamp((day - b.i) / (t < .34 ? 5 : 26)), e = 1 - Math.pow(1 - a, 3), y = b.y0 + (b.y1 - b.y0) * e, len = Math.max(1e-4, b.y0 - y); if (a > 0) done++;
    rod.setMatrixAt(j, M.compose(v3.set(X(b.i), (b.y0 + y) / 2, Zk(b.k)), q, sc.set(a > 0 ? 1 : 0, len, a > 0 ? 1 : 0))); tip.setMatrixAt(j, M.compose(v3.set(X(b.i), y, Zk(b.k)), q, sc.setScalar(a > 0 ? 1 : 0))); });
  rod.instanceMatrix.needsUpdate = tip.instanceMatrix.needsUpdate = true;
  bars.forEach((b, j) => { const a = ease((day - nine[j] - 3) / 14); b.visible = a > 0; b.scale.y = Math.max(.001, a); });
  copy.style.opacity = t < .07 || t > .93 ? 1 : 0; n.textContent = done.toLocaleString('en-GB'); cap.textContent = `of ${(N * 18).toLocaleString('en-GB')} forecasts broken by ${new Date(D.dates[clamp(Math.floor(day), 0, N - 1)]).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;
  const shift = Math.max(1 - ease((t - .06) / .12), ease((t - .88) / .1)); move(t, cam, S.ptr); cam.setViewOffset(innerWidth, innerHeight, innerWidth > 800 ? -innerWidth * .13 * shift : 0, 0, innerWidth, innerHeight); S.comp.render();
});
