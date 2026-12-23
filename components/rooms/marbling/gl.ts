import { INKS, SIZE, type Op } from './logic';

export const MAX_OPS = 2000;
const TEXW = 256, TEXELS = 3, ROWS = Math.ceil((MAX_OPS * TEXELS) / TEXW);

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** The inverse maps of logic.ts, walked newest first; the first drop that covers the point gives its colour. */
const INK = `
uniform highp sampler2D uOps;
uniform sampler2D uBase;
uniform vec2 uBaseMin, uBaseSize;
uniform vec3 uInk[6];
const float TAU = 6.2831853;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
vec4 texel(int j) { return texelFetch(uOps, ivec2(j % ${TEXW}, j / ${TEXW}), 0); }
float fall(float d, float s) { float k = s / (d + s); return k * k; }

vec4 ink(vec2 p, int from, int to, float aa) {
  vec4 acc = vec4(0.0);
  for (int i = to - 1; i >= from; i--) {
    vec4 A = texel(i * 3);
    if (A.x < 0.5) {
      vec4 B = texel(i * 3 + 1);
      vec2 v = p - A.yz; float r = A.w, d = length(v);
      if (r <= 0.0) continue;
      float cov = clamp((r - d) / aa + 0.5, 0.0, 1.0);
      if (cov > 0.0) {
        // pigment is grainy and gathers at its edge; both are fixed to the ink, so the combs stretch them
        float g = noise(v * 190.0 + A.yz * 61.0) - 0.5, m = noise(v * 17.0 + A.yz * 23.0) - 0.5;
        float rim = smoothstep(0.72, 1.0, d / r);
        vec3 c = uInk[int(B.x + 0.5)] * (1.0 + 0.16 * g + 0.17 * m - 0.13 * rim);
        acc += (1.0 - acc.a) * cov * vec4(c, 1.0);
        if (acc.a > 0.996) return acc;
      }
      float dd = max(d, r);
      p = A.yz + v * sqrt(max(1.0 - r * r / max(dd * dd, 1e-9), 0.0));
    } else if (A.x < 1.5) {
      vec4 B = texel(i * 3 + 1), C = texel(i * 3 + 2);
      float z = B.x, sp = B.y, n = B.z, sharp = B.w, amp = C.x, len = C.y, ph = C.z;
      if (z == 0.0) continue;
      vec2 m = vec2(cos(A.w), sin(A.w)), nn = vec2(-m.y, m.x);
      if (amp != 0.0) p -= nn * amp * sin(TAU * dot(p, m) / len + ph);
      float s = dot(p - A.yz, nn), half_ = (n - 1.0) * 0.5;
      float k = clamp(floor(s / sp + half_ + 0.5), 0.0, n - 1.0) - half_;
      p -= m * z * fall(abs(s - k * sp), sharp);
      if (amp != 0.0) p += nn * amp * sin(TAU * dot(p, m) / len + ph);
    } else {
      vec4 B = texel(i * 3 + 1);
      vec2 v = p - A.yz;
      float t = -B.x * fall(abs(length(v) - A.w), B.y), c = cos(t), s = sin(t);
      p = A.yz + mat2(c, s, -s, c) * v;
    }
  }
  if (from > 0) {
    vec2 uv = (p - uBaseMin) / uBaseSize;
    if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) acc += (1.0 - acc.a) * textureLod(uBase, uv, 0.0);
  }
  return acc;
}`;

const FULL = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;

/** Exact picture of operations 0..uTo, four samples a pixel: used for baking and for every saved print. */
const BAKE = `#version 300 es
precision highp float; precision highp int;
${INK}
uniform vec2 uMin, uPx; uniform int uTo;
out vec4 o;
void main() {
  vec4 c = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    vec2 j = k == 0 ? vec2(-0.125, -0.375) : k == 1 ? vec2(0.375, -0.125) : k == 2 ? vec2(0.125, 0.375) : vec2(-0.375, 0.125);
    c += ink(uMin + (gl_FragCoord.xy + j) * uPx, 0, uTo, uPx.x * 0.5);
  }
  o = c * 0.25;
}`;

const SCREEN = `#version 300 es
precision highp float; precision highp int;
${INK}
uniform vec4 uBath;            // x, y, w, h in CSS px
uniform float uH, uDpr, uU, uTime, uSkim, uCalm;
uniform int uFrom, uTo;
uniform vec4 uRip[10];         // x, y (bath units), age (s), strength
uniform vec4 uTool;            // x, y, angle, kind (0 none, 1 comb, 2 point, 3 dropper)
uniform vec4 uTool2;           // spacing, count, lift, ink
out vec4 o;
float box(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0)); }
float soft(float d, float w) { return 1.0 - smoothstep(0.0, 1.0, d / w + 0.5); }

void main() {
  vec2 css = vec2(gl_FragCoord.x, uH - gl_FragCoord.y) / uDpr;
  vec2 c = uBath.xy + uBath.zw * 0.5, h = uBath.zw * 0.5;
  float sd = box(css - c, h, 30.0);
  if (sd > 13.0) {
    // the enamel tray's shadow on the bench
    float s = box(css - c - vec2(0.0, 12.0), h + 13.0, 42.0);
    o = vec4(0.0, 0.01, 0.03, 0.5 * (1.0 - smoothstep(-8.0, 26.0, s))); return;
  }
  if (sd > 0.0) {
    float lit = 0.5 - 0.5 * clamp((css.y - c.y) / h.y, -1.0, 1.0);
    vec3 rim = mix(vec3(0.83, 0.85, 0.84), vec3(0.985, 0.98, 0.955), smoothstep(0.0, 5.0, sd) * (0.6 + 0.4 * lit));
    rim = mix(rim, vec3(0.09, 0.2, 0.42), smoothstep(8.5, 9.5, sd));   // the blue line on the lip
    rim += 0.18 * soft(abs(sd - 11.2) - 0.6, 1.0);
    float a = 1.0 - smoothstep(12.0, 13.0, sd);
    o = vec4(rim * a, a); return;
  }
  vec2 p = (css - c) / uU;
  float aa = 1.1 / (uU * uDpr);
  // ripples bend the light (and the ink under it, very slightly)
  vec2 grad = vec2(0.0);
  for (int i = 0; i < 10; i++) {
    vec4 r = uRip[i];
    if (r.w <= 0.0) continue;
    vec2 v = p - r.xy; float d = length(v), x = d - 0.04 - r.z * 0.32;
    float env = r.w * exp(-r.z * 2.6) * exp(-x * x * 500.0);
    grad += v / max(d, 1e-4) * env * cos(x * 120.0);
  }
  grad += (1.0 - uCalm) * 0.035 * vec2(noise(p * 3.0 + uTime * 0.11) - 0.5, noise(p * 3.0 - uTime * 0.09 + 7.0) - 0.5);
  vec4 k = ink(p + grad * 0.0025, uFrom, uTo, aa);
  if (uSkim >= 0.0) {
    float edge = uBath.x + uSkim * (uBath.z + 90.0);
    k *= smoothstep(-2.0, 2.0, css.x - edge);
  }
  vec3 water = mix(vec3(0.855, 0.925, 0.937), vec3(0.79, 0.88, 0.902), clamp(length(p) * 0.6, 0.0, 1.0));
  vec3 col = water * (1.0 - k.a) + k.rgb;
  // walls of the tray shade the water
  col *= 1.0 - 0.22 * exp(sd / 9.0) - 0.08 * exp((css.y - uBath.y) / -26.0);
  vec3 nrm = normalize(vec3(-grad * 0.75, 1.0)), hv = normalize(vec3(-0.35, -0.55, 0.76));
  float spec = pow(max(dot(nrm, hv), 0.0), 90.0);
  col += vec3(1.0, 0.99, 0.95) * spec * 0.5 + grad.y * -0.09;
  // a window seen in the water
  vec2 w = p - vec2(-0.42, -0.3) + grad * 0.05 + (1.0 - uCalm) * 0.012 * vec2(sin(uTime * 0.23), cos(uTime * 0.31));
  float win = soft(box(mat2(0.94, -0.34, 0.34, 0.94) * w, vec2(0.34, 0.018), 0.018), 0.035) + 0.6 * soft(box(mat2(0.94, -0.34, 0.34, 0.94) * (w - vec2(0.03, 0.08)), vec2(0.27, 0.008), 0.008), 0.03);
  col += win * 0.075;

  if (uTool.w > 0.5) {
    vec2 at = uTool.xy, m = vec2(cos(uTool.z), sin(uTool.z)), n = vec2(-m.y, m.x);
    float lift = uTool2.z, px = 1.0 / uU;
    vec2 off = vec2(0.02, 0.032) + lift * vec2(0.02, 0.03);
    vec2 q = p - at, qs = q - off;
    if (uTool.w < 1.5) {
      float sp = uTool2.x, cnt = uTool2.y, half_ = (cnt - 1.0) * 0.5, len = half_ * sp + 0.03;
      float s = dot(q, n), ss = dot(qs, n);
      float k0 = clamp(floor(s / sp + half_ + 0.5), 0.0, cnt - 1.0) - half_, k1 = clamp(floor(ss / sp + half_ + 0.5), 0.0, cnt - 1.0) - half_;
      float barS = seg(qs, -n * len, n * len) - 0.017, teeth = length(vec2(dot(qs, m), ss - k1 * sp)) - 7.0 * px;
      col *= 1.0 - 0.28 * max(soft(barS, 0.035), soft(teeth, 0.02));
      float tooth = length(vec2(dot(q, m), s - k0 * sp));
      col = mix(col, vec3(0.86, 0.68, 0.36), soft(tooth - 5.0 * px, 2.0 * px));
      col += 0.5 * soft(length(vec2(dot(q, m), s - k0 * sp) + vec2(1.0, 1.0) * px) - 1.0 * px, 2.0 * px);
      // the wooden spine of the comb rides just behind its teeth
      vec2 qb = q + m * 0.028;
      float bar = seg(qb, -n * len, n * len) - 0.0125;
      vec3 wood = vec3(0.62, 0.36, 0.17) * (0.9 + 0.25 * noise(vec2(dot(qb, n) * 14.0, dot(qb, m) * 420.0))) * (1.0 + 0.35 * clamp(-dot(qb, m) / 0.0125, -1.0, 1.0));
      col = mix(col, wood, soft(bar, 2.0 * px) * 0.96);
    } else if (uTool.w < 2.5) {
      vec2 tail = vec2(0.13, -0.19);
      col *= 1.0 - 0.26 * soft(seg(qs, vec2(0.0), tail * 0.8) - 0.008, 0.02);
      float stick = seg(q, tail * 0.14, tail) - 0.0075;
      col = mix(col, vec3(0.62, 0.36, 0.17) + 0.25 * soft(seg(q + vec2(3.0, 2.0) * px, tail * 0.2, tail) - 0.001, 3.0 * px), soft(stick, 2.0 * px));
      float tip = seg(q, vec2(0.0), tail * 0.14) - mix(0.001, 0.007, clamp(dot(q, tail) / dot(tail * 0.14, tail), 0.0, 1.0));
      col = mix(col, vec3(0.86, 0.68, 0.36), soft(tip, 2.0 * px));
    } else {
      vec3 dye = uInk[int(uTool2.w + 0.5)];
      vec2 tail = vec2(0.1, -0.2) * 0.9;
      vec2 tipAt = tail * (0.1 + 0.12 * lift), qd = q - tipAt;
      col *= 1.0 - 0.22 * soft(seg(qs, vec2(0.0), tail * 0.7) - 0.014, 0.03);
      float tube = seg(qd, vec2(0.0), tail * 0.72) - mix(0.004, 0.014, clamp(dot(qd, tail) / dot(tail, tail) * 4.0, 0.0, 1.0));
      col = mix(col, mix(dye, vec3(1.0), 0.18), soft(tube, 2.0 * px) * 0.93);
      col += 0.45 * soft(seg(qd + vec2(4.0, 2.0) * px, tail * 0.2, tail * 0.62) - 0.0012, 2.0 * px);
      float bulb = seg(qd, tail * 0.78, tail) - 0.026;
      col = mix(col, vec3(0.63, 0.14, 0.11) + 0.3 * soft(length(qd - tail * 0.92 + vec2(0.008, 0.004)) - 0.006, 0.01), soft(bulb, 2.0 * px));
    }
  }
  if (uSkim >= 0.0) {
    // the strip of newsprint that takes the skin off the bath
    float x = css.x - (uBath.x + uSkim * (uBath.z + 90.0)) - sin(css.y * 0.02 + uSkim * 9.0) * 7.0;
    col *= 1.0 - 0.2 * soft(abs(x + 12.0) - 24.0, 30.0);
    float strip = soft(abs(x + 30.0) - 26.0, 1.5);
    float print = step(0.55, noise(vec2(css.x * 0.7, floor(css.y / 6.0) * 9.0))) * step(0.5, fract(css.y / 6.0));
    col = mix(col, vec3(0.93, 0.9, 0.82) - 0.14 * print - 0.1 * soft(x + 8.0, 14.0), strip);
  }
  o = vec4(col + (hash(css) - 0.5) / 255.0, 1.0);
}`;

/** The sheet: rolled down on to the bath, or peeled off it round a cylinder. */
const PAPER_V = `#version 300 es
precision highp float;
in vec2 aUv;
uniform vec2 uHalf, uCentre, uRes, uF, uDir, uSlot, uShadow;
uniform float uU, uR, uMax, uFly, uSlotS;
out vec2 vUv; out float vCos, vZ;
void main() {
  vec2 v = (aUv - 0.5) * 2.0 * uHalf, pos = v;
  float d = dot(v - uF, uDir), z = 0.0, co = 1.0;
  if (d > 0.0) {
    float th = min(d / uR, uMax), extra = max(d - uR * th, 0.0);
    pos = v - uDir * (d - uR * sin(th) - extra * cos(th));
    z = uR * (1.0 - cos(th)) + extra * sin(th);
    co = cos(th);
  }
  vec2 css = uCentre + pos * uU * (1.0 + z * 0.22) - vec2(0.0, z * uU * 0.1);
  css = mix(css, uSlot + vec2(-v.x, v.y) * uSlotS, uFly);
  z *= 1.0 - uFly;
  css += uShadow * (z * uU + 6.0) * (1.0 - uFly);
  vUv = aUv; vCos = mix(co, -1.0, uFly); vZ = z;
  gl_Position = vec4(css.x / uRes.x * 2.0 - 1.0, 1.0 - css.y / uRes.y * 2.0, uShadow.x > 0.0 ? 0.9 : -clamp(z, 0.0, 0.89), 1.0);
}`;
const PAPER_F = `#version 300 es
precision highp float;
in vec2 vUv; in float vCos, vZ;
uniform sampler2D uTex;
uniform vec2 uHalf, uShadow;
uniform float uWet, uFly, uTime;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
void main() {
  vec2 v = (vUv - 0.5) * 2.0 * uHalf, e = uHalf - abs(v);
  // a torn, feathery edge
  if (e.x < 0.007 * noise(v.yy * 90.0) || e.y < 0.007 * noise(v.xx * 90.0 + 5.0)) discard;
  if (uShadow.x > 0.0) { o = vec4(0.0, 0.015, 0.05, 0.3 * (1.0 - uFly)); return; }
  vec3 print = texture(uTex, vUv).rgb, paper = vec3(0.949, 0.925, 0.867) + (noise(v * 260.0) - 0.5) * 0.045 + (noise(v * 38.0) - 0.5) * 0.03;
  float facing = abs(vCos);
  vec3 col;
  if (vCos >= 0.0) {
    col = mix(paper, paper * print * 1.06, 0.15 * uWet) * (0.55 + 0.45 * facing);
    col += pow(max(1.0 - abs(vCos - 0.8) * 4.0, 0.0), 2.0) * 0.16;
  } else {
    col = print * (0.42 + 0.58 * facing);
    // wet ink shines along the roll of the sheet
    float gloss = pow(max(1.0 - abs(vCos + 0.62) * 2.6, 0.0), 3.0);
    float bead = smoothstep(0.82, 0.95, noise(v * 70.0)) * noise(v * 9.0);
    col += uWet * (1.0 - uFly) * (gloss * 0.42 + bead * 0.22 * step(0.001, vZ));
  }
  o = vec4(col, 1.0);
}`;

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number, u: Record<string, WebGLUniformLocation> = {};
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name)!; }
  return { p, u };
}

function texture(gl: WebGL2RenderingContext, w: number, h: number, internal: number, filter: number) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  return t;
}

/** A list of operations as a float texture. */
export class OpList {
  tex: WebGLTexture;
  private data = new Float32Array(TEXW * ROWS * 4);
  private lo = Infinity;
  private hi = 0;
  constructor(private gl: WebGL2RenderingContext) { this.tex = texture(gl, TEXW, ROWS, gl.RGBA32F, gl.NEAREST); }
  set(i: number, op: Op, e = 1) {
    const at = i * TEXELS * 4, d = this.data;
    // texels: [type, x, y, a] [b, c, d, e] [f, g, h, -]
    for (let k = 0; k < SIZE; k++) d[at + k] = op[k];
    d[at + (op[0] === 0 ? 3 : 4)] *= e;
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i + 1);
  }
  flush() {
    if (this.hi <= this.lo) return;
    const gl = this.gl, a = Math.floor((this.lo * TEXELS) / TEXW), b = Math.ceil((this.hi * TEXELS) / TEXW);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, TEXW, b - a, gl.RGBA, gl.FLOAT, this.data, a * TEXW * 4);
    this.lo = Infinity; this.hi = 0;
  }
}

export interface Target { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }
/** A picture being made a tile at a time, so no frame is long. */
export interface Job { list: OpList; count: number; to: Target; min: [number, number]; px: number; next: number }

export function makeRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const bake = program(gl, FULL, BAKE), screen = program(gl, FULL, SCREEN), paper = program(gl, PAPER_V, PAPER_F);
  const inks = new Float32Array(INKS.flatMap((i) => rgb(i.hex)));
  for (const pr of [bake, screen]) { gl.useProgram(pr.p); gl.uniform3fv(pr.u.uInk, inks); gl.uniform1i(pr.u.uOps, 0); gl.uniform1i(pr.u.uBase, 1); }

  // the sheet's grid
  const N = 150, uv = new Float32Array((N + 1) * (N + 1) * 2), idx = new Uint16Array(N * N * 6);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++) { uv[k++] = i / N; uv[k++] = j / N; }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
  const vao = gl.createVertexArray()!, empty = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(paper.p, 'aUv');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const sheetTex = gl.createTexture()!;

  const target = (w: number, h: number): Target => {
    const tex = texture(gl, w, h, gl.RGBA8, gl.LINEAR), fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const free = (t: Target) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); };
  const TILE = 192;

  /** Draws some tiles of a job; true when the picture is finished. budget = operation evaluations. */
  const work = (job: Job, budget: number) => {
    const cols = Math.ceil(job.to.w / TILE), tiles = cols * Math.ceil(job.to.h / TILE);
    let n = Math.max(1, Math.floor(budget / (TILE * TILE * 4 * Math.max(job.count, 8))));
    gl.useProgram(bake.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, job.to.fbo);
    gl.viewport(0, 0, job.to.w, job.to.h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, job.list.tex);
    gl.uniform2f(bake.u.uMin, job.min[0], job.min[1]); gl.uniform2f(bake.u.uPx, job.px, job.px);
    gl.uniform1i(bake.u.uTo, job.count);
    gl.bindVertexArray(empty);
    gl.enable(gl.SCISSOR_TEST);
    for (; n > 0 && job.next < tiles; n--, job.next++) {
      gl.scissor((job.next % cols) * TILE, Math.floor(job.next / cols) * TILE, TILE, TILE);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST);
    return job.next >= tiles;
  };

  return {
    gl, screen, paper, target, free, work,
    maxSize: Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number),
    drawScreen(list: OpList, base: Target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(screen.p);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, base.tex);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, list.tex);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    sheetImage(image: HTMLCanvasElement) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sheetTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** Call after drawScreen, with the sheet's uniforms already set on `paper`. */
    drawSheet() {
      gl.enable(gl.BLEND); 
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sheetTex);
      gl.bindVertexArray(vao);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
      // the shadow first, each pixel once
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(paper.u.uShadow, 0.16, 0.34);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL);
      gl.uniform2f(paper.u.uShadow, 0, 0);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export type Renderer = NonNullable<ReturnType<typeof makeRenderer>>;
