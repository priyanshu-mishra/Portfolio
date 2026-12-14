import { CHUNK_CURL, CHUNK_NORM } from './chunks';

/**
 * The simulation pass (GLSL3, MRT): one texel per particle, position in oPos.xyz, velocity in oVel.xyz.
 * Layer 1 is the sim target: today's morph (pick(i) and pick(i + 1), the per-particle stagger, the
 * mid-flight curl) plus the six project terrains (uProj[0..5], index 5 = Aegis credit included).
 * Layer 2 is semi-implicit Euler toward it: a = w^2 (T - x) - 2 w v (critically damped) + drift + melt + events.
 * The About breath, Work sway, Side audio waves, the Contact ripple, the intro and pointer repulsion are
 * render-space overlays (render.vert.ts), not forces.
 * Guardrails: every smoothstep has literal edges with edge0 < edge1; no unguarded normalize.
 */
export const simFrag = /* glsl */ `
uniform highp sampler2D uPos, uVel, uT0, uT1, uT2, uT3, uT4;
uniform float uSide, uP, uT, uDt, uSnapFrom, uDrift, uMelt;
uniform int uSub;
uniform float uProj[6];
// events: xyz = position (body space), w = strength / x = age, y = duration, z = type (-1 none, 0 splash, 1 gather, 2 scan), w = radius
uniform vec4 uEv[4];
uniform vec4 uEvT[4];
layout(location = 0) out highp vec4 oPos;
layout(location = 1) out highp vec4 oVel;
${CHUNK_NORM}
${CHUNK_CURL}
vec3 pickT(float i, vec2 uv) {
  if (i < .5) return texture(uT0, uv).xyz;
  if (i < 1.5) return texture(uT1, uv).xyz;
  if (i < 2.5) return texture(uT2, uv).xyz;
  if (i < 3.5) return texture(uT3, uv).xyz;
  return texture(uT4, uv).xyz;
}

// pow(x, 2.) is undefined for x < 0 in GLSL; a NaN target would be sticky in a simulation
float sq(float v) { return v * v; }

vec3 targetAt(vec2 uv, float aR, float w2) {
  float i = floor(min(uP, 3.999)), f = min(uP, 4.) - i;
  float t = smoothstep(0., 1., clamp((f - aR * .4) / .6, 0., 1.));
  vec3 a = pickT(i, uv), b = pickT(i + 1., uv), pos = mix(a, b, t);

  // transition turbulence: strongest mid-flight, zero at both ends
  float m = sin(t * 3.14159);
  pos += m * .55 * curl(pos * 1.3 + aR * 6., uT * .6 + aR * 10.);

  // Work: each project's terrain
  if (w2 > 0.) {
    vec3 p2 = texture(uT2, uv).xyz;
    float x = p2.x, z = p2.z, g = -.45;
    float aegis = g + .75 * exp(-sq(z + .25 - .45 * sin(x * 1.1)) / .05) + 1.05 * exp(-sq(x + .7) / .03) * exp(-z * z / .7);
    float apex  = g + min(1.3, floor(abs(x) * 4.) / 4. * .6) + .05 * sin(z * 9. + uT * 2.);
    float navy  = g + .75 * exp(-sq(x - (mod(uT * 1.3, 8.) - 4.)) / .07) + .04 * sin(z * 10.);
    float dc    = g + .9 * smoothstep(.45, .6, sin(x * 3.6) * sin(z * 3.6)) * (.5 + .5 * sin(floor(x * 1.15) * 3.1 + 1.));
    float kodu  = g + .8 * exp(-(sq(x + 1.6) + z * z) / .22) + .8 * exp(-(sq(x - 1.6) + z * z) / .22) + .34 * exp(-z * z / .02) * step(abs(x), 1.6);
    // Aegis credit: an as-of wall on the left, nine verifier gates, and a memo pulse running through them
    float gx = (x + 1.4) / .4, gk = gx - floor(gx + .5);
    float gates = .55 * exp(-gk * gk / .006) * step(-.2, gx) * step(gx, 8.2) * (1. - smoothstep(.35, .7, abs(z)));
    float memo = .35 * exp(-sq(x - (mod(uT * .8, 4.4) - 2.2)) / .05) * exp(-z * z / .05);
    float credit = g + .95 * exp(-sq(x + 1.95) / .008) + gates + memo;
    pos.y += w2 * (uProj[0] * (aegis - p2.y) + uProj[1] * (apex - p2.y) + uProj[2] * (navy - p2.y) + uProj[3] * (dc - p2.y) + uProj[4] * (kodu - p2.y) + uProj[5] * (credit - p2.y));
  }
  return pos;
}

void main() {
  vec2 px = floor(gl_FragCoord.xy);
  vec2 uv = (px + .5) / uSide;
  float aR = texture(uT0, uv).w;

  float w0 = 1. - clamp(abs(uP), 0., 1.);
  float w1 = 1. - clamp(abs(uP - 1.), 0., 1.);
  float w2 = 1. - clamp(abs(uP - 2.), 0., 1.);
  float w3 = 1. - clamp(abs(uP - 3.), 0., 1.);

  vec3 T = targetAt(uv, aR, w2);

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
    oPos = vec4(T, 1.); oVel = vec4(0.);
    return;
  }

  // stiff on the globe so dots sit on the coastlines under the pins; looser elsewhere
  float om0 = mix(12., 22., w1);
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
  oPos = vec4(x, 1.);
  oVel = vec4(v, 0.);
}
`;
