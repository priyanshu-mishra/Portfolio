/** The sheet on the page: three.js drawing, the hand, and the loop that drives the solver. No React. */
import * as THREE from 'three';
import { checks, type Model } from './pattern';
import { Solver } from './solver';
import type { Paper } from './sound';

const VERT = `
attribute vec2 aRest; attribute vec3 aBary, aKind, aWear;
varying vec2 vRest; varying vec3 vBary, vKind, vWear, vWorld;
void main(){
  vRest = aRest; vBary = aBary; vKind = aKind; vWear = aWear;
  vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
uniform vec3 uLight; uniform float uPrint, uDpr;
varying vec2 vRest; varying vec3 vBary, vKind, vWear, vWorld;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main(){
  vec3 front = vec3(0.122, 0.247, 0.769), back = vec3(1.0, 0.953, 0.918);
  vec3 wine = vec3(0.227, 0.059, 0.118), cream = vec3(0.984, 0.945, 0.918);
  vec3 c = cross(dFdx(vWorld), dFdy(vWorld));
  vec3 n = c / max(length(c), 1e-9);
  vec3 side = gl_FrontFacing ? front : back, other = gl_FrontFacing ? back : front;
  float d = dot(n, uLight);
  vec3 col = side * (gl_FrontFacing ? 0.46 + 0.86 * max(d, 0.0) : 0.66 + 0.4 * max(d, 0.0));
  // a little sheen where the paper turns towards the sun
  col += 0.16 * pow(max(d, 0.0), 6.0);
  // thin paper: lit from behind, the other side shows through
  col = mix(col, other * 0.9 + side * 0.25, 0.32 * max(-d, 0.0));
  // fibre
  float fib = grain(vRest * vec2(260.0, 46.0)) + grain(vRest.yx * vec2(230.0, 40.0) + 7.0) - 1.0;
  col *= 1.0 + 0.085 * fib;
  col = mix(col, cream * (1.0 + 0.04 * fib), uPrint);
  vec3 px = vBary / max(fwidth(vBary), vec3(1e-5));
  vec2 rx = dFdx(vRest), ry = dFdy(vRest);
  for (int k = 0; k < 3; k++) {
    float kind = vKind[k], dist = px[k] / uDpr, wear = vWear[k];
    if (kind < 0.5) continue;
    if (kind > 2.5) { col = mix(col, wine, (1.0 - smoothstep(0.3, 1.2, dist)) * mix(0.28, 0.8, uPrint)); continue; }
    float line = 1.0 - smoothstep(0.45, 1.25 + wear * 0.7, dist);
    vec3 worked = mix(side * 0.55, vec3(1.0), wear * (gl_FrontFacing ? 0.85 : 0.0));
    if (!gl_FrontFacing) worked = mix(back * 0.8, vec3(1.0), wear);
    col = mix(col, worked, line * (1.0 - uPrint));
    // dashes are measured along the crease, found from how this corner's weight changes across the sheet
    float bx = dFdx(vBary[k]), by = dFdy(vBary[k]);
    vec2 g = vec2(bx * ry.y - by * rx.y, by * rx.x - bx * ry.x);
    vec2 t = vec2(-g.y, g.x) / max(length(g), 1e-9);
    // the two faces beside a crease must agree which way it runs, or their halves of each dash disagree
    if (t.x * 0.921 + t.y * 0.39 < 0.0) t = -t;
    float dash = step(0.4, fract(dot(vRest, t) * 17.0));
    float ink = 1.0 - smoothstep(0.8, 1.8, dist - wear * 0.6);
    col = mix(col, kind < 1.5 ? front : wine, ink * uPrint * (kind < 1.5 ? 1.0 : dash));
  }
  gl_FragColor = vec4(col, 1.0);
}`;
const FLOOR_FRAG = `
uniform sampler2D uMap; uniform float uAlpha; uniform vec2 uSize; varying vec2 vUv;
void main(){
  float s = 0.0;
  for (int i = 0; i < 24; i++) {
    float r = sqrt((float(i) + 0.5) / 24.0), a = float(i) * 2.39996;
    s += texture2D(uMap, vUv + r * vec2(cos(a), sin(a)) * 0.035).r;
  }
  // the shadow dies away before the edge of the canvas, so it never ends in a straight line
  vec2 e = abs(gl_FragCoord.xy / uSize * 2.0 - 1.0);
  float fade = 1.0 - smoothstep(0.74, 1.0, max(e.x, e.y));
  gl_FragColor = vec4(0.227, 0.059, 0.118, s / 24.0 * uAlpha * fade);
}`;

export interface Hooks {
  onFold(f: number): void;
  onFlip(edge: number): void;
  onTouch(): void;
}

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  private yawGroup = new THREE.Group();
  private mesh: THREE.Mesh;
  private shadowScene = new THREE.Scene();
  private shadowCam = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 20);
  private shadowMesh: THREE.Mesh;
  private shadowRT = new THREE.WebGLRenderTarget(256, 256);
  private floor: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private over: CanvasRenderingContext2D;
  private ro: ResizeObserver;
  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();

  private model!: Model;
  private solver!: Solver;
  /** how worked each edge is, 0 to 1: the sheet's memory */
  wear = new Float32Array(0);
  private prevTheta = new Float64Array(0);
  private cornerEdge = new Int32Array(0);
  private marks: { node: number; bad: boolean }[] = [];
  private highlighted = -1;

  private goal = 0;
  private drive = 0;
  private driveVel = 0;
  private attract = false;
  private attractT = 0;
  private reduced = false;
  private print = 0;
  private printGoal = 0;
  private yaw = -0.35;
  private yawVel = 0;
  private busy = 2;
  private raf = 0;
  private last = 0;
  private w = 1;
  private near = 0;
  private h = 1;
  private frame = 0;

  private hand: { id: number; x: number; y: number; moved: boolean; node: number; plane: THREE.Plane; fold: number; r: number; turn: boolean; hit: boolean; from: THREE.Vector3 } | null = null;

  constructor(private canvas: HTMLCanvasElement, private overlay: HTMLCanvasElement, private paper: Paper, private hooks: Hooks) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0, 0);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
      uniforms: { uLight: { value: new THREE.Vector3() }, uPrint: { value: 0 }, uDpr: { value: this.renderer.getPixelRatio() } },
    });
    const geo = new THREE.BufferGeometry();
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
    this.yawGroup.add(this.mesh);
    this.scene.add(this.yawGroup);
    this.shadowMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    this.shadowMesh.matrixAutoUpdate = false;
    this.shadowMesh.frustumCulled = false;
    this.shadowScene.add(this.shadowMesh);
    this.shadowCam.position.set(0, 8, 0);
    this.shadowCam.up.set(0, 0, -1);
    this.shadowCam.lookAt(0, 0, 0);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: FLOOR_FRAG, transparent: true, depthWrite: false,
      uniforms: { uMap: { value: this.shadowRT.texture }, uAlpha: { value: 0.3 }, uSize: { value: new THREE.Vector2(1, 1) } },
    }));
    this.floor.rotation.x = -Math.PI / 2;
    this.scene.add(this.floor);
    this.over = overlay.getContext('2d')!;
    this.setLight(0.3);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    document.addEventListener('visibilitychange', this.wake);
    this.raf = requestAnimationFrame(this.tick);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.up);
    document.removeEventListener('visibilitychange', this.wake);
    this.mesh.geometry.dispose();
    this.mat.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
    this.floor.geometry.dispose();
    (this.floor.material as THREE.Material).dispose();
    this.shadowRT.dispose();
    this.renderer.dispose();
  }

  private wake = () => { this.last = 0; this.busy = 1; };

  /** `keep` carries the shape over, for flips and drawing, which change creases but not the mesh */
  load(model: Model, keep: boolean, show: 'all' | 'broken' | 'none') {
    const old = keep && this.solver?.n === model.nodes.length ? this.solver : null;
    this.model = model;
    const s = (this.solver = new Solver(model));
    if (old) {
      s.pos.set(old.pos); s.vel.set(old.vel); s.theta.set(old.theta); s.fold = old.fold;
    } else {
      this.wear = new Float32Array(model.edges.length);
      this.drive = 0; this.driveVel = 0;
    }
    this.prevTheta = Float64Array.from(s.theta);
    const n = model.tris.length, rest = new Float32Array(n * 6), bary = new Float32Array(n * 9), kind = new Float32Array(n * 9);
    this.cornerEdge = new Int32Array(n * 3);
    const lookup = new Map(model.edges.map((e, i) => [e.a < e.b ? `${e.a} ${e.b}` : `${e.b} ${e.a}`, i]));
    model.tris.forEach((t, f) => {
      for (let k = 0; k < 3; k++) {
        rest.set(model.nodes[t[k]], f * 6 + k * 2);
        bary[f * 9 + k * 3 + k] = 1;
        // the edge facing corner k
        const a = t[(k + 1) % 3], b = t[(k + 2) % 3], i = lookup.get(a < b ? `${a} ${b}` : `${b} ${a}`)!;
        this.cornerEdge[f * 3 + k] = i;
        const code = { F: 0, M: 1, V: 2, B: 3 }[model.edges[i].kind];
        for (let j = 0; j < 3; j++) kind[f * 9 + j * 3 + k] = code;
      }
    });
    const geo = this.mesh.geometry;
    geo.dispose();
    const attr = (name: string, data: Float32Array, size: number) => geo.setAttribute(name, new THREE.BufferAttribute(data, size));
    attr('position', new Float32Array(n * 9), 3);
    attr('aRest', rest, 2);
    attr('aBary', bary, 3);
    attr('aKind', kind, 3);
    attr('aWear', new Float32Array(n * 9), 3);
    const broken = checks(model).map((c) => ({ node: c.node, bad: !(c.maekawa && c.kawasaki) }));
    this.marks = show === 'all' ? broken : show === 'none' ? [] : broken.filter((m) => m.bad);
    this.highlighted = -1;
    this.busy = 3;
    if (this.reduced) this.jump();
    this.upload();
  }

  setGoal(f: number) {
    this.attract = false;
    this.goal = f;
    this.busy = 3;
    if (this.reduced) this.jump();
  }
  setAttract(on: boolean) { this.attract = on && !this.reduced; this.busy = 3; }
  setReduced(on: boolean) { this.reduced = on; if (on) { this.attract = false; this.jump(); } this.busy = 1; }
  setPrint(on: boolean) { this.printGoal = on ? 1 : 0; this.busy = 3; if (this.reduced) this.print = this.printGoal; }
  setLight(x: number) {
    // x runs -1 to 1: the sun swings from one side of the table to the other, low at the ends
    this.mat.uniforms.uLight.value.set(x * 1.3, 0.3 + 0.5 * (1 - Math.abs(x)), 0.4).normalize();
    this.busy = Math.max(this.busy, 0.2);
  }
  turn(by: number) { this.yawVel += by; this.busy = 2; }
  highlight(edge: number) { this.highlighted = edge; this.busy = 0.5; }
  forget() { this.wear.fill(0); this.busy = 0.5; }

  private jump() {
    if (!this.solver) return;
    this.drive = this.goal;
    for (let i = 0; i < 12; i++) this.solver.step(this.goal, 500);
    this.solver.settle(1);
    this.solver.vel.fill(0);
    this.prevTheta.set(this.solver.theta);
  }

  private resize() {
    this.w = this.canvas.clientWidth || 1;
    this.h = this.canvas.clientHeight || 1;
    this.renderer.setSize(this.w, this.h, false);
    const dpr = this.renderer.getPixelRatio();
    ((this.floor.material as THREE.ShaderMaterial).uniforms.uSize.value as THREE.Vector2).set(this.w * dpr, this.h * dpr).floor();
    this.overlay.width = this.w * dpr;
    this.overlay.height = this.h * dpr;
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
    this.busy = Math.max(this.busy, 0.3);
  }

  /** Puts the camera where the whole sheet, however it is folded or pulled, lies inside the canvas. */
  private aim() {
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const e = 0.9 + (Math.PI / 2 - 0.9 - 0.001) * this.print, se = Math.sin(e), ce = Math.cos(e);
    const yaw = this.yaw * (1 - this.print), sy = Math.sin(yaw), cy = Math.cos(yaw);
    const lift = -0.06 * (1 - this.print), wide = 0.9 * tan * this.camera.aspect, high = 0.88 * tan;
    const p = this.solver.pos;
    let need = 0;
    for (let i = 0; i < p.length; i += 3) {
      // the sheet's x, y, z stand in the world as x, z, -y, then turn with the table
      const x = p[i] * cy - p[i + 1] * sy, y = p[i + 2] - lift, z = -p[i + 1] * cy - p[i] * sy;
      const near = y * se + z * ce;
      need = Math.max(need, near + Math.abs(x) / wide, near + Math.abs(y * ce - z * se) / high);
    }
    // never closer than this: a sheet drawing itself in should be seen to shrink
    const flat = Math.max(1.24 / wide, 1.1 / high);
    const want = Math.max(need, flat * (0.72 + 0.28 * this.print)) * (1 + 0.08 * this.print);
    if (!this.near || this.reduced) this.near = want;
    else if (!this.hand) this.near += (want - this.near) * 0.06;
    // eases inwards, but goes out at once when the paper asks for room
    const dist = Math.max(this.near, need);
    this.camera.position.set(0, se * dist, ce * dist);
    this.camera.lookAt(0, lift, 0);
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden || !this.solver) return;
    const dt = Math.min(0.05, (now - (this.last || now - 16)) / 1000);
    this.last = now;
    const s = this.solver;
    if (this.attract && !this.hand) {
      this.attractT += dt;
      this.goal = 0.48 + 0.36 * Math.sin(this.attractT * 0.62 + 0.5);
      this.yawVel += (Math.sin(this.attractT * 0.21) * 0.05 - this.yawVel) * 0.02;
      this.busy = 1;
      if ((this.frame & 7) === 0) this.hooks.onFold(this.goal);
    }
    if (this.print !== this.printGoal) {
      this.print += (this.printGoal - this.print) * (1 - Math.exp(-dt * 5));
      if (Math.abs(this.print - this.printGoal) < 0.002) this.print = this.printGoal;
      this.busy = Math.max(this.busy, 0.5);
    }
    if (this.busy <= 0) return;
    if (!this.hand) this.busy -= dt;
    this.frame++;

    if (!this.reduced) {
      // the fold is itself a loose spring, so it overshoots and breathes before it rests
      const stiff = this.hand && !this.hand.turn ? 260 : 70;
      this.driveVel += (stiff * (this.goal - this.drive) - 2 * 0.32 * Math.sqrt(stiff) * this.driveVel) * dt;
      this.drive = Math.max(-0.12, Math.min(1.03, this.drive + this.driveVel * dt));
      const steps = Math.min(170, Math.round(1.1 / s.dt));
      s.step(this.drive, steps);
      s.settle(this.hand && !this.hand.turn ? 0.05 : 0.07);
      if (Math.abs(this.goal - this.drive) + Math.abs(this.driveVel) > 0.004) this.busy = Math.max(this.busy, 2);
      this.yaw += this.yawVel * dt * 4;
      this.yawVel *= Math.exp(-dt * 3);
    } else { this.yaw += this.yawVel; this.yawVel = 0; }

    let speed = 0, count = 0;
    for (let h = 0; h < s.theta.length; h++) {
      const e = s.hingeEdge[h], k = this.model.edges[e].kind;
      if (k === 'F') continue;
      const d = Math.abs(s.theta[h] - this.prevTheta[h]);
      speed += d; count++;
      if (!this.reduced && d > 0.002) this.wear[e] = Math.min(1, this.wear[e] + d * 0.055);
      this.prevTheta[h] = s.theta[h];
    }
    if (count && !this.reduced && !this.attract) this.paper.rustle(speed / count / Math.max(dt, 0.008), dt);
    this.upload();
  };

  private upload() {
    const { model, solver: s } = this, geo = this.mesh.geometry;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute, wear = geo.getAttribute('aWear') as THREE.BufferAttribute;
    const p = pos.array as Float32Array, wa = wear.array as Float32Array;
    let low = 0;
    for (let f = 0; f < model.tris.length; f++) {
      for (let k = 0; k < 3; k++) {
        const i = model.tris[f][k] * 3, o = f * 9 + k * 3;
        p[o] = s.pos[i]; p[o + 1] = s.pos[i + 1]; p[o + 2] = s.pos[i + 2];
        if (s.pos[i + 2] < low) low = s.pos[i + 2];
        for (let j = 0; j < 3; j++) wa[o + j] = this.wear[this.cornerEdge[f * 3 + j]];
      }
    }
    pos.needsUpdate = true;
    wear.needsUpdate = true;
    this.yawGroup.rotation.y = this.yaw * (1 - this.print);
    this.floor.position.y += (low - 0.16 - this.floor.position.y) * (this.reduced ? 1 : 0.2);
    (this.floor.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.34 - 0.14 * this.print;
    this.mat.uniforms.uPrint.value = this.print;
    this.aim();
    this.scene.updateMatrixWorld();
    this.shadowMesh.matrix.copy(this.mesh.matrixWorld);
    this.shadowMesh.matrixWorldNeedsUpdate = true;
    this.floor.visible = false;
    this.renderer.setRenderTarget(this.shadowRT);
    this.renderer.setClearColor(0, 1);
    this.renderer.render(this.shadowScene, this.shadowCam);
    this.renderer.setRenderTarget(null);
    this.renderer.setClearColor(0, 0);
    this.floor.visible = true;
    this.renderer.render(this.scene, this.camera);
    this.drawMarks();
  }

  private screen(node: number): [number, number] {
    this.v.fromArray(this.solver.pos, node * 3).applyMatrix4(this.mesh.matrixWorld).project(this.camera);
    return [((this.v.x + 1) / 2) * this.w, ((1 - this.v.y) / 2) * this.h];
  }

  private drawMarks() {
    const c = this.over, dpr = this.renderer.getPixelRatio();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    for (const m of this.print ? [] : this.marks) {
      const [x, y] = this.screen(m.node);
      c.beginPath();
      c.arc(x, y, m.bad ? 8 : 3, 0, Math.PI * 2);
      if (m.bad) {
        // a small seal where the paper cannot lie flat
        c.strokeStyle = '#3A0F1E'; c.lineWidth = 4.5; c.stroke();
        c.strokeStyle = '#F7B5A8'; c.lineWidth = 2; c.stroke();
      } else { c.fillStyle = '#F7B5A8'; c.fill(); c.strokeStyle = '#3A0F1E'; c.lineWidth = 1; c.stroke(); }
    }
    const e = this.model.edges[this.highlighted];
    if (e) {
      const [x1, y1] = this.screen(e.a), [x2, y2] = this.screen(e.b);
      c.lineCap = 'round';
      for (const [color, width] of [['#3A0F1E', 8], ['#F7B5A8', 4]] as const) {
        c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }
    }
    if (this.hand && !this.hand.turn && this.hand.moved) {
      const [x, y] = this.screen(this.hand.node);
      c.strokeStyle = '#3A0F1E'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.stroke();
    }
  }

  private local(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  private aimRay(x: number, y: number) {
    this.ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.camera);
  }

  private down = (e: PointerEvent) => {
    if (this.hand || e.button > 0 || !this.solver) return;
    this.hooks.onTouch();
    if (this.attract) { this.attract = false; this.hooks.onFold(this.goal); }
    const [x, y] = this.local(e);
    this.aimRay(x, y);
    this.mesh.geometry.computeBoundingSphere();
    const hit = this.print < 0.5 ? this.ray.intersectObject(this.mesh)[0] : undefined;
    let node = -1;
    if (hit) {
      const local = this.mesh.worldToLocal(hit.point.clone()), t = this.model.tris[hit.faceIndex!];
      let best = Infinity;
      for (const n of t) { const d = local.distanceTo(this.v.fromArray(this.solver.pos, n * 3)); if (d < best) { best = d; node = n; } }
    }
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(new THREE.Vector3()), hit?.point ?? new THREE.Vector3());
    this.hand = { id: e.pointerId, x, y, moved: false, node, plane, fold: this.goal, r: Math.hypot(x - this.w / 2, y - this.h / 2), turn: !hit, hit: !!hit, from: node < 0 ? new THREE.Vector3() : new THREE.Vector3().fromArray(this.solver.pos, node * 3) };
    this.canvas.setPointerCapture(e.pointerId);
    this.busy = 2;
  };

  private move = (e: PointerEvent) => {
    const hand = this.hand;
    if (!hand || e.pointerId !== hand.id) return;
    const [x, y] = this.local(e);
    if (!hand.moved && Math.hypot(x - hand.x, y - hand.y) < (e.pointerType === 'touch' ? 10 : 5)) return;
    hand.moved = true;
    this.busy = 2;
    if (hand.turn) {
      this.yawVel = 0;
      this.yaw += (x - hand.x) * 0.008;
      this.yawVel = (x - hand.x) * 0.012;
      hand.x = x; hand.y = y;
      return;
    }
    this.aimRay(x, y);
    const at = this.ray.ray.intersectPlane(hand.plane, new THREE.Vector3());
    if (!at) return;
    this.mesh.worldToLocal(at);
    // the hand may lead the point only so far, or it would tow the whole sheet off into a corner
    at.sub(hand.from).clampLength(0, 0.55).add(hand.from);
    this.solver.pin = hand.node;
    this.solver.target.set([at.x, at.y, at.z]);
    // one mechanism: drawing a point out opens every crease, pushing it in closes them
    const out = Math.hypot(x - this.w / 2, y - this.h / 2) - hand.r;
    this.goal = Math.max(0, Math.min(1, hand.fold - out / (0.34 * Math.min(this.w, this.h))));
    if (this.reduced) this.jump();
    this.hooks.onFold(this.goal);
  };

  private up = (e: PointerEvent) => {
    const hand = this.hand;
    if (!hand || e.pointerId !== hand.id) return;
    this.hand = null;
    this.busy = 3;
    if (!this.solver) return;
    this.solver.pin = -1;
    if (!hand.turn && hand.moved && !this.reduced) {
      // let go: it springs
      this.driveVel += (Math.random() < 0.5 ? -1 : 1) * 0.9;
      this.paper.flap(0.8);
    }
    if (hand.hit && !hand.moved && e.type === 'pointerup') {
      const [x, y] = this.local(e);
      let best = -1, near = e.pointerType === 'touch' ? 20 : 11;
      for (const i of this.model.creases) {
        const edge = this.model.edges[i], [ax, ay] = this.screen(edge.a), [bx, by] = this.screen(edge.b);
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
        const d = Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
        if (d < near) { near = d; best = i; }
      }
      if (best >= 0) this.hooks.onFlip(best);
    }
  };
}
