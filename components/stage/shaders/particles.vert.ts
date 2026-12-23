/**
 * One body of particles morphing through five target shapes:
 * p0 About shell, p1 globe (land + graticule), p2 Work terrain, p3 Side rings, p4 Contact line.
 * Opening sequence: see CHUNK_INTRO in sim/shaders/chunks.ts, shared with the simulated body.
 * Guardrails: every smoothstep has edge0 < edge1 (scripts/check-glsl.mjs), no unguarded normalize.
 */
import { CHUNK_INTRO } from '../sim/shaders/chunks';

export const particlesVert = /* glsl */ `
attribute vec3 p0; attribute vec3 p1; attribute vec3 p2; attribute vec3 p3; attribute vec3 p4;
attribute float aR; attribute float aLand;
attribute vec2 aHero; attribute vec4 aNet; uniform float uNet;
uniform float uIntro, uGather, uFlight, uWarp, uNameSize, uLand, uNameZ;
uniform float uP, uT, uSize, uPx, uAspect, uRepel;
uniform float uBeat, uBass, uMid, uHigh;
uniform float uFocus, uDof;
uniform float uRipX, uRipAge;
uniform vec2 uPtr; uniform vec3 uSun;
uniform float uProj[6];
varying float vFade; varying float vTone; varying float vH; varying vec2 vShape; varying float vStar; varying float vHue;

vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }
vec2 safeNormalize2(vec2 v) { return v / max(length(v), 1e-4); }

vec3 pick(float i) {
  if (i < .5) return mix(p0, aNet.xyz, uNet);
  if (i < 1.5) return p1;
  if (i < 2.5) return p2;
  if (i < 3.5) return p3;
  return p4;
}

// Curl of the vector potential A = (sin(k y + s), sin(k z + s), sin(k x + s)), two octaves.
// Divergence-free by construction, so the body swirls in flight instead of puffing out.
vec3 curl(vec3 q, float s) {
  vec3 c = -1.7 * vec3(cos(1.7 * q.z + s), cos(1.7 * q.x + 1.3 * s), cos(1.7 * q.y - s));
  vec3 r = q.yzx + 4.1;
  c += -2.6 * vec3(cos(2.9 * r.z - s), cos(2.9 * r.x + s), cos(2.9 * r.y + .7 * s));
  return c * .22;
}

void main() {
  float i = floor(min(uP, 3.999)), f = min(uP, 4.) - i;
  float t = smoothstep(0., 1., clamp((f - aR * .4) / .6, 0., 1.));
  vec3 a = pick(i), b = pick(i + 1.), pos = mix(a, b, t);

  // transition turbulence: strongest mid-flight, zero at both ends
  float m = sin(t * 3.14159);
  pos += m * .55 * curl(pos * 1.3 + aR * 6., uT * .6 + aR * 10.);

  float w0 = 1. - clamp(abs(uP), 0., 1.);
  float w1 = 1. - clamp(abs(uP - 1.), 0., 1.);
  float w2 = 1. - clamp(abs(uP - 2.), 0., 1.);
  float w3 = 1. - clamp(abs(uP - 3.), 0., 1.);
  float w4 = 1. - clamp(abs(uP - 4.), 0., 1.);

  // About: the shell breathes
  pos += w0 * (1. - uNet) * .11 * safeNormalize(a) * sin(uT * .8 + a.y * 3. + a.x * 2.);

  // Work: idle sway (halved from v3), then each project's terrain
  pos.y += w2 * .04 * sin(pos.x * 3. + uT) * cos(pos.z * 2.5 + uT * .7);
  {
    float x = p2.x, z = p2.z, g = -.45;
    float aegis = g + .75 * exp(-pow(z + .25 - .45 * sin(x * 1.1), 2.) / .05) + 1.05 * exp(-pow(x + .7, 2.) / .03) * exp(-z * z / .7);
    float apex  = g + min(1.3, floor(abs(x) * 4.) / 4. * .6) + .05 * sin(z * 9. + uT * 2.);
    float navy  = g + .75 * exp(-pow(x - (mod(uT * 1.3, 8.) - 4.), 2.) / .07) + .04 * sin(z * 10.);
    float dc    = g + .9 * smoothstep(.45, .6, sin(x * 3.6) * sin(z * 3.6)) * (.5 + .5 * sin(floor(x * 1.15) * 3.1 + 1.));
    float kodu  = g + .8 * exp(-(pow(x + 1.6, 2.) + z * z) / .22) + .8 * exp(-(pow(x - 1.6, 2.) + z * z) / .22) + .34 * exp(-z * z / .02) * step(abs(x), 1.6);
    // Aegis credit: an as-of wall on the left, nine verifier gates, and a memo pulse running through them
    float gx = (x + 1.4) / .4, gk = gx - floor(gx + .5);
    float gates = .55 * exp(-gk * gk / .006) * step(-.2, gx) * step(gx, 8.2) * (1. - smoothstep(.35, .7, abs(z)));
    float memo = .35 * exp(-pow(x - (mod(uT * .8, 4.4) - 2.2), 2.) / .05) * exp(-z * z / .05);
    float credit = g + .95 * exp(-pow(x + 1.95, 2.) / .008) + gates + memo;
    pos.y += w2 * (uProj[0] * (aegis - p2.y) + uProj[1] * (apex - p2.y) + uProj[2] * (navy - p2.y) + uProj[3] * (dc - p2.y) + uProj[4] * (kodu - p2.y) + uProj[5] * (credit - p2.y));
  }

  // Side quests: bass drives the inner rings, mids and highs the outer rings
  {
    float rr = length(p3.xz);
    float inner = 1. - smoothstep(.2, 1.2, rr);
    float outer = smoothstep(.8, 2.2, rr);
    float hi = smoothstep(1.5, 2.24, rr);
    float drive = inner * uBass + outer * mix(uMid, uHigh, hi);
    pos.y += w3 * (.12 + .3 * uBeat + .55 * drive) * sin(length(pos.xz) * 9. - uT * 2.2);
  }

  // Contact: a level horizon; a ripple travels along the line from the pointer
  {
    float dx = abs(p4.x - uRipX);
    float front = exp(-pow(dx - uRipAge * 1.6, 2.) * 6.) * exp(-uRipAge * .9);
    pos.y += w4 * .16 * front * sin(dx * 14. - uRipAge * 10.);
  }

  vTone = w2 * smoothstep(-.35, .55, pos.y) + w3 * smoothstep(.3, 2.1, length(pos.xz));

  vTone += w0 * uNet * max(aNet.w, 0.);

  // Path: day/night terminator from the real sun position
  float day = smoothstep(-.12, .18, dot(safeNormalize(p1), uSun));
  vTone += w1 * aLand * .55 * day;

${CHUNK_INTRO}
  gl_Position = projectionMatrix * mv;

  // pointer repulsion; never on the globe, so it cannot tear away from its pins
  vec2 d = gl_Position.xy / gl_Position.w - uPtr; d.x *= uAspect;
  gl_Position.xy += safeNormalize2(d) * vec2(1. / uAspect, 1.) * .16 * exp(-dot(d, d) * 9.) * gl_Position.w * (1. - w1) * (1. - ki) * uRepel;

  float grid = w1 * (1. - aLand);                                       // graticule points are smaller and dimmer than land
  float back = w1 * (1. - smoothstep(-.5, .15, safeNormalize(normalMatrix * safeNormalize(pos)).z)); // far side recedes
  float night = w1 * (1. - day);

  // depth of field: circle of confusion grows away from the focal distance
  float coc = abs(-mv.z - uFocus);
  float blur = uDof * min(coc, 3.) * (1. - ki);

  gl_PointSize = uSize * uPx / -mv.z * (1. - .45 * grid) * (1. + .35 * blur) * mix(1., uNameSize, ki);
  vFade = (1. - smoothstep(3., 11., -mv.z)) * (1. - .62 * grid) * (1. - .8 * back) * (1. - .45 * night) / (1. + .55 * blur);
  vFade *= 1. - w0 * uNet * clamp(-aNet.w, 0., 1.); // faint dots carry a negative tone (forms.ts)
  vFade = mix(vFade, vGleam * clamp((-mv.z - .4) * 1.5, 0., 1.), vStar);
  vH = pos.y;
  vShape = vec2(w2, w3);
}
`;
