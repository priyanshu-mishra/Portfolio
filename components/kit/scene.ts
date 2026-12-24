/**
 * The desk behind the kit section, photographed. Every frame is the average of several renders from different points of
 * the lens opening (optics.ts), so near and far blur as they would through the real lens. While nothing moves the average
 * keeps improving, then drawing stops. The lights far away are drawn once each, at the size and shape of their blur.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SHELF } from '@/content/kit';
import { aperture, LENSES } from './optics';
import { drawScreen, galaxy, iphone, macbook, prime, s5ii, std, zoom } from './models';

type V = [number, number, number];
/** Where the camera stands for each panel, and what it looks at. `out` is how much further back an upright screen stands; `f` a focus other than the target. */
const STOPS: { eye: V; at: V; out: number; f?: number }[] = [
  { eye: [0.1, 0.36, 0.86], at: [0.05, 0.11, -0.2], out: 1.5, f: 0.47 },
  { eye: [0.2, 0.15, 0.78], at: [0.2, 0.078, 0.2], out: 1.15 },
  { eye: [0.1, 0.2, 0.56], at: [-0.16, 0.052, 0.04], out: 1.3 },
  { eye: [0.62, 0.42, 0.42], at: [0.1, 0.09, -0.42], out: 1.6 },
  { eye: [0.1, 0.17, 0.17], at: [0.1, 0.135, -0.56], out: 1.5 },
  { eye: [0.16, 1.5, -0.12], at: [0.1, 1.45, -1.3], out: 1.55 },
  { eye: [0.04, 0.98, -0.12], at: [0.1, 0.95, -1.3], out: 1.55 },
  { eye: [0.16, 0.5, -0.12], at: [0.1, 0.47, -1.3], out: 1.55 },
  { eye: [0.75, 1.5, -0.3], at: [22, 7.6, -40], out: 1, f: 1e4 },
];
const PITCH = 0.25, BOTTOM = 0.2, FACE = -1.2, MAX = 768, SHADE = '#0B1D18';
const SCREEN = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export interface Kit { go(s: number): void; focus(d: number | null): void; lens(k: keyof typeof LENSES): void; pick(name: string | null): void; dispose(): void }
export interface Events { pick(name: string): void; read(r: { focus: number; f: number; n: number }): void }

export function createKit(canvas: HTMLCanvasElement, log: string[], on: Events, still: boolean): Kit {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.autoClear = false;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(SHADE); scene.fog = new THREE.Fog(SHADE, 1.6, 4.5);
  const gen = new THREE.PMREMGenerator(gl), env = gen.fromScene(new RoomEnvironment(), 0.03); scene.environment = env.texture; scene.environmentIntensity = 0.42; gen.dispose();
  const lamp = new THREE.SpotLight('#FFE3BE', 26, 0, 0.62, 0.7, 2), LAMP = new THREE.Vector3(-0.9, 1.9, 0.75); lamp.position.copy(LAMP); lamp.target.position.set(0.1, 0.1, -0.2); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 0.6; lamp.shadow.camera.far = 4; lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.002; scene.add(lamp, lamp.target);
  const wash = new THREE.SpotLight('#FFF0DA', 8.5, 0, 0.8, 0.9, 2); wash.position.set(-0.7, 1.7, 0.6); wash.target.position.set(0.1, 0.9, -1.3); scene.add(wash, wash.target);

  // the desk: a cutting mat with a line every centimetre, so sizes can be read off it
  const mat = document.createElement('canvas'); mat.width = mat.height = 1024; { const x = mat.getContext('2d')!; x.fillStyle = '#1F5A49'; x.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 10; i++) { x.fillStyle = i ? 'rgba(214,240,226,.20)' : 'rgba(214,240,226,.62)'; const w = i ? 3 : 6; x.fillRect(i * 102.4, 0, w, 1024); x.fillRect(0, i * 102.4, 1024, w); } }
  const mt = new THREE.CanvasTexture(mat); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(20, 12); mt.colorSpace = THREE.SRGBColorSpace; mt.anisotropy = 16;
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2, 0.03, 1.2), std('#FFFFFF', 0.82, 0, { map: mt })); desk.position.set(0, -0.015, -0.25); desk.receiveShadow = true; scene.add(desk);

  const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0, rx = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0); scene.add(o); return o; };
  put(iphone(), 0.158, 0, 0.21, 0.16, -0.1); put(galaxy(), 0.25, 0, 0.18, -0.2, -0.1);
  const rest = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.05, 0.03, 3, 0.004), std('#B98A5B', 0.7)); rest.position.set(0.2, 0.025, 0.166); rest.castShadow = rest.receiveShadow = true; scene.add(rest);
  const body = s5ii(), z = zoom(); z.rotation.x = Math.PI / 2; z.position.set(0.003, 0.042, 0.024); body.add(z); put(body, -0.17, 0, -0.02, 0.62); put(prime(), -0.045, 0, 0.09);
  put(macbook(drawScreen(log)), 0.1, 0, -0.42);

  // the shelf: one spine a tool, wider for every place it was used
  const wood = std('#8C6A48', 0.72), tools = SHELF.flatMap((r, row) => r.tools.map((t) => ({ ...t, row, color: r.color }))), W = 0.78;
  const planks = new THREE.Group(); for (let i = 0; i <= SHELF.length; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.016, 0.2), wood); p.position.set(0.1, BOTTOM + i * PITCH - 0.008, FACE - 0.08); p.castShadow = p.receiveShadow = true; planks.add(p); }
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.018, PITCH * SHELF.length + 0.016, 0.2), wood); p.position.set(0.1 + s * (W / 2 + 0.028), BOTTOM + (PITCH * SHELF.length) / 2, FACE - 0.08); p.castShadow = p.receiveShadow = true; planks.add(p); } scene.add(planks);
  const atlas = document.createElement('canvas'); atlas.width = 2048; atlas.height = 2048; const ax = atlas.getContext('2d')!, cell = { w: 512, h: 128 };
  const books = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.03), std('#FFFFFF', 0.62), tools.length); books.castShadow = books.receiveShadow = true;
  const labelGeo = new THREE.PlaneGeometry(1, 1), cells = new Float32Array(tools.length * 4), labelMat = std('#FFFFFF', 0.62); labelMat.polygonOffset = true; labelMat.polygonOffsetFactor = -1;
  const spines = tools.map((t, i) => ({ t, w: 0.034 + t.at.length * 0.009, h: 0.178 + ((t.name.length * 7) % 5) * 0.009, x: 0, out: 0, to: 0, i }));
  SHELF.forEach((_, row) => { const r = spines.filter((s) => s.t.row === row), gap = 0.0025, sum = r.reduce((a, s) => a + s.w + gap, 0); let x = 0.1 - Math.min(W, sum) / 2; for (const s of r) { s.x = x + s.w / 2; x += s.w + gap; } });
  const face = new THREE.Color();
  spines.forEach((s, i) => {
    const X = (i % 4) * cell.w, Y = Math.floor(i / 4) * cell.h, aspect = s.h / s.w, hpx = Math.min(cell.h, Math.round(cell.w / aspect)); // the cell keeps the spine's own proportions
    face.set(s.t.color).offsetHSL(0, 0, ((i * 5) % 7) * 0.012 - 0.04); books.setColorAt(i, face);
    ax.fillStyle = `#${face.getHexString()}`; ax.fillRect(X, Y, cell.w, cell.h); const light = s.t.row === 0 || s.t.row === 3; ax.fillStyle = light ? '#1B1712' : '#FBF7EE'; ax.fillRect(X + 14, Y, 5, hpx); ax.fillRect(X + cell.w - 19, Y, 5, hpx);
    let size = Math.min(62, hpx * 0.62); ax.font = `600 ${size}px system-ui, sans-serif`; size *= Math.min(1, 430 / ax.measureText(s.t.name).width); ax.font = `600 ${size}px system-ui, sans-serif`; ax.textBaseline = 'middle'; ax.fillText(s.t.name, X + 40, Y + hpx / 2 + 2);
    cells.set([X / 2048, 1 - (Y + hpx) / 2048, cell.w / 2048, hpx / 2048], i * 4);
  });
  labelGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 4)); const tex = new THREE.CanvasTexture(atlas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; labelMat.map = tex;
  labelMat.onBeforeCompile = (s) => { s.vertexShader = `attribute vec4 aCell;\n${s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = aCell.xy + vec2(1. - uv.y, uv.x) * aCell.zw;')}`; }; // lettering runs down the spine
  const labels = new THREE.InstancedMesh(labelGeo, labelMat, tools.length); labels.receiveShadow = true; const o = new THREE.Object3D();
  const stand = () => { for (const s of spines) { o.position.set(s.x, BOTTOM + (SHELF.length - 1 - s.t.row) * PITCH + s.h / 2, FACE - 0.07 + s.out); o.scale.set(s.w, s.h, 0.14); o.updateMatrix(); books.setMatrixAt(s.i, o.matrix); o.position.z += 0.0702; o.scale.set(s.w * 0.94, s.h * 0.985, 1); o.updateMatrix(); labels.setMatrixAt(s.i, o.matrix); } books.instanceMatrix.needsUpdate = labels.instanceMatrix.needsUpdate = true; books.computeBoundingSphere(); labels.computeBoundingSphere(); };
  stand(); scene.add(books, labels);

  // far lights. A few are a town; the rest spell something once the lens is focused on them
  const word = document.createElement('canvas'); word.width = 640; word.height = 150; const wx = word.getContext('2d')!; wx.font = '700 104px system-ui, sans-serif'; wx.textAlign = 'center'; wx.fillText('what’s next?', 320, 108, 620); const px = wx.getImageData(0, 0, 640, 150).data;
  const at: number[] = [], tint: number[] = [], hue = new THREE.Color(), warm = ['#FFB45E', '#FFD9A0', '#FF7A4D', '#8FD8FF', '#FFF1D8'];
  const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < 150; y += 5) for (let x = 0; x < 640; x += 5) if (px[(y * 640 + x) * 4 + 3] > 130) { at.push(22 + (x - 320) * 0.0225, 7.6 - (y - 75) * 0.0225, -40); hue.set(warm[Math.floor(rnd(at.length, 1) * 5)]); tint.push(hue.r, hue.g, hue.b); }
  for (let i = 0; i < 170; i++) { at.push((rnd(i, 2) - 0.5) * 70, rnd(i, 3) ** 2 * 12 - 3, -44 - rnd(i, 4) * 25); hue.set(warm[Math.floor(rnd(i, 5) * 5)]).multiplyScalar(0.5); tint.push(hue.r, hue.g, hue.b); }
  const far = new THREE.BufferGeometry(); far.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); far.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const LU = { uVP: { value: new THREE.Matrix4() }, uBlur: { value: 0 }, uFocus: { value: 1 }, uDot: { value: 3 } };
  const lights = new THREE.Points(far, new THREE.ShaderMaterial({ uniforms: LU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 color; uniform mat4 uVP; uniform float uBlur, uFocus, uDot; varying vec3 vC; varying float vS; void main(){ gl_Position = uVP * vec4(position, 1.); vS = uDot + uBlur * abs(1. / uFocus - 1. / max(gl_Position.w, .1)); gl_PointSize = vS; vC = color * (.05 + 7. / (1. + vS * vS * .06)); }',
    fragmentShader: 'varying vec3 vC; varying float vS; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float g = 6.2831853 / 9., a = atan(p.y, p.x + 1e-5) + 6.2831853, e = cos(g * .5) / cos(mod(a, g) - g * .5), r = length(p); float k = clamp((e - r) * vS * .5, 0., 1.); gl_FragColor = vec4(vC * k * (.8 + .5 * r * r), 1.); }' })); lights.frustumCulled = false; lights.renderOrder = 9; scene.add(lights);

  // one render, the running average, and the print
  // the average needs 32 bits: late samples each add 1/300 or less, which 16 bits round away and leave streaks
  const deep = gl.extensions.has('EXT_color_buffer_float') && gl.extensions.has('EXT_float_blend'), flat = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const;
  const one = new THREE.WebGLRenderTarget(4, 4, { ...flat, type: THREE.HalfFloatType }), sum = new THREE.WebGLRenderTarget(4, 4, { ...flat, type: deep ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false }), most = deep ? MAX : 120;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const blend = new THREE.ShaderMaterial({ uniforms: { t: { value: one.texture }, k: { value: 1 } }, vertexShader: SCREEN, fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(12.)), k); }', transparent: true, depthTest: false, depthWrite: false });
  const print = new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture } }, vertexShader: SCREEN, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; vec2 p = vUv - .5; c *= 1. - .55 * dot(p, p); c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(.4545)), 1.); }', depthTest: false, depthWrite: false });

  const cam = new THREE.PerspectiveCamera(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3(); cam.matrixAutoUpdate = true;
  const lens: { f: number; n: number } = { ...LENSES.prime };
  let want = LENSES.prime as { f: number; n: number }, W2 = 1, H2 = 1, tall = false, above = false, goal = 0, s = 0, manual: number | null = null, inv = 1, mx = 0, my = 0, lx = 0, ly = 0, seed = 0, K = 0, n = 8, last = 0, raf = 0, seen = false, gone = false;
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio, 1.5, Math.sqrt(2.6e6 / (w * h))); W2 = Math.round(w * d); H2 = Math.round(h * d); tall = h > w; above = innerWidth <= 1000; gl.setPixelRatio(1); gl.setSize(W2, H2, false); one.setSize(W2, H2); sum.setSize(W2, H2); LU.uDot.value = 2.6 * d; K = 0; wake(); };
  const smooth = (u: number) => u * u * u * (u * (6 * u - 15) + 10), at3 = (v: V, to: THREE.Vector3) => to.set(v[0], v[1], v[2]);
  const pose = () => { // hold at each stop, travel between them
    const i = Math.min(STOPS.length - 2, Math.floor(s)), u = smooth(Math.min(1, Math.max(0, (s - i - 0.22) / 0.56))), p = STOPS[i], q = STOPS[i + 1], back = (x: typeof p, e: THREE.Vector3, t: THREE.Vector3) => { at3(x.eye, e); at3(x.at, t); if (tall) e.sub(t).multiplyScalar(x.out).add(t); };
    back(p, eye, aim); back(q, a, b); const di = 1 / (p.f ?? eye.distanceTo(aim)), dj = 1 / (q.f ?? a.distanceTo(b));
    // look along a blend of directions, not of targets: the last one is forty metres away
    aim.sub(eye).normalize(); b.sub(a).normalize(); eye.lerp(a, u); aim.lerp(b, u).normalize(); // never zero: neighbouring stops look less than half a turn apart
    right.crossVectors(aim, cam.up).normalize(); up.crossVectors(right, aim); eye.addScaledVector(right, lx * 0.035).addScaledVector(up, ly * 0.02);
    return manual ?? di + (dj - di) * u;
  };
  const render = (now: number) => {
    raf = 0; if (gone || !seen || document.hidden) return;
    const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000)), slow = now - last; last = now;
    const k = still ? 1 : 1 - Math.exp(-dt * 7); let move = Math.abs(goal - s) + Math.abs(mx - lx) * 0.3 + Math.abs(my - ly) * 0.3 + Math.abs(want.f - lens.f) * 40 + Math.abs(want.n - lens.n);
    s += (goal - s) * k; lx += (mx - lx) * k; ly += (my - ly) * k; lens.f += (want.f - lens.f) * k; lens.n += (want.n - lens.n) * k;
    const to = pose(); move += Math.abs(to - inv) * 3; inv += (to - inv) * k;
    let books2 = false; for (const p of spines) if (Math.abs(p.to - p.out) > 0.0004) { p.out += (p.to - p.out) * k; books2 = true; } if (books2) { stand(); move += 1; }
    if (move > 0.0015) { K = Math.min(K, n * 0.7); if (slow > 26) n = Math.max(3, n - 1); else if (slow < 19) n = Math.min(14, n + 1); }
    const focus = 1 / Math.max(inv, 1e-4), R = lens.f / lens.n / 2, near = 0.05, end = 90, hgt = (tall ? 0.018 : 0.012) / lens.f, asp = W2 / H2, T = near * hgt, L = T * asp, sx = above ? 0 : 0.34 * L, sy = above ? 0.46 * T : 0; // the subject sits right of the text, or above it
    cam.position.copy(eye); ahead.copy(eye).add(aim); cam.lookAt(ahead); cam.updateMatrixWorld(); lamp.position.copy(LAMP); gl.shadowMap.needsUpdate = true;
    LU.uBlur.value = (R * 2 * H2) / (2 * hgt); LU.uFocus.value = focus;
    for (let i = 0; i < n && K < most; i++, seed++, K++) {
      const [x, y] = aperture(seed), jx = (((seed * 0.6180339887) % 1) - 0.5) * (2 * L / W2), jy = (((seed * 0.7320508076) % 1) - 0.5) * (2 * T / H2), g = near / focus, dx = x * R * g + sx + jx, dy = y * R * g + sy + jy;
      if (!i) { cam.projectionMatrix.makePerspective(-L - sx, L - sx, T - sy, -T - sy, near, end); LU.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const [q, r] = aperture(seed * 3 + 1); lamp.position.x += q * 0.07; lamp.position.y += r * 0.07; }
      cam.position.copy(eye).addScaledVector(right, x * R).addScaledVector(up, y * R); cam.updateMatrixWorld(); cam.projectionMatrix.makePerspective(-L - dx, L - dx, T - dy, -T - dy, near, end); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      gl.setRenderTarget(one); gl.clear(); gl.render(scene, cam); blend.uniforms.k.value = 1 / (K + 1); quad.material = blend; gl.setRenderTarget(sum); gl.render(qs, qc);
    }
    gl.setRenderTarget(null); quad.material = print; gl.render(qs, qc); on.read({ focus, f: lens.f, n: lens.n });
    if (move > 0.0015 || K < most) wake();
  };
  const wake = () => { if (!raf && seen && !gone) { raf = requestAnimationFrame(render); } };

  // press anything to focus on it
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2(), hit = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); spot.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); cam.position.copy(eye); cam.updateMatrixWorld(); ray.setFromCamera(spot, cam); return ray.intersectObjects(scene.children.filter((c) => c !== lights), true)[0]; };
  const click = (e: MouseEvent) => { const h = hit(e); manual = h ? 1 / Math.max(0.3, a.copy(h.point).sub(eye).dot(aim)) : 1e-4; if (h && h.instanceId !== undefined && (h.object === books || h.object === labels)) on.pick(tools[h.instanceId].name); K = 0; wake(); };
  const look = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || still) return; mx = (e.clientX / innerWidth) * 2 - 1; my = 1 - (e.clientY / innerHeight) * 2; wake(); };
  canvas.addEventListener('click', click); addEventListener('pointermove', look, { passive: true });
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { K = 0; last = performance.now(); wake(); } }), back = () => { if (!document.hidden) wake(); }; ro.observe(canvas); io.observe(canvas); document.addEventListener('visibilitychange', back);
  return {
    go(v) { v = Math.max(0, Math.min(STOPS.length - 1, still ? Math.round(v) : v)); if (Math.abs(v - goal) < 1e-4) return; if (Math.round(v) !== Math.round(goal)) manual = null; goal = v; wake(); },
    focus(d) { manual = d === null ? null : 1 / d; wake(); },
    lens(k) { want = LENSES[k]; wake(); },
    pick(name) { for (const p of spines) p.to = p.t.name === name ? 0.045 : 0; wake(); },
    dispose() {
      gone = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', back); canvas.removeEventListener('click', click); removeEventListener('pointermove', look);
      scene.traverse((m) => { if (m instanceof THREE.Mesh || m instanceof THREE.Points) { m.geometry.dispose(); for (const v of [m.material].flat() as (THREE.Material & { map?: THREE.Texture | null })[]) { v.map?.dispose(); v.dispose(); } } });
      quad.geometry.dispose(); blend.dispose(); print.dispose(); one.dispose(); sum.dispose(); env.dispose(); gl.dispose();
    },
  };
}
