import { THREE, stage, rail, clock, clamp, ease } from './common.js';
const S = stage({ bg: '#EEECE6', env: .9, flat: true, fov: 26 }); const { scene, cam, r } = S;
const W = 2.68, H = 2.98, RELIEF = 1.15, ink = '#14151A', red = '#D23A1C';
const img = await new THREE.ImageLoader().loadAsync('data/portrait.png'); const cv = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), cx = cv.getContext('2d', { willReadFrequently: true });
cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, img.width, img.height).data;
const at = (u, v, c) => { const x = clamp(u) * (img.width - 1), y = clamp(v) * (img.height - 1), a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b, p = (i, j) => px[(Math.min(j, img.height - 1) * img.width + Math.min(i, img.width - 1)) * 4 + c] / 255; return (p(a, b) * (1 - f) + p(a + 1, b) * f) * (1 - g) + (p(a, b + 1) * (1 - f) + p(a + 1, b + 1) * f) * g; };
const relief = (u, v) => (at(u, v, 1) - .55) * RELIEF;

// Forecast dots: the same 31,338 records as the hero, sorted by date from left to right.
const D = await (await fetch('data/aegis-var.json')).json(), raw = new Int16Array(await (await fetch('data/dots.bin')).arrayBuffer()), N = raw.length / 3;
const ORDER = ['gaussian', 'hist', 'garch', 'gjr', 'fhs', 'split', 'rolling', 'aci', 'dtaci'], rec = [];
for (let i = 0; i < D.dates.length; i++) for (const L of ['95', '99']) ORDER.forEach((m, k) => rec.push([i, k, D.levels[L].var[m][i], D.levels[L].breach[m][i] === '1', L, D.r[i]]));
const A = new Float32Array(N * 3), B = new Float32Array(N * 3), K = new Float32Array(N * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let j = 0; j < N; j++) { const q = rec[j], u = raw[j * 3] / 20000 + .5, v = .5 - raw[j * 3 + 1] / 20000;
  A.set([(q[0] / 1740 - .5) * 9, (q[3] ? q[5] : q[2]) / 1e4 * 7 + .45, (q[1] / 8 - .5) * 2.2], j * 3); B.set([raw[j * 3] / 20000 * W, raw[j * 3 + 1] / 20000 * H, relief(u, v)], j * 3); K.set([1 - at(u, v, 0), q[3] ? 1 : 0, rnd(), v], j * 4); }
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(B, 3)); g.setAttribute('aSheet', new THREE.BufferAttribute(A, 3)); g.setAttribute('aK', new THREE.BufferAttribute(K, 4));
const uM = { value: 1 }, dots = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { uM, uPx: { value: 1 }, uInk: { value: new THREE.Color(ink) }, uRed: { value: new THREE.Color(red) } },
  vertexShader: `attribute vec3 aSheet; attribute vec4 aK; uniform float uM, uPx; varying float vR; varying float vA;
    void main(){ float d = aK.z * .35 + (position.x + 1.34) / 2.68 * .25; float m = clamp((uM * 1.6 - d), 0., 1.); m = m * m * (3. - 2. * m);
      vec3 p = mix(aSheet, position, m); float arc = sin(m * 3.14159); p += arc * vec3(sin(aK.z * 40.) * .12, .35 + .25 * aK.z, cos(aK.z * 57.) * .55);
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; vR = aK.y * (1. - m); vA = 1.;
      float size = mix(.0075 + .006 * aK.y, .0068 + .0085 * aK.x, m); gl_PointSize = max(1., size * uPx / -mv.z); }`,
  fragmentShader: `uniform vec3 uInk, uRed; varying float vR; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = 1. - smoothstep(.36, .5, d); if (a < .05) discard; gl_FragColor = vec4(mix(uInk, uRed, vR), a * vA); }` })); dots.frustumCulled = false;

scene.add(dots);

const cap = document.querySelector('#cap');
const fall = rail([{ t: 0, eye: [-4.6, 1.5, 4.4], at: [-.3, .1, 0], fov: 34 }, { t: .3, eye: [-3.2, .3, 5.0], at: [0, 0, 0], fov: 32 }, { t: .62, eye: [.4, .1, 7.3], at: [0, -.02, 0], fov: 27 }, { t: 1, eye: [1.6, .3, 7.0], at: [0, 0, 0], fov: 27 }]);
clock(14, (t, dt, now) => {
  uM.value = ease((t - .12) / .55); fall(t, cam, S.ptr, .1); cap.textContent = '31,338 dots, one for every forecast';
  dots.material.uniforms.uPx.value = innerHeight * r.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)) * 2 / 2; cam.setViewOffset(innerWidth, innerHeight, innerWidth > 800 ? -innerWidth * .14 : 0, innerHeight * -.05, innerWidth, innerHeight); S.comp.render();
});
window.__count = { dots: N, records: rec.length };
