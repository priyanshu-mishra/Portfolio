/**
 * The desk behind the kit section, photographed. There is one moving light: each render puts it somewhere else on the lamp,
 * the window or the ceiling, and the picture is the average, so shadows are soft where they would be and corners go dark on
 * their own. While nothing moves the average keeps improving, then drawing stops. Scrolling moves the camera (a GSAP
 * timeline) and the sun: it is late afternoon at the top of the section and night at the bottom.
 * The section arrives and leaves as dots. Each dot takes its colour from the finished picture, at the spot it lands on.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { SHELF } from '@/content/kit';
import { disc, halton } from './sample';
import { add, box, camera, cup, drawLaptop, drawMonitor, galaxy, iphone, macbook, mat, monitor, mouse, pen } from './models';

type V = [number, number, number];
/** Where the camera stands for each panel, what it looks at, how wide it sees, how far back an upright screen stands, and how late it is (0 sun, 1 night). */
const STOPS: { eye: V; at: V; wide: number; out: number; night: number }[] = [
  { eye: [0.1, 0.72, 1.6], at: [0, 0.37, -0.12], wide: 0.33, out: 1.35, night: 0 },
  { eye: [-0.2, 0.46, 0.94], at: [0.02, 0.2, -0.1], wide: 0.3, out: 1.45, night: 0.12 },
  { eye: [0.11, 0.25, 0.5], at: [0.335, 0.018, 0.115], wide: 0.25, out: 1.25, night: 0.2 },
  { eye: [-0.33, 0.24, 0.6], at: [-0.42, 0.035, 0.07], wide: 0.25, out: 1.3, night: 0.28 },
  { eye: [0.05, 0.27, 0.36], at: [0, 0.13, -0.13], wide: 0.27, out: 1.5, night: 0.45 },
  { eye: [-0.5, 1.2, 0.42], at: [-0.53, 1.25, -0.4], wide: 0.29, out: 1.2, night: 0.42 },
  { eye: [0.25, 1.12, 0.42], at: [0.02, 1.12, -0.4], wide: 0.36, out: 1.35, night: 0.52 },
  { eye: [0.2, 0.98, 0.42], at: [0.17, 0.965, -0.4], wide: 0.29, out: 1.2, night: 0.66 },
  { eye: [-0.12, 0.66, 1.72], at: [0, 0.42, -0.12], wide: 0.35, out: 1.3, night: 1 },
];
const MAX = 720, WALL = -0.44, LOW = 0.86, HIGH = 1.16, WOOD = '#A98660';
/** What each render in a round lights with. A round is always finished, so the brightness never flickers. */
const ROUND = ['room', 'lamp', 'room', 'sun', 'room'] as const, ROOM = 3;
const SCREEN = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
/** Exposure to paper: a filmic curve, applied to the average. */
const TONE = /* glsl */ `vec3 tone(vec3 c){ c *= 1.12; c = pow(c, vec3(1.12)); c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(.4545)); }`;

export interface Kit { go(s: number): void; dots(arrive: number, leave: number): void; pick(name: string | null): void; dispose(): void }
export interface Events { pick(name: string): void; ink: [string, string] }

export async function createKit(canvas: HTMLCanvasElement, log: string[], on: Events, still: boolean): Promise<Kit> {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.autoClear = false; gl.setClearColor(0, 0);
  const pic = new THREE.TextureLoader().setPath('/desk/'), tex = async (n: string, rx: number, ry: number, color = false) => { const t = await pic.loadAsync(n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 16; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const gltf = new GLTFLoader().setPath('/desk/');
  let made: Awaited<ReturnType<typeof load>>;
  const load = () => Promise.all([new HDRLoader().loadAsync('/desk/room.hdr'), tex('walnut.webp', 1, 1, true), tex('walnut-n.webp', 1, 1), tex('walnut-r.webp', 1, 1), tex('wall-n.webp', 6, 3), tex('leather-n.webp', 1, 1), gltf.loadAsync('desk_lamp_arm_01.gltf'), gltf.loadAsync('potted_plant_02.gltf'), gltf.loadAsync('potted_plant_04.gltf')]);
  try { made = await load(); } catch (e) { gl.dispose(); throw e; }
  const [hdr, wood, woodN, woodR, wallN, hide, armLamp, leafy, haworthia] = made;
  const scene = new THREE.Scene(), gen = new THREE.PMREMGenerator(gl); hdr.mapping = THREE.EquirectangularReflectionMapping; const env = gen.fromEquirectangular(hdr); scene.environment = env.texture; scene.environmentRotation.y = 2.2; gen.dispose(); hdr.dispose();

  // the room
  const veneer = (rx: number, ry: number, turn = 0) => { const c = (t: THREE.Texture) => { const u = t.clone(); u.repeat.set(rx, ry); u.rotation = turn; u.needsUpdate = true; return u; }; return mat(WOOD, 0.62, 0, { map: c(wood), normalMap: c(woodN), roughnessMap: c(woodR), normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.18, clearcoatRoughness: 0.42 }); };
  const wall = mat('#D2C5B4', 0.94, 0, { normalMap: wallN, normalScale: new THREE.Vector2(0.7, 0.7) }), glow = { value: 1 };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.6), wall); back.position.set(0, 1.05, WALL); back.receiveShadow = true; scene.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), veneer(4, 5)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.74, 1.6); floor.receiveShadow = true; scene.add(floor);
  const desk = add(scene, box(1900, 32, 800, 4), veneer(1.3, 0.62), 0, -16, -10); desk.name = 'desk';
  for (const s of [-1, 1]) add(scene, box(40, 720, 620, 4), mat('#1A1816', 0.6, 0.4), s * 840, -390, -20);
  { const h = hide.clone(); h.repeat.set(5, 2.2); h.needsUpdate = true; add(scene, box(980, 3, 400, 1.4), mat('#3B2519', 0.66, 0, { normalMap: h, normalScale: new THREE.Vector2(0.9, 0.9) }), 60, 1.5, 85); }
  for (const y of [LOW, HIGH]) add(scene, box(1500, 24, 190, 3), veneer(1.05, 0.13), 0, y * 1000 - 12, WALL * 1000 + 95);

  const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0, rx = 0, size = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.scale.setScalar(size); scene.add(o); return o; };
  const laptop = drawLaptop(log), big = drawMonitor(), FLAT = -Math.PI / 2;
  put(macbook(laptop), 0, 0.003, 0.05); put(monitor(big), 0, 0.485, -0.24);
  put(mouse(), 0.29, 0.003, 0.13, -0.06); put(iphone(), 0.425, 0.0075, 0.125, -0.14, FLAT); { const h = hide.clone(); h.repeat.set(1, 1); h.needsUpdate = true; put(camera(mat('#121214', 0.8, 0, { normalMap: h, normalScale: new THREE.Vector2(1.7, 1.7) })), -0.5, 0, 0.0, 0.42); }
  put(galaxy(), -0.3, 0.0085, 0.13, 0.16, FLAT); put(pen(), -0.235, 0.0055, 0.135, 0.1, FLAT); put(cup(), 0.36, 0, -0.1, -0.7);
  put(armLamp.scene, 0.57, 0, -0.18, Math.PI - 0.3, 0, 0.86); put(leafy.scene, -0.74, 0, -0.17, 0.5, 0, 0.62); // the lamp clamps to the back edge
  put(haworthia.scene, 0.64, HIGH, WALL + 0.095, 0.6, 0, 0.72);
  // the laptop's lead, over the back of the desk
  { const c = new THREE.CatmullRomCurve3(([[-0.178, 0.009, -0.03], [-0.23, 0.0045, -0.05], [-0.25, 0.0035, -0.16], [-0.17, 0.0035, -0.27], [-0.21, 0.0035, -0.38], [-0.21, -0.05, -0.425]] as V[]).map((v) => new THREE.Vector3(...v))); add(scene, new THREE.TubeGeometry(c, 90, 0.0019, 10), mat('#D9D4CB', 0.8)); }
  // a window out of the picture: only the shadow of its bars comes in
  const bars = new THREE.Group(); const bar = (w: number, h: number, x: number, y: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03)); m.position.set(x, y, 0); bars.add(m); };
  for (const x of [-0.62, 0, 0.62]) bar(0.045, 2, x, 0); for (const y of [-0.75, -0.12, 0.5]) bar(1.5, 0.045, 0, y);
  bars.position.set(-1.72, 1.36, 1.12); bars.lookAt(0, 0.4, -0.2); bars.traverse((m) => { if (m instanceof THREE.Mesh) { m.castShadow = true; m.material.colorWrite = false; m.material.depthWrite = false; } }); scene.add(bars);

  // the shelves: one spine a tool, wider for every place it was used
  const tools = SHELF.flatMap((r, row) => r.tools.map((t) => ({ ...t, row, color: r.color }))), atlas = document.createElement('canvas'); atlas.width = atlas.height = 2048; const ax = atlas.getContext('2d')!, cell = { w: 512, h: 128 };
  const cloth = hide.clone(); cloth.repeat.set(0.6, 0.6); cloth.needsUpdate = true;
  const books = new THREE.InstancedMesh(box(1000, 1000, 1000, 30), mat('#FFFFFF', 0.78, 0, { normalMap: cloth, normalScale: new THREE.Vector2(0.35, 0.35) }), tools.length); books.castShadow = books.receiveShadow = true;
  const labelGeo = new THREE.PlaneGeometry(1, 1), cells = new Float32Array(tools.length * 4), labelMat = mat('#FFFFFF', 0.78, 0, { polygonOffset: true, polygonOffsetFactor: -1 });
  const spines = tools.map((t, i) => ({ t, w: 0.0245 + t.at.length * 0.0052, h: 0.178 + ((t.name.length * 7) % 5) * 0.009, x: 0, out: 0, to: 0, i }));
  [0, 1].forEach((k) => { const r = spines.filter((s) => (s.t.row > 2 ? 1 : 0) === k), wide = r.reduce((a, s) => a + s.w + 0.0015, 0); let x = k ? 0.7 - wide : -0.7, row = -1; for (const s of r) { if (row >= 0 && s.t.row !== row) x += 0.004; row = s.t.row; s.x = x + s.w / 2; x += s.w + 0.0015; } });
  const face = new THREE.Color();
  spines.forEach((s, i) => {
    const X = (i % 4) * cell.w, Y = Math.floor(i / 4) * cell.h, hpx = Math.min(cell.h, Math.round((cell.w * s.w) / s.h)); // the cell keeps the spine's own proportions
    face.set(s.t.color).offsetHSL(0, 0, ((i * 5) % 7) * 0.014 - 0.045); books.setColorAt(i, face);
    ax.fillStyle = `#${face.getHexString()}`; ax.fillRect(X, Y, cell.w, cell.h); const gold = s.t.row === 0 ? '#5B3A22' : '#EBD6A8'; ax.fillStyle = gold; ax.fillRect(X + 16, Y, 3, hpx); ax.fillRect(X + 23, Y, 1.5, hpx); ax.fillRect(X + cell.w - 19, Y, 3, hpx);
    let size = Math.min(58, hpx * 0.6); ax.font = `500 ${size}px Georgia, serif`; size *= Math.min(1, 420 / ax.measureText(s.t.name).width); ax.font = `500 ${size}px Georgia, serif`; ax.textBaseline = 'middle'; ax.fillText(s.t.name, X + 44, Y + hpx / 2 + 1);
    cells.set([X / 2048, 1 - (Y + hpx) / 2048, cell.w / 2048, hpx / 2048], i * 4);
  });
  labelGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 4)); const names = new THREE.CanvasTexture(atlas); names.colorSpace = THREE.SRGBColorSpace; names.anisotropy = 16; labelMat.map = names;
  const labels = new THREE.InstancedMesh(labelGeo, labelMat, tools.length), o = new THREE.Object3D(); labels.receiveShadow = true;
  const stand = () => { for (const s of spines) { o.position.set(s.x, (s.t.row > 2 ? LOW : HIGH) + s.h / 2, WALL + 0.08 + s.out); o.scale.set(s.w, s.h, 0.135); o.updateMatrix(); books.setMatrixAt(s.i, o.matrix); o.position.z += 0.0678; o.scale.set(s.w * 0.95, s.h * 0.985, 1); o.updateMatrix(); labels.setMatrixAt(s.i, o.matrix); } books.instanceMatrix.needsUpdate = labels.instanceMatrix.needsUpdate = true; books.computeBoundingSphere(); labels.computeBoundingSphere(); };
  stand(); scene.add(books, labels);

  // every material: the room's light arrives as shadowed samples, so the environment map only makes reflections
  const NO_FILL = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''), done = new Set<THREE.Material>();
  scene.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; if (m.name !== '' || m.parent !== bars) m.castShadow ||= m !== back && m !== floor && m !== labels; m.receiveShadow = true;
    for (const v of [m.material].flat() as THREE.Material[]) { if (done.has(v) || !(v instanceof THREE.MeshStandardMaterial)) continue; done.add(v); v.shadowSide = THREE.DoubleSide;
      v.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', NO_FILL);
        if (v === labelMat) s.vertexShader = `attribute vec4 aCell;\n${s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = aCell.xy + vec2(1. - uv.y, uv.x) * aCell.zw;')}`; // lettering runs down the spine
        if (v === wall) { s.uniforms.uGlow = glow; s.vertexShader = `varying vec2 vWall;\n${s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vWall = position.xy + vec2(0., 1.05);')}`; // a strip of warm light stuck to the back of the monitor
          s.fragmentShader = `uniform float uGlow; varying vec2 vWall;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec2 q = max(abs(vWall - vec2(0., .485)) - vec2(.33, .1), 0.); float d = length(q); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .5, .19) * uGlow * (.95 / (1. + d * d * 46.)); }')}`; } };
      v.customProgramCacheKey = () => (v === wall ? 'wall' : v === labelMat ? 'label' : 'desk'); } });

  // the one light that moves, and the monitor, which is a light too
  const light = new THREE.SpotLight('#FFFFFF', 1, 0, 0.6, 0.5, 0); light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.camera.near = 0.02; light.shadow.camera.far = 9; scene.add(light, light.target);
  RectAreaLightUniformsLib.init(); const shine = new THREE.RectAreaLight('#FF9C62', 1.2, 0.79, 0.33); shine.position.set(0, 0.489, -0.235); shine.lookAt(0, 0.489, 1); scene.add(shine);
  scene.updateMatrixWorld(true); const LIT = new THREE.Vector3(0.4, 0, 0.17), bulb = new THREE.Vector3(), aimAt = new THREE.Vector3(), headBox = new THREE.Box3(); { let head: THREE.Object3D | null = null; armLamp.scene.traverse((m) => { if (m instanceof THREE.Mesh && (m.material as THREE.Material).name.includes('light')) head = m; }); if (head) headBox.setFromObject(head).getCenter(bulb).add(new THREE.Vector3(-0.2, -0.77, -0.6).transformDirection(armLamp.scene.matrixWorld).multiplyScalar(0.04)); /* just outside the shade */ if (head) { const m = (head as THREE.Mesh).material as THREE.MeshStandardMaterial; m.emissive.set('#FFC27A'); m.emissiveIntensity = 9; (head as THREE.Mesh).castShadow = false; } } aimAt.copy(LIT);
  const SUN = new THREE.Vector3(-3.4, 2.35, 2.45), side = new THREE.Vector3(), over = new THREE.Vector3(), way = new THREE.Vector3(), warm = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
  const set = (kind: (typeof ROUND)[number], i: number, night: number) => {
    const N = ROUND.length, spread = (from: THREE.Vector3, to: THREE.Vector3, r: number, k: number) => { const [u, v] = disc(k); way.subVectors(to, from).normalize(); side.crossVectors(way, Y).normalize(); over.crossVectors(side, way); light.position.copy(from).addScaledVector(side, u * r).addScaledVector(over, v * r); light.target.position.copy(to).addScaledVector(side, u * r * 0.2); }; // from and to never coincide, and neither is straight above the other
    if (kind === 'lamp') { spread(bulb, aimAt, 0.028, i); light.angle = 1.02; light.penumbra = 0.6; light.decay = 2; light.color.set('#FFB067'); light.intensity = N * (0.35 + 0.75 * night); light.shadow.bias = -0.0006; }
    else if (kind === 'sun') { spread(SUN, aimAt.set(0.1, 0.42, -0.2), 0.05, i); aimAt.copy(LIT); light.angle = 0.3; light.penumbra = 0.2; light.decay = 0; light.color.copy(warm.set('#FFD3A6').lerp(new THREE.Color('#FF7A45'), Math.min(1, night * 1.6))); light.intensity = N * 6.4 * Math.max(0, 1 - night * 1.9); light.shadow.bias = -0.0004; }
    else { // a direction towards the ceiling or the window, likelier the more squarely it faces the desk's front edge
      const a = halton(i + 1, 5) * Math.PI * 2, c = Math.sqrt(1 - halton(i + 1, 7) * 0.96), s = Math.sqrt(1 - c * c); way.set(Math.cos(a) * s, c, Math.sin(a) * s).addScaledVector(Y, 0.02); if (way.z < -0.1) way.z *= -0.6; way.z += 0.35; way.normalize();
      light.target.position.set(0, 0.45, 0); light.position.copy(light.target.position).addScaledVector(way, 4.2); light.angle = 0.42; light.penumbra = 0; light.decay = 0; const left = Math.max(0, -way.x); light.color.set('#FFF0E0').lerp(warm.set(night > 0.5 ? '#6E86C8' : '#CFE0FF'), left * 0.8); light.intensity = (N / ROOM) * (1.7 - 1.25 * night) * (1 + left * 0.5); light.shadow.bias = -0.0012; }
    light.shadow.normalBias = 0.0012; light.target.updateMatrixWorld(); light.updateMatrixWorld(); gl.shadowMap.needsUpdate = true;
  };

  // one render, the running average, its glare, and the print
  // the average needs 32 bits: late samples each add 1/300 or less, which 16 bits round away and leave streaks
  const deep = gl.extensions.has('EXT_color_buffer_float') && gl.extensions.has('EXT_float_blend'), flat = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const, most = deep ? MAX : 120;
  const one = new THREE.WebGLRenderTarget(4, 4, { ...flat, type: THREE.HalfFloatType }), sum = new THREE.WebGLRenderTarget(4, 4, { ...flat, type: deep ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false }), haze = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string, transparent = false) => new THREE.ShaderMaterial({ uniforms, vertexShader: SCREEN, fragmentShader, transparent, depthTest: false, depthWrite: false });
  const blend = pass({ t: { value: one.texture }, k: { value: 1 } }, 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(9.)), k); }', true), copy = pass({ t: { value: sum.texture } }, 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.); }');
  const U = { t: { value: sum.texture }, h: { value: haze.texture }, uIn: { value: 0 }, uOut: { value: 0 }, uBack: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uCell: { value: 8 }, uInkA: { value: new THREE.Color(on.ink[0]) }, uInkB: { value: new THREE.Color(on.ink[1]) } };
  for (const c of [U.uInkA.value, U.uInkB.value]) c.convertLinearToSRGB(); // the dots are mixed after the print, in display colours
  const develop = /* glsl */ `uniform sampler2D t, h; ${TONE}
    vec3 photo(vec2 p){ vec3 c = texture2D(t, p).rgb; vec3 g = textureLod(h, p, 3.).rgb * .5 + textureLod(h, p, 5.).rgb * .32 + textureLod(h, p, 6.5).rgb * .18; c = mix(c, g, .075); vec2 q = p - .5; return tone(c * (1. - .5 * dot(q, q))); }`;
  const print = pass(U, `${develop} uniform float uIn, uOut, uBack; varying vec2 vUv;
    float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - .5; }
    void main(){ float on = smoothstep(.8, 1., uIn) * (1. - smoothstep(0., .16, uOut)); vec3 c = photo(vUv) + grain(gl_FragCoord.xy) * .014; float a = max(on, uBack); gl_FragColor = vec4(mix(vec3(.082, .054, .04), c, on) * a, a); }`); print.blending = THREE.NoBlending;
  // the dots
  const DOTS = still ? 0 : innerWidth > 1000 ? 48000 : 26000, seeds = new Float32Array(DOTS * 3), spots = new Float32Array(DOTS * 3); for (let i = 0; i < DOTS; i++) { seeds.set([halton(i + 1, 5), halton(i + 1, 7), halton(i + 1, 11)], i * 3); spots.set([halton(i + 1, 2), halton(i + 1, 3), 0], i * 3); }
  const dotGeo = new THREE.BufferGeometry(); dotGeo.setAttribute('position', new THREE.BufferAttribute(spots, 3)); dotGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const dots = new THREE.Points(dotGeo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `attribute vec3 aSeed; uniform float uIn, uOut, uCell; uniform vec2 uRes; uniform vec3 uInkA, uInkB; ${develop} varying vec4 vC;
      vec2 turn(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      void main(){ vec2 home = position.xy; float asp = uRes.x / uRes.y;
        float e = smoothstep(0., 1., clamp((uIn - .1 - .28 * aSeed.x - .12 * abs(home.x - .5)) / .5, 0., 1.)), f = smoothstep(0., 1., clamp((uOut - .04 - .4 * aSeed.y) / .56, 0., 1.));
        float x = aSeed.z * 1.3 - .15, row = floor(aSeed.y * 9.) / 9.; // they arrive as rows of waves, as in the section above, and leave as a rising ring
        vec2 from = vec2(x, -.12 + row * .5 + .07 * sin(x * 9. + row * 8. + uIn * 5.) + .03 * sin(x * 23. - row * 5.) + uIn * .16);
        float a = aSeed.x * 6.2831853, r = .34 + .09 * sin(a * 3. + aSeed.z * 2.) + .07 * (aSeed.z - .5); vec2 to = vec2(.5 + cos(a + uOut * .8) * r / asp, .54 + sin(a + uOut * .8) * r + uOut * .3);
        vec2 p = mix(from, home, e); vec2 bow = (home - from) * vec2(asp, 1.); p += turn(bow, 1.5708) / vec2(asp, 1.) * .42 * sin(e * 3.1415927) * (aSeed.y - .35);
        p = mix(p, to, f); p += turn((to - home) * vec2(asp, 1.), -1.5708) / vec2(asp, 1.) * .3 * sin(f * 3.1415927) * (aSeed.x - .4);
        vec3 c = photo(home); vC.rgb = mix(uInkA, c, smoothstep(.16, .62, e)); vC.rgb = mix(vC.rgb, uInkB, smoothstep(.35, .85, f));
        float show = smoothstep(.02, .16, uIn - aSeed.x * .16) * (1. - smoothstep(.62, .98, uOut + aSeed.z * .1)); vC.a = show * (1. - smoothstep(.93, 1., uIn) * (1. - smoothstep(0., .03, uOut)));
        float small = 2.1 + 1.5 * aSeed.z; gl_PointSize = mix(small, uCell * 1.75, e * e * e * (1. - smoothstep(0., .55, f))) * (uRes.y > uRes.x ? 1.1 : 1.); gl_Position = vec4(p * 2. - 1., 0., 1.); }`,
    fragmentShader: 'varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = (1. - smoothstep(.78, 1., r)) * vC.a; if (a < .01) discard; gl_FragColor = vec4(vC.rgb * a, a); }' })); dots.frustumCulled = false; const ds = new THREE.Scene(); ds.add(dots);

  // the camera's path: hold at each stop, travel between them
  const shot = { ex: 0, ey: 0, ez: 0, ax: 0, ay: 0, az: 0, wide: 0, out: 1, night: 0 }, at = (s: (typeof STOPS)[number]) => ({ ex: s.eye[0], ey: s.eye[1], ez: s.eye[2], ax: s.at[0], ay: s.at[1], az: s.at[2], wide: s.wide, out: s.out, night: s.night }); Object.assign(shot, at(STOPS[0]));
  const path = gsap.timeline({ paused: true }); STOPS.slice(1).forEach((s, i) => { path.to(shot, { ...at(s), duration: 0.6, ease: 'power2.inOut' }, i + 0.2); }); path.set({}, {}, STOPS.length - 1);
  const cam = new THREE.PerspectiveCamera(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3();
  let W = 1, H = 1, tall = false, above = false, goal = 0, s = 0, mx = 0, my = 0, lx = 0, ly = 0, K = 0, rounds = 1, last = 0, raf = 0, seen = false, gone = false, fine = 1, slowly = 0, drawn = false, prior = -1;
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio, 1.5, Math.sqrt(2.4e6 / (w * h))) * fine; W = Math.round(w * d); H = Math.round(h * d); tall = h > w; above = innerWidth <= 1000; gl.setPixelRatio(1); gl.setSize(W, H, false); one.setSize(W, H); sum.setSize(W, H); haze.setSize(W >> 1, H >> 1); U.uRes.value.set(W, H); U.uCell.value = DOTS ? Math.sqrt((W * H) / DOTS) : 1; K = 0; wake(); };
  const render = (now: number) => {
    raf = 0; if (gone || !seen || document.hidden) return;
    const gap = now - last, dt = Math.max(0.001, Math.min(0.05, gap / 1000)); last = now;
    const k = still ? 1 : 1 - Math.exp(-dt * 6); let move = Math.abs(goal - s) + (Math.abs(mx - lx) + Math.abs(my - ly)) * 0.25; s += (goal - s) * k; lx += (mx - lx) * k; ly += (my - ly) * k; if (move < 0.0012) { s = goal; lx = mx; ly = my; } path.time(s);
    let pulled = false; for (const p of spines) if (Math.abs(p.to - p.out) > 0.0004) { p.out += (p.to - p.out) * k; pulled = true; } if (pulled) { stand(); move += 1; }
    const moving = move >= 0.0012;
    if (moving || prior !== s) { K = 0; if (gap < 400 && !document.hidden) { slowly += gap > 34 ? 1 : gap < 22 ? -1 : 0; if (slowly > 14) { slowly = 0; if (rounds > 1) rounds--; else if (fine > 0.5) { fine *= 0.8; size(); } } else if (slowly < -24) { slowly = 0; rounds = Math.min(3, rounds + 1); } } }
    prior = s;
    aim.set(shot.ax, shot.ay, shot.az); eye.set(shot.ex, shot.ey, shot.ez); if (tall) eye.sub(aim).multiplyScalar(shot.out).add(aim); const focus = eye.distanceTo(aim); aim.sub(eye).normalize(); right.crossVectors(aim, Y).normalize(); up.crossVectors(right, aim); // no stop looks straight up or down
    eye.addScaledVector(right, lx * 0.05 * focus).addScaledVector(up, ly * 0.028 * focus); ahead.set(shot.ax, shot.ay, shot.az); cam.position.copy(eye); cam.lookAt(ahead); cam.updateMatrixWorld(); right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
    const near = 0.04, far = 12, T = near * shot.wide * (tall ? 1.28 : 1), L = (T * W) / H, sx = above ? 0 : 0.3 * L, sy = above ? 0.44 * T : 0, R = 0.0016 + 0.0012 * Math.min(1, focus); // the subject sits right of the text, or above it
    scene.environmentIntensity = 0.8 - 0.62 * shot.night; glow.value = 0.12 + 1.1 * shot.night; shine.intensity = 0.7 + 1.5 * shot.night;
    // settling costs less per frame than moving, so the page around it stays smooth
    for (let q = 0; q < (moving ? rounds : Math.max(1, rounds - 1)) && K < most; q++) for (const kind of ROUND) {
      const [x, y] = disc(K, 2, 3), jx = (halton(K + 1, 5) - 0.5) * (2 * L / W), jy = (halton(K + 1, 7) - 0.5) * (2 * T / H), g = near / focus, dx = x * R * g + sx + jx, dy = y * R * g + sy + jy;
      set(kind, kind === 'room' ? K : Math.floor(K / ROUND.length), shot.night); cam.position.copy(eye).addScaledVector(right, x * R).addScaledVector(up, y * R); cam.updateMatrixWorld(); cam.projectionMatrix.makePerspective(-L - dx, L - dx, T - dy, -T - dy, near, far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      gl.setRenderTarget(one); gl.clear(); gl.render(scene, cam); blend.uniforms.k.value = 1 / (K + 1); quad.material = blend; gl.setRenderTarget(sum); gl.render(qs, qc); K++;
    }
    quad.material = copy; gl.setRenderTarget(haze); gl.render(qs, qc);
    gl.setRenderTarget(null); gl.clear(); quad.material = print; gl.render(qs, qc); if (DOTS && (U.uIn.value < 1 || U.uOut.value > 0)) gl.render(ds, qc);
    if (!drawn) { drawn = true; canvas.dataset.on = ''; } if (canvas.dataset.k !== undefined) canvas.dataset.k = String(K);
    if (moving || pulled || K < most) wake();
  };
  const wake = () => { if (!raf && seen && !gone) raf = requestAnimationFrame(render); };

  // pressing a spine picks its tool
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  const click = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); spot.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); cam.position.copy(eye); cam.updateMatrixWorld(); ray.setFromCamera(spot, cam); const h = ray.intersectObjects([books, labels])[0]; if (h?.instanceId !== undefined) on.pick(tools[h.instanceId].name); };
  const look = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || still) return; mx = (e.clientX / innerWidth) * 2 - 1; my = 1 - (e.clientY / innerHeight) * 2; wake(); };
  canvas.addEventListener('click', click); addEventListener('pointermove', look, { passive: true });
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { last = performance.now(); wake(); } }), awake = () => { if (!document.hidden) wake(); }; ro.observe(canvas); io.observe(canvas); document.addEventListener('visibilitychange', awake);
  return {
    go(v) { v = Math.max(0, Math.min(STOPS.length - 1, still ? Math.round(v) : v)); if (Math.abs(v - goal) < 1e-4) return; goal = v; wake(); },
    dots(a, b) { if (a === U.uIn.value && b === U.uOut.value) return; U.uIn.value = a; U.uOut.value = b; const ease = (x: number, y: number, v: number) => { const u = Math.min(1, Math.max(0, (v - x) / (y - x))); return u * u * (3 - 2 * u); }; U.uBack.value = ease(0.22, 0.72, a) * (1 - ease(0.25, 0.8, b)); wake(); },
    pick(name) { for (const p of spines) p.to = p.t.name === name ? 0.04 : 0; wake(); },
    dispose() {
      gone = true; cancelAnimationFrame(raf); path.kill(); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', awake); canvas.removeEventListener('click', click); removeEventListener('pointermove', look);
      scene.traverse((m) => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); for (const v of [m.material].flat() as THREE.Material[]) { for (const t of Object.values(v)) if (t instanceof THREE.Texture) t.dispose(); v.dispose(); } } });
      dotGeo.dispose(); (dots.material as THREE.Material).dispose(); quad.geometry.dispose(); for (const m of [blend, copy, print]) m.dispose(); for (const r of [one, sum, haze]) r.dispose(); light.shadow.dispose(); env.dispose(); gl.dispose();
    },
  };
}
