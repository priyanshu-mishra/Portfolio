import { CHUNK_CURL, CHUNK_NORM } from './chunks';
import { CHUNK_MOTION } from './motion';

/**
 * The simulation pass (GLSL3, MRT): one texel per particle, position in oPos.xyz, velocity in oVel.xyz.
 * Layer 1 is the target: the section morph (pickT(i) to pickT(i + 1), staggered, with a curl in flight), and
 * inside each section a second morph between its forms (forms.ts). oPos.w carries the form's tone.
 * Layer 2 is semi-implicit Euler toward it: a = w^2 (T - x) - 2 w v (critically damped) + drift + melt + events.
 * The About breath, Work sway, Side audio waves, the Contact ripple, the intro and pointer repulsion are
 * render-space overlays (render.vert.ts), not forces.
 * Guardrails: every smoothstep has literal edges with edge0 < edge1; no unguarded normalize.
 */
export const simFrag = /* glsl */ `
uniform highp sampler2D uPos, uVel, uT0, uT1, uT2, uT3, uT4, uN0, uN2, uN3, uN4;
uniform float uM[5], uMo[5], uStiff; // how each section's new and old form move (motion.ts)
uniform float uMix[5]; // 0..1 from each section's old form (uT) to its new one (uN)
uniform float uSide, uP, uT, uDt, uSnapFrom, uDrift, uMelt;
uniform int uSub;
// events: xyz = position (body space), w = strength / x = age, y = duration, z = type (-1 none, 0 splash, 1 gather, 2 scan), w = radius
uniform vec4 uEv[4];
uniform vec4 uEvT[4];
layout(location = 0) out highp vec4 oPos;
layout(location = 1) out highp vec4 oVel;
${CHUNK_NORM}
${CHUNK_CURL}
${CHUNK_MOTION}
float hash(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(443.897, 441.423, 437.195)); a += dot(a, a.yzx + 19.19); return fract((a.x + a.y) * a.z); }

/** A section's form, xyz + tone. While it changes, dots leave one after another and swirl on the way. */
vec4 pickT(float i, vec2 uv, float aR) {
  vec4 a, b; float k; int s = int(i + .5);
  if (s == 2 && uStrand.x > .5 && aR > .965) return strand(aR);
  if (i < .5) { a = texture(uT0, uv); b = texture(uN0, uv); k = uMix[0]; }
  else if (i < 1.5) return texture(uT1, uv);
  else if (i < 2.5) { a = texture(uT2, uv); b = texture(uN2, uv); k = uMix[2]; }
  else if (i < 3.5) { a = texture(uT3, uv); b = texture(uN3, uv); k = uMix[3]; }
  else { a = texture(uT4, uv); b = texture(uN4, uv); k = uMix[4]; }
  b = move(uM[s], b, aR);
  if (k >= 1.) return b;
  a = move(uMo[s], a, aR);
  float t = smoothstep(0., 1., clamp(k * 1.5 - aR * .5, 0., 1.)), m = sin(t * 3.14159);
  vec4 q = mix(a, b, t);
  q.xyz += m * .42 * curl(q.xyz * 1.1 + aR * 2., uT * .5 + aR * 3.);
  return q;
}

vec4 targetAt(vec2 uv, float aR) {
  float i = floor(min(uP, 3.999)), f = min(uP, 4.) - i;
  float t = smoothstep(0., 1., clamp((f - aR * .4) / .6, 0., 1.));
  vec4 a = pickT(i, uv, aR);
  if (t <= 0.) return a;
  if (i < .5) {
    // About to Path: the network's dots are drawn in and wound into a ball, pole to pole, like yarn; land forms as they settle
    vec4 b = texture(uT1, uv); float lat = b.y / 1.55 * .5 + .5, u = clamp((f - .08 - lat * .34) / .5, 0., 1.), e = u * u * (3. - 2. * u);
    float spin = (1. - e) * (5.5 - 2. * aR), rr = 1. + .5 * sin(e * 3.14159) * (.4 + aR);
    vec3 c = b.xyz * vec3(rr, 1., rr); c.xz = rot(spin) * c.xz; c.y = mix(c.y * .2 - .9, c.y, smoothstep(0., .8, e));
    return vec4(mix(a.xyz, c, smoothstep(0., .55, e)), mix(a.w, b.w, e));
  }
  vec4 q = mix(a, pickT(i + 1., uv, aR), t);
  // transition turbulence: strongest mid-flight, zero at both ends
  float m = sin(t * 3.14159);
  q.xyz += m * .55 * curl(q.xyz * 1.3 + aR * 2.5, uT * .6 + aR * 4.);
  return q;
}

void main() {
  vec2 px = floor(gl_FragCoord.xy);
  vec2 uv = (px + .5) / uSide;
  float aR = hash(px + 1.);

  float w0 = 1. - clamp(abs(uP), 0., 1.);
  float w1 = 1. - clamp(abs(uP - 1.), 0., 1.);
  float w3 = 1. - clamp(abs(uP - 3.), 0., 1.);

  vec4 goal = targetAt(uv, aR);
  vec3 T = goal.xyz;

  // events: gather tightens (and breathes in a little), splash is a radial velocity impulse, scan is render-only
  float gatherK = 0.;
  vec3 kick = vec3(0.);
  for (int e = 0; e < 4; e++) {
    float typ = uEvT[e].z;
    if (typ < -.5) continue;
    float age = uEvT[e].x, u = clamp(age / max(uEvT[e].y, 1e-3), 0., 1.), s = uEv[e].w;
    if (typ > .5 && typ < 1.5) {
      float env = s * smoothstep(0., .2, u) * (1. - smoothstep(.6, 1., u));
      gatherK = max(gatherK, env);
      T = uEv[e].xyz + (T - uEv[e].xyz) * (1. - .05 * clamp(env, 0., 1.));
    } else if (typ < .5 && age < .9) {
      float r = max(uEvT[e].w, .2);
      vec3 dd = texture(uPos, uv).xyz - uEv[e].xyz;
      vec3 dir = safeNormalize(dd);
      dir.y += .55;
      kick += dir * (s * 7. / .12) * exp(-age / .12) * exp(-dot(dd, dd) / (r * r));
    }
  }
  gatherK = clamp(gatherK, 0., 1.);

  vec3 x = texture(uPos, uv).xyz, v = texture(uVel, uv).xyz;
  // snap: reduced motion, a freshly allocated row, or a state that went non-finite
  if (px.y >= uSnapFrom || !(dot(x, x) < 1e4) || !(dot(v, v) < 1e4)) {
    oPos = vec4(T, goal.w); oVel = vec4(0.);
    return;
  }

  // stiff on the globe so dots sit on the coastlines under the pins; looser elsewhere
  float om0 = mix(uStiff, 22., w1);
  float om = om0 * (1. + 1.5 * gatherK) * (1. - .8 * uMelt);
  float drift = (uDrift + .15 * (w0 + w3)) * (1. - w1) * (1. - gatherK);
  float h = uDt / float(uSub);
  for (int s = 0; s < 4; s++) {
    if (s >= uSub) break;
    vec3 acc = om * om * (T - x) - 2. * om * v;
    acc += drift * .14 * om0 * om0 * curl(x * 1.1, uT * .35 + aR * 3.);
    acc.y -= 3. * uMelt;
    if (s == 0) acc += kick;
    v += acc * h;
    x += v * h;
    if (uMelt > .02 && x.y < -1.6) {
      x.y = -1.6;
      if (v.y < 0.) v.y *= -.35;
      v.xz *= .96;
    }
  }
  v *= min(1., 30. / max(length(v), 1e-4));
  oPos = vec4(x, goal.w);
  oVel = vec4(v, 0.);
}
`;
