/** The disc: one full-canvas fragment shader reading the record as a data texture. Three colours only. */
import { INV, type Rec } from './data';

const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uData, uLabel;
uniform vec2 uCentre;
uniform float uR, uRot, uH, uDpr, uLab;
uniform int uN;
out vec4 o;
const vec3 RED = vec3(0.784, 0.216, 0.176), CREAM = vec3(0.984, 0.945, 0.871), BLACK = vec3(0.067);
const float TAU = 6.28318530718;
vec4 dayTex(int i){ return texelFetch(uData, ivec2(clamp(i, 0, uN - 1), 0), 0); }
float radAt(float d){ float i = floor(d); return mix(dayTex(int(i)).r, dayTex(int(i) + 1).r, d - i); }
float ampAt(float d){ float i = floor(d), f = smoothstep(0.0, 1.0, d - i); return mix(dayTex(int(i)).g, dayTex(int(i) + 1).g, f); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float band(float a, float at, float sharp){ return pow(abs(cos(a - at)), sharp); }

void main(){
  vec2 p = (vec2(gl_FragCoord.x, uH - gl_FragCoord.y) - uCentre) / uR;
  float rho = length(p), px = 1.0 / uR;
  float al = atan(p.y, p.x + 1e-6), psi = al - uRot;
  // A pressing that is very slightly off centre and not quite flat.
  float r = rho - 0.0022 * sin(psi) - 0.0009 * sin(2.0 * psi + 1.3);
  float x = clamp((r - 0.4) / 0.555, 0.0, 1.0) * float(${INV - 1});
  int k = int(x);
  float d0 = mix(texelFetch(uData, ivec2(k, 1), 0).r, texelFetch(uData, ivec2(min(k + 1, ${INV - 1}), 1), 0).r, fract(x));
  float a = fract(-psi / TAU);
  float turn = floor(d0 / 21.0 - a + 0.5);
  float d = 21.0 * (turn + a);
  float last = float(uN - 1);
  float cd = clamp(d, 0.0, last);
  float rg = radAt(cd), sp = max(rg - radAt(min(cd + 21.0, last)), 0.004);
  if (cd > last - 22.0) sp = max(radAt(cd - 21.0) - rg, 0.004);
  float amp = ampAt(cd);
  float wob = sp * 0.42 * amp * (0.72 * sin(cd * TAU * 4.0) + 0.28 * sin(cd * TAU * 9.0 + 1.7));
  float dist = r - rg - wob;
  float grooved = step(0.0, d) * step(d, last) * step(0.398, r) * step(r, 0.958);

  // Light: fixed in the room, so it rakes over the disc as the pressing turns and rocks.
  float rock = 0.05 * sin(psi) + 0.02 * sin(uRot * 0.5);
  float key = band(al, -2.25 + rock, 26.0), fill = band(al, -0.62 - rock, 90.0), soft = band(al, -2.25 + rock, 5.0);
  float grain = hash(vec2(floor(r * uR / (1.6 * uDpr)), 3.0));
  float glint = hash(vec2(floor(psi * 40.0 + 0.5), floor(r * uR / (2.0 * uDpr))));
  float sheen = key * (0.55 + 0.45 * grain) + 0.45 * fill * grain + 0.14 * soft;
  sheen += (key + 0.3 * soft) * amp * glint * 0.5;

  float w = max(px * uDpr * 0.8, sp * 0.16);
  float line = (1.0 - smoothstep(0.0, 1.0, (abs(dist) - w * 0.5) / (px * 1.2) + 0.5)) * grooved;
  float wall = (dist > 0.0 ? 1.0 : 0.35) * (1.0 - smoothstep(0.1, 0.6, abs(dist) / sp));
  vec3 col = mix(BLACK, CREAM, clamp(sheen * (0.16 + 0.34 * wall), 0.0, 0.62));
  col = mix(col, CREAM, line * clamp(0.17 + 0.2 * amp + 0.62 * sheen, 0.0, 0.85));

  // Breach days: cream nicks cut across the groove.
  if (r > 0.39 && r < 0.965) {
    float nick = 0.0;
    for (int j = -1; j <= 1; j++) {
      float dj = 21.0 * (turn + float(j) + a), day = floor(dj + 0.5);
      if (day < 0.0 || day > last) continue;
      vec4 t = dayTex(int(day));
      if (t.b < 0.5) continue;
      float along = abs(dj - day) * TAU * rho * uR / 21.0;
      float across = abs(r - radAt(clamp(dj, 0.0, last))) * uR;
      float half_ = max(9.0 * uDpr, 0.017 * uR);
      float taper = 1.0 - 0.6 * clamp(across / half_, 0.0, 1.0);
      nick = max(nick, clamp(3.4 * uDpr * taper - along, 0.0, 1.0) * clamp(half_ - across, 0.0, 1.0));
    }
    col = mix(col, CREAM, nick);
  }

  // Lead-in, run-out and rim.
  float plain = 1.0 - step(0.398, r) * step(r, 0.958);
  col = mix(col, CREAM, plain * sheen * 0.22);
  float ring = 1.0 - smoothstep(0.0, 1.0, abs(r - 0.378) / px - 0.5);
  ring = max(ring, 1.0 - smoothstep(0.0, 1.0, abs(r - 0.988) / px - 0.8 * uDpr));
  col = mix(col, CREAM, ring * (0.18 + 0.6 * sheen));

  // Label, turning with the disc.
  if (rho < 0.345) {
    vec2 q = vec2(cos(psi + uLab), sin(psi + uLab)) * rho / 0.34;
    vec3 lab = texture(uLabel, q * 0.5 + 0.5).rgb;
    col = mix(col, lab, 1.0 - smoothstep(0.0, 1.0, (rho - 0.34) / px + 0.5));
  }
  col = mix(col, RED, smoothstep(0.0, 1.0, (0.0128 - rho) / px + 0.5));
  col = mix(col, CREAM, 1.0 - smoothstep(0.0, 1.0, (rho - 0.0085) / px + 0.5));
  // Edge of the record, with a flat printed shadow.
  float sh = 1.0 - smoothstep(0.0, 1.0, (length(p - vec2(0.018, 0.028)) - 1.0) / px * 0.12 + 0.5);
  vec3 bg = mix(RED, BLACK, sh * 0.24);
  o = vec4(mix(col, bg, clamp((rho - 1.0) / px + 0.5, 0.0, 1.0)), 1.0);
}`;

export interface Disc { draw(cx: number, cy: number, r: number, rot: number, label: number): void; resize(w: number, h: number): void; dispose(): void }

export function createDisc(canvas: HTMLCanvasElement, rec: Rec, label: HTMLCanvasElement): Disc | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s); gl.deleteShader(s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const data = new Float32Array(INV * 2 * 4);
  for (let i = 0; i < rec.n; i++) {
    data[i * 4] = rec.rad[i];
    data[i * 4 + 1] = Math.pow(Math.min(Math.abs(rec.ret[i]) / 260, 1), 1.25);
    data[i * 4 + 2] = rec.breach[i] ? 1 : 0;
  }
  for (let i = 0; i < INV; i++) data[(INV + i) * 4] = rec.inv[i];
  const dataTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, dataTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, INV, 2, 0, gl.RGBA, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const labelTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, labelTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, label);
  gl.generateMipmap(gl.TEXTURE_2D);

  const u = (n: string) => gl.getUniformLocation(prog, n);
  gl.uniform1i(u('uData'), 0); gl.uniform1i(u('uLabel'), 1); gl.uniform1i(u('uN'), rec.n);
  const uC = u('uCentre'), uR = u('uR'), uRot = u('uRot'), uH = u('uH'), uDpr = u('uDpr'), uLab = u('uLab');
  let dpr = 1;
  return {
    resize(w, h) {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(cx, cy, r, rot, lab) {
      gl.uniform1f(uLab, lab);
      gl.uniform2f(uC, cx * dpr, cy * dpr); gl.uniform1f(uR, r * dpr); gl.uniform1f(uRot, rot % (2 * Math.PI));
      gl.uniform1f(uH, canvas.height); gl.uniform1f(uDpr, dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { gl.deleteTexture(dataTex); gl.deleteTexture(labelTex); gl.deleteProgram(prog); },
  };
}

/** The paper label, printed once on a 2D canvas. */
export function printLabel(family: string): HTMLCanvasElement {
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#FBF1DE'; g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  g.strokeStyle = '#C8372D'; g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, 486, 0, 7); g.stroke();
  g.textAlign = 'center';
  const line = (text: string, size: number, y: number, weight = 800, colour = '#C8372D') => {
    g.font = `${weight} ${size}px ${family}`; g.fillStyle = colour; g.fillText(text, 0, y);
  };
  line('The record', 190, -150);
  line('1,741 trading days of market risk', 54, -72, 600, '#111111');
  line('Equal parts SPY, TLT, GLD and USO', 50, 150, 500, '#111111');
  line('January 2020 to December 2026', 50, 214, 500, '#111111');
  line('33⅓', 130, 372);
  g.fillStyle = '#C8372D'; g.fillRect(-300, -30, 190, 14); g.fillRect(110, -30, 190, 14);
  return c;
}
