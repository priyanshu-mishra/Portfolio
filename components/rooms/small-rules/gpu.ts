import type { Backend, Pointer } from './backend';
import { RGB, depth } from './backend';
import { DT, KINDS, type Physics, type Sim } from './sim';

const DOT = `struct Dot { p: vec2f, v: vec2f, k: u32, z: f32 }`;
const PARAMS = `${DOT}
struct Params { world: vec2f, ptr: vec2f, ptrV: vec2f, ptrR: f32, ptrMode: u32, n: u32, beta: f32, damp: f32, force: f32 }
@group(0) @binding(0) var<uniform> u: Params;
fn cellOf(p: vec2f) -> u32 { let g = vec2u(u.world); let c = min(vec2u(p), g - 1u); return c.x + c.y * g.x; }`;

const CLEAR = `@group(0) @binding(0) var<storage, read_write> counts: array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) { if (id.x < arrayLength(&counts)) { atomicStore(&counts[id.x], 0u); } }`;
const COUNT = `${PARAMS}
@group(0) @binding(1) var<storage, read> dots: array<Dot>;
@group(0) @binding(2) var<storage, read_write> counts: array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) { if (id.x < u.n) { atomicAdd(&counts[cellOf(dots[id.x].p)], 1u); } }`;
/* prefix sum: a few thousand cells, one invocation is plenty */
const SCAN = `@group(0) @binding(0) var<storage, read_write> counts: array<atomic<u32>>;
@group(0) @binding(1) var<storage, read_write> starts: array<u32>;
@compute @workgroup_size(1) fn main() {
  var sum = 0u; let cells = arrayLength(&counts);
  for (var c = 0u; c < cells; c++) { let n = atomicLoad(&counts[c]); starts[c] = sum; atomicStore(&counts[c], sum); sum += n; }
  starts[cells] = sum;
}`;
const SCATTER = `${PARAMS}
@group(0) @binding(1) var<storage, read> dots: array<Dot>;
@group(0) @binding(2) var<storage, read_write> cursor: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> sorted: array<Dot>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u.n) { return; }
  let d = dots[id.x]; sorted[atomicAdd(&cursor[cellOf(d.p)], 1u)] = d;
}`;
/* writes the dots back in cell order, so neighbours stay close in memory */
const FORCE = `${PARAMS}
@group(0) @binding(1) var<storage, read> sorted: array<Dot>;
@group(0) @binding(2) var<storage, read_write> dots: array<Dot>;
@group(0) @binding(3) var<storage, read> starts: array<u32>;
@group(0) @binding(4) var<storage, read> table: array<f32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u.n) { return; }
  var d = sorted[id.x];
  let g = vec2i(u.world);
  let c = min(vec2i(d.p), g - 1);
  let row = d.k * ${KINDS}u;
  var f = vec2f(0.0);
  for (var oy = -1; oy <= 1; oy++) {
    for (var ox = -1; ox <= 1; ox++) {
      let w = (c + vec2i(ox, oy) + g) % g;
      let cell = u32(w.x + w.y * g.x);
      let end = starts[cell + 1u];
      // a packed cell is sampled and weighted up, so a clump cannot stall the GPU
      let hop = 1u + (end - starts[cell]) / 320u;
      for (var j = starts[cell] + id.x % hop; j < end; j += hop) {
        if (j == id.x) { continue; }
        let o = sorted[j];
        var r = o.p - d.p;
        r -= u.world * round(r / u.world);
        let r2 = dot(r, r);
        if (r2 >= 1.0 || r2 <= 0.0) { continue; }
        let l = sqrt(r2);
        var s = 0.0;
        if (l < u.beta) { s = l / u.beta - 1.0; }
        else { s = table[row + o.k] * (1.0 - abs(2.0 * l - 1.0 - u.beta) / (1.0 - u.beta)); }
        f += r / l * s * f32(hop);
      }
    }
  }
  d.v = d.v * u.damp + f * u.force * ${DT};
  if (u.ptrMode != 0u) {
    var q = d.p - u.ptr;
    q -= u.world * round(q / u.world);
    let l = length(q);
    if (l < u.ptrR) {
      let k = 1.0 - l / u.ptrR; let n = q / max(l, 1e-4);
      if (u.ptrMode == 1u) { d.v += n * k * 4.0; }
      else { d.v += vec2f(-n.y, n.x) * k * 1.6 + u.ptrV * k * 1.5; }
    }
  }
  d.p = d.p + d.v * ${DT};
  d.p -= u.world * floor(d.p / u.world);
  dots[id.x] = d;
}`;
const ADD = `${PARAMS}
@group(0) @binding(1) var<storage, read> fresh: array<Dot>;
@group(0) @binding(2) var<storage, read_write> dots: array<Dot>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) { if (id.x < u.n) { dots[u.ptrMode + id.x] = fresh[id.x]; } }`;

const COLOURS = RGB.map((c) => `vec3f(${c.map((v) => v.toFixed(4)).join(',')})`).join(',');
const DRAW = `${DOT}
struct View { world: vec2f, res: vec2f, scale: f32, alpha: f32 }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> dots: array<Dot>;
struct Out { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec3f, @location(2) a: f32, @location(3) soft: f32 }
@vertex fn vs_main(@builtin(vertex_index) vi: u32, @builtin(instance_index) i: u32) -> Out {
  var corner = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1));
  var cols = array<vec3f, ${KINDS}>(${COLOURS});
  let d = dots[i];
  let radius = view.scale * (1.35 + 2.6 * d.z);
  let c = corner[vi];
  var o: Out;
  let at = d.p / view.world * view.res + c * radius;
  o.pos = vec4f(at.x / view.res.x * 2.0 - 1.0, 1.0 - at.y / view.res.y * 2.0, 0.0, 1.0);
  o.uv = c; o.col = cols[d.k]; o.soft = 0.25 + 0.75 * d.z;
  o.a = view.alpha / (1.0 + 4.0 * d.z);
  return o;
}
@fragment fn fs_main(in: Out) -> @location(0) vec4f {
  let a = (1.0 - smoothstep(1.0 - in.soft, 1.0, length(in.uv))) * in.a;
  return vec4f(in.col * a, a);
}`;
const FADE = `@group(0) @binding(0) var prev: texture_2d<f32>;
@group(0) @binding(1) var<uniform> keep: f32;
@fragment fn main(@builtin(position) p: vec4f) -> @location(0) vec4f { return max(textureLoad(prev, vec2i(p.xy), 0) * keep - 0.002, vec4f(0.0)); }`;
/* colour is the average of what passed through, brightness saturates: clumps keep their hue instead of burning white */
const SHOW = `@group(0) @binding(0) var trail: texture_2d<f32>;
@group(0) @binding(1) var<uniform> px: f32;
fn at(p: vec2i) -> vec4f { let s = vec2i(textureDimensions(trail)); return textureLoad(trail, clamp(p, vec2i(0), s - 1), 0); }
@fragment fn main(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let q = vec2i(p.xy);
  let t = at(q);
  var h = vec4f(0.0);
  for (var i = 0; i < 12; i++) {
    let a = f32(i) * 2.39996; let r = px * (3.0 + f32(i));
    h += at(q + vec2i(vec2f(cos(a), sin(a)) * r));
  }
  h /= 12.0;
  let size = vec2f(textureDimensions(trail));
  let v = p.xy / size - 0.5;
  let bg = vec3f(0.0157, 0.0275, 0.0392) * (1.25 - dot(v, v));
  var col = bg + h.rgb / max(h.a, 1e-4) * (1.0 - exp(-h.a * 1.4)) * 0.17;
  col = mix(col, t.rgb / max(t.a, 1e-4), 1.0 - exp(-t.a * 1.5));
  return vec4f(col * (1.0 - 0.45 * smoothstep(0.3, 0.75, length(v))), 1.0);
}`;

const STRIDE = 6; // floats per dot
function pack(dots: { x: number; y: number; kind: number }[], first: number) {
  const buf = new ArrayBuffer(dots.length * STRIDE * 4), f = new Float32Array(buf), u = new Uint32Array(buf);
  dots.forEach((d, i) => { f[i * STRIDE] = d.x; f[i * STRIDE + 1] = d.y; u[i * STRIDE + 4] = d.kind; f[i * STRIDE + 5] = depth(first + i); });
  return buf;
}

export async function createGpu(canvas: HTMLCanvasElement, gw: number, gh: number, capacity: number): Promise<Backend> {
  // loaded only here, and only when the browser has WebGPU
  const [vgpu, { prepareShader }] = await Promise.all([import('vgpu'), import('@vgpu/wgsl/prepare')]);
  const gpu = await vgpu.init();
  const screen = vgpu.surface(gpu, canvas, { dpr: [1, 2] });
  const cells = gw * gh, BATCH = 512;
  const buf = (bytes: number) => vgpu.storage(gpu, bytes);
  const dots = buf(capacity * STRIDE * 4), sorted = buf(capacity * STRIDE * 4), fresh = buf(BATCH * STRIDE * 4);
  const counts = buf(cells * 4), starts = buf((cells + 1) * 4), table = buf(KINDS * KINDS * 4);
  const pipe = (code: string, set: Record<string, unknown>) => vgpu.compute(gpu, prepareShader(code), { set });

  let n = 0, physics: Physics = { beta: 0.3, halfLife: 0.04, force: 10 };
  const u = { world: [gw, gh], ptr: [0, 0], ptrV: [0, 0], ptrR: 1, ptrMode: 0, n: 0, beta: 0.3, damp: 0.7, force: 10 };
  const clear = pipe(CLEAR, { counts }), count = pipe(COUNT, { u, dots, counts }), scan = pipe(SCAN, { counts, starts });
  const scatter = pipe(SCATTER, { u, dots, cursor: counts, sorted }), push = pipe(FORCE, { u, sorted, dots, starts, table });
  const add = pipe(ADD, { u, fresh, dots });

  const size = () => [Math.max(1, screen.size[0]), Math.max(1, screen.size[1])] as [number, number];
  const trail = () => vgpu.target(gpu, { size: size(), format: 'rgba16float' });
  let trails = [trail(), trail()];
  const view = { world: [gw, gh], res: size(), scale: 1, alpha: 0.5 };
  const paint = vgpu.draw(gpu, { shader: prepareShader(DRAW), vertices: 6, blend: { color: { src: 'one', dst: 'one' }, alpha: { src: 'one', dst: 'one' } }, set: { view, dots } });
  const fade = vgpu.effect(gpu, prepareShader(FADE), { set: { prev: trails[0], keep: 0 } });
  const show = vgpu.effect(gpu, prepareShader(SHOW), { set: { trail: trails[0], px: 1 } });
  let dirty = true, failed = false;
  screen.onResize(() => {
    trails.forEach((t) => t.resize(size()));
    dirty = true;
  });

  return {
    kind: 'gpu',
    load(sim: Sim) {
      n = sim.n;
      dots.write(pack(Array.from({ length: n }, (_, i) => ({ x: sim.x[i], y: sim.y[i], kind: sim.kind[i] })), 0));
      dirty = true;
    },
    rules(t, p) { physics = p; table.write(new Float32Array(t)); },
    drop(list) {
      const some = list.slice(0, Math.min(BATCH, capacity - n)); if (!some.length) return;
      fresh.write(pack(some, n));
      add.set({ u: { ...u, n: some.length, ptrMode: n } }); add.dispatch(Math.ceil(some.length / 64));
      n += some.length;
    },
    frame(steps, pointer: Pointer, keep) {
      if (failed || !n) return;
      try {
        Object.assign(u, { n, beta: physics.beta, damp: 0.5 ** (DT / physics.halfLife), force: physics.force, ptr: [pointer.x, pointer.y], ptrV: [pointer.dx, pointer.dy], ptrR: pointer.radius, ptrMode: pointer.mode });
        count.set({ u }); scatter.set({ u }); push.set({ u });
        const groups = Math.ceil(n / 64);
        const res = size(), dpr = screen.dpr;
        view.res = res; view.scale = dpr; view.alpha = keep > 0 ? Math.min(1, (1 - keep) * 2.6) : 0.95;
        paint.set({ view });
        const [from, to] = trails;
        fade.set({ prev: from, keep: dirty ? 0 : keep });
        show.set({ trail: to, px: dpr });
        vgpu.frame(gpu, (f) => {
          for (let s = 0; s < steps; s++) f.computePass((c) => {
            c.dispatch(clear, Math.ceil(cells / 64)); c.dispatch(count, groups); c.dispatch(scan, 1);
            c.dispatch(scatter, groups); c.dispatch(push, groups);
          });
          f.pass({ target: to, clear: [0, 0, 0, 0] }, (p) => { p.draw(fade); p.draw(paint, { instances: n }); });
          f.pass(screen, show);
        });
        trails = [to, from]; dirty = false;
      } catch (e) { failed = true; console.error(e); }
    },
    count: () => n,
    dispose() { failed = true; gpu.dispose(); },
  };
}
