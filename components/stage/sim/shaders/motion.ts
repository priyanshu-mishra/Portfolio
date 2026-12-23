/**
 * Living forms. A form's texture (living.ts) holds seeds, not finished positions: `move(id, q, r)` turns a seed into
 * where that dot should be right now, from the time, the pointer and the project's own data. The simulation's spring
 * then chases it, so every form has weight, and two living forms can still morph into each other.
 * Returned w is the tone; below zero it means fainter. Every smoothstep has literal edges, edge0 < edge1.
 */
import { HILLS } from '../../living-sim';

const F = (v: number) => v.toFixed(3);
const HILL_GLSL = HILLS.map(([x, z, a, k]) => `{ vec2 d = p - vec2(${F(x)}, ${F(z)}); float e = ${F(a)} * exp(-${F(k)} * dot(d, d)); v += vec3(e, -2. * ${F(k)} * d * e); }`).join('\n  ');

export const MOTION: Record<string, number> = {
  ai: 1, safety: 2, flare: 3, tides: 4, focus: 5, plate: 6, layout: 7, signal: 8, vessel: 9, arena: 10, reader: 11, thread: 12, roots: 13, veritas: 14,
};

export const CHUNK_MOTION = /* glsl */ `
uniform vec4 uHandle;          // the pointer in the form's own space, w = how present it is
uniform float uLimit, uAlarm, uHead, uJolt, uClimb, uFeed, uFocal, uAper, uPress, uPick;
uniform vec3 uStrand; uniform mat3 uUnrig; // the thread through Work: on or off, which date is at the centre, height
uniform vec3 uRow;             // Aegis: risk: series row now, series row before, blend
uniform float uReads[28];
uniform highp sampler2D uSim, uSeries, uBook, uOut;
const float PI = 3.14159265;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float h1(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }

vec4 sim(int x, int y) { return texelFetch(uSim, ivec2(x, y), 0); }

/** The loss surface (living-sim.ts has the same one for the descent): height and gradient, with the pointer's dent. */
vec3 loss(vec2 p) {
  vec3 v = vec3(.14 * (p.x * p.x + 1.5 * p.y * p.y), .28 * p.x, .42 * p.y);
  ${HILL_GLSL}
  vec2 d = p - uHandle.xz; float e = -uPress * exp(-2.4 * dot(d, d));
  return v + vec3(e, -4.8 * d * e);
}
/** AI: contour lines of a loss surface, and grains that run downhill on it, a tail behind each. */
vec4 ai(vec4 q, float r) {
  if (q.w < .5) {
    vec2 p = q.xz;
    float level = floor(loss(p).x / .13 + .5) * .13;
    for (int j = 0; j < 3; j++) { vec3 v = loss(p); vec2 go = v.yz * (v.x - level) / max(dot(v.yz, v.yz), .12); p -= go * min(1., .16 / max(length(go), 1e-4)); }
    float miss = abs(loss(p).x - level), deep = 1. - smoothstep(-.35, .45, level);
    return vec4(p.x, level * .9 - .35, p.y, miss > .025 || length(p / vec2(2.25, 1.7)) > 1. ? -1. : -.3 + .24 * deep);
  }
  int path = int(q.x);
  float head = fract(uT * .15 + h1(q.x * 3.1) + q.y / 3.), tail = q.z;
  float s = head * 190. - tail * 16., at = clamp(s, 0., 127.), k = floor(at);
  vec2 p = mix(sim(int(k), path).xy, sim(int(min(k + 1., 127.)), path).xy, at - k);
  float ja = h1(r * 17.) * 2. * PI; // round, so the pile in the basin is not a square
  p += vec2(cos(ja), sin(ja)) * sqrt(h1(r * 53.)) * (.014 + .02 * (1. - tail) + .13 * smoothstep(85., 127., at));
  return vec4(p.x, loss(p).x * .9 - .31, p.y, s < 2. || head > .97 ? -1. : 1. - .45 * tail);
}

/** AI safety: agents paid for being near the light, a ring they were meant to stay in, and the light. */
vec4 safety(vec4 q, float r) {
  if (q.w > 1.5) { // the light: a small sun
    vec2 c = sim(0, 99).xy;
    if (q.z < 3.) { float a = q.x * 2. * PI; return vec4(c + vec2(cos(a), sin(a)) * .085 * sqrt(q.y), .08, 0.); }
    float a = (floor(q.x * 14.) + .5) / 14. * 2. * PI + uT * .3;
    return vec4(c + vec2(cos(a), sin(a)) * (.135 + .12 * q.y) + (r - .5) * .012, .08, 0.);
  }
  if (q.w > .5) { float a = q.x * 2. * PI + (q.z < .5 ? uT * .02 : 0.); float rr = 1.08 + q.y * .011; return vec4(rr * cos(a), rr * sin(a), 0., q.z < 2.5 ? 0. : -.55); }
  int i = int(q.x);
  vec4 a = sim(i - (i / 128) * 128, 96 + i / 128);
  vec2 dir = a.zw, side = vec2(-dir.y, dir.x);
  // a dart: a point in front, widening to the back
  vec2 p = a.xy + dir * (.075 - q.y * .15) + side * q.z * q.y * .042;
  return vec4(p, (h1(q.x) - .5) * .25, length(a.xy) > 1.08 ? 1. : 0.);
}

/** Risk: one spoke for each trading day, in date order; its loss is a plume. Past the limit the whole day burns. */
vec4 flare(vec4 q, float r) {
  const float R0 = .36, K = .002;
  float L = -uLimit, edge = R0 + L * K;
  if (q.w < -1.5) { float a = q.x * 2. * PI, rr = R0 * (q.y < .5 ? 1. - .06 * q.y : sqrt(q.y)); return vec4(rr * sin(a), rr * cos(a), 0., q.y < .5 ? .25 : -.62); }
  if (q.w < 0.) { float a = q.x * 2. * PI; return vec4((edge + q.z * .009) * sin(a), (edge + q.z * .009) * cos(a), .06, step(.35, fract(q.x * 90.)) > .5 ? .12 : -1.); }
  float len = q.w * K, past = step(L, q.w);
  float u = fract(q.y + uT * (.05 + .05 * h1(q.x * 91.)) * step(20., q.w));
  float big = smoothstep(40., 500., q.w);
  float a = q.x * 2. * PI + q.z * (.0016 + .03 * big) * (1. - .8 * u) + big * .04 * u * u * sin(u * 9. - uT * 2.6 + q.x * 300.);
  float rr = R0 + len * u + .012 * r;
  float tone = past > .5 ? (rr > edge ? 1. : .72) : (u > .93 && q.w > 25. ? .1 : 0.);
  return vec4(rr * sin(a), rr * cos(a), q.z * .03, past > .5 || q.w > 25. ? tone : -.45);
}

/** The price at height y: the market now, a ripple, and the dent where the large order is pressing. */
float front(float y, vec4 M) { return M.x + .04 * sin(y * 6.5 + uT * 2.6) + .024 * sin(y * 15. - uT * 4.1) + M.y * .1 * exp(-pow((y - M.w) * 2.2, 2.)); }
/** Markets: buyers and sellers leaning on one price, the path it has taken above it, and a large order. */
vec4 tides(vec4 q, float r) {
  vec4 M = sim(0, 101), O = sim(1, 101); // price, speed, -, order height; order x, y, strength, side
  if (q.w > 2.5) {
    float a = q.x * 2. * PI + uT * .8, rr = (q.y < .35 ? .2 + .008 * q.z : .14 * sqrt(q.z)) * (.4 + .6 * O.z);
    return vec4(O.x + rr * cos(a), O.y + rr * sin(a), .25, O.z < .06 ? -1. : (O.w > 0. ? 1. : 0.));
  }
  if (q.w > 1.5) {
    float at = q.x * 127., k = floor(at), x = mix(sim(int(k), 100).x, sim(int(min(k + 1., 127.)), 100).x, at - k);
    return vec4(x + q.y * .008, .52 + q.x * 1.12, 0., q.z > q.x * .85 ? .5 : -.5);
  }
  float s = q.w > .5 ? 1. : -1.;
  float d = .03 + pow(q.x, 1.6) * 2.05, y = mix(-1.42, .42, q.y);
  d += .065 * sin(d * 11. + uT * 3.4 + y * 5.) * min(1., d * 3.) + .04 * sin(d * 23. + uT * 5. - y * 9.) * min(1., d * 3.);
  y += .09 * sin(d * 4.2 - uT * 1.9 + y * 3.) * min(1., d);
  float x = front(y, M) + s * max(.028, d);
  return vec4(x, y, (q.z - .5) * .3, q.w > .5 ? 1. : (d > 1.5 ? -(d - 1.5) : 0.));
}

/** Photography: Frankfurt as lights through a lens. What stands in the focal plane is fine dots; the rest opens into discs. */
vec4 focus_(vec4 q, float r) {
  float d = abs(q.z - uFocal), b = clamp((d - .12) * 3., 0., 1.), open = smoothstep(0., .35, b);
  // out of focus, neighbouring points become one light: a disc with a bright rim, one colour each
  vec2 cell = floor(q.xy / .21); float key = h1(cell.x * 17.3 + cell.y * 5.1 + floor(q.z * 3.) * 31.7);
  vec2 c = (cell + .2 + .6 * vec2(h1(key * 71.), h1(key * 29.))) * .21;
  float R = b * uAper * (.55 + .7 * h1(key * 13.)), a = h1(r * 91.) * 2. * PI, m = h1(r * 37.), rim = step(m, .8);
  float rad = rim > .5 ? 1. - m * .025 : sqrt((m - .8) * 5.);
  vec2 p = mix(q.xy, c + R * rad * vec2(cos(a), sin(a)), open);
  float warm = open > .5 ? step(.62, h1(key * 47.)) : q.w;
  float tone = warm > .5 ? 1. : -(rim > .5 ? .06 : .7) * open;
  return vec4(p, (.5 - q.z) * 1.3, tone);
}

float mode(vec2 p, vec2 nm) { p = (p / 1.5 + 1.) * .5 * PI; return cos(nm.x * p.x) * cos(nm.y * p.y) - cos(nm.y * p.x) * cos(nm.x * p.y); }
vec2 note(float i) { i = mod(i, 7.); return i < 1. ? vec2(3., 5.) : i < 2. ? vec2(2., 7.) : i < 3. ? vec2(5., 8.) : i < 4. ? vec2(1., 6.) : i < 5. ? vec2(4., 9.) : i < 6. ? vec2(3., 8.) : vec2(6., 10.); }
/** Sound: sand on a singing plate. It shakes off everything that moves and gathers where the plate is still (Chladni's figures). */
vec4 plate(vec4 q, float r) {
  if (q.w > .5) return vec4(q.x, -.13 + q.y, q.z, -.3);
  float at = mix(uT / 4.6, 3.5 + uHandle.x * 2.2, step(.5, uHandle.w)), i = floor(at), k = smoothstep(.0, .3, fract(at));
  vec2 a = note(i), b = note(i + 1.), p = q.xz;
  #define F(P) mix(mode(P, a), mode(P, b), k)
  float f0 = F(p);
  for (int j = 0; j < 5; j++) { float f = F(p); vec2 g = vec2(F(p + vec2(.004, 0.)) - f, F(p + vec2(0., .004)) - f) / .004; p -= g * f / max(dot(g, g), .9); p = clamp(p, -1.5, 1.5); }
  float shake = sin(k * PI), hop = abs(sin(uT * 9. + r * 40.)) * shake * min(1., abs(f0)) * .55;
  p = mix(p, q.xz, .55 * shake * h1(r * 13.)) + (vec2(h1(r * 29.), h1(r * 31.)) - .5) * .035;
  return vec4(p.x, hop - .1 + .02 * sin(uT * 14. + p.x * 6.) * shake, p.y, .05 + .9 * shake * step(.72, h1(r * 5.)));
}

/** Interfaces: a screen of blocks (living-sim.ts). Hover one to pick it up and move it; the others get out of the way. */
vec4 layout_(vec4 q, float r) {
  if (q.w > 2.) { float t = uT * .5; vec3 c = mix(vec3(1.1 * sin(t * 1.3), .7 * cos(t), .55), vec3(uHandle.xy, .55), uHandle.w); return vec4(q.xyz + c, 1.); }
  int pn = int(floor(q.x)); vec4 R = sim(pn, 102); float up = sim(pn, 103).x;
  float z = .1 * float(pn) - .25 + .4 * up;
  return vec4(R.x + fract(q.x) / .98 * R.z, R.y - q.y * R.w, z + q.z, max(q.w, up));
}

/** Naval telemetry: rows of made-up readings roll in like a sea. What stands above the line lights up. */
vec4 signal_(vec4 q, float r) {
  const float R = 56.;
  float row = floor(q.y * R), f = q.y * R - row, s = uT * 1.5, slot = mod(row + s, R), id = row - floor((row + s) / R) * R;
  float z = (slot / R - .5) * 4.4, k = mod(id, 28.); k = k < 0. ? k + 28. : k;
  float amp = uReads[int(k)], x0 = (h1(floor(id) * 3.7) - .5) * 3.6, w = .06 + .05 * h1(id * 9.1), x = q.z > 0. ? x0 + q.x * .42 * w : q.x;
  float spike = amp * exp(-pow((x - x0) / w, 2.)), hum = .045 * sin(x * 9. + id * 2.1) * sin(x * 3.1 - id) + .022 * sin(x * 31. + id * 5.) + .012 * (h1(floor(x * 60.) + id * 7.) - .5);
  float body = .15 * sin(x * 1.25 + z * .9 + uT * .5) + .10 * sin(z * 1.7 - x * .6 - uT * .8);
  float up = step(uAlarm, amp), lit = up * smoothstep(.12, .3, spike), y = -.72 + body + hum * (1. - .5 * lit) + spike * 1.45 * (q.z > 0. ? q.z : 1.);
  float edge = smoothstep(0., .08, slot / R) * (1. - smoothstep(.93, 1., slot / R)) * (1. - smoothstep(1.9, 2.6, abs(x)));
  return vec4(x, y, z, edge < .98 ? edge - 1. : lit > .01 ? lit : -.16 + .3 * max(0., spike) - .22 * step(.5, mod(id, 2.)));
}

/** Aegis: risk: 1,741 days along a vessel. Its wall is the loss the model allowed for; thorns are the losses that went through. */
vec4 vessel(vec4 q, float r) {
  float day = floor(q.x * 1740. + .5); int d = int(day);
  float a0 = texelFetch(uSeries, ivec2(d, int(uRow.x)), 0).r, b0 = texelFetch(uSeries, ivec2(d, int(uRow.y)), 0).r, ret = texelFetch(uSeries, ivec2(d, 18), 0).r;
  float v = mix(b0, a0, uRow.z), sweep = fract(uT * .055), x = (q.x - .5) * 5.4, head = exp(-pow((q.x - sweep) * 46., 2.));
  #define RAD(V) (.13 + 1.55 * (1. - exp(-(V) * .00115)))
  float wall = RAD(-v), loss = RAD(max(0., -ret)), an = q.y * 2. * PI + uT * .12, R, tone;
  if (q.w < .5) { R = wall * (1. + .10 * head + .012 * sin(q.x * 90. - uT * 3.)); tone = -.24 + .95 * head + .2 * smoothstep(.45, 1.1, wall); }
  else {
    an = h1(day * 1.7) * 2. * PI + uT * .12 + (q.y - .5) * .05;
    if (ret < v) { R = mix(wall * .96, loss + .34, q.z); an += (q.y - .5) * .12 * (1. - q.z); tone = 1.; } else { R = q.z * loss * .82; tone = -.55; }
  }
  return vec4(x, cos(an) * R, sin(an) * R, tone);
}

/** Apex Arena: the recorded book as a stadium. The newest tick is the pit; every older one is a ring further out, so the crash runs up the stands. */
vec4 arena(vec4 q, float r) {
  if (q.w > 1.5) { // the price, a mast over the pit
    float tk = clamp(uHead * 299. , 0., 299.), mid = texelFetch(uBook, ivec2(int(tk), 0), 0).r, y = -.9 + clamp((mid - 2050.) / 200., 0., 1.) * 1.5;
    float an = q.y * 2. * PI; return vec4(cos(an) * q.x * (1. + 3. * step(.93, q.z)), mix(-.98, y, q.z), sin(an) * q.x * (1. + 3. * step(.93, q.z)), q.z > .93 ? .5 : -.35);
  }
  float side = q.w > .5 ? 1. : -1., age = q.x, tier = floor(age * 34.) / 34., tk = uHead * 299. - tier * 96.;
  float lv = min(7., floor(q.y * 8.)), an = (q.y * .94 + .03) * PI, R = .34 + (tier + fract(age * 34.) * .8 / 34.) * 2.15;
  int t = int(clamp(tk, 0., 299.)); vec2 S = texelFetch(uBook, ivec2(t, 1 + int(lv) + (side > 0. ? 8 : 0)), 0).rg;
  float up = tk < 0. ? 0. : S.r, y = -1. + tier * tier * .7 + up * .024, floor_ = -1. + tier * tier * .7;
  y = mix(floor_, y, q.z) + uJolt * .14 * exp(-pow((tier - (1. - uJolt)) * 7., 2.)) + .012 * sin(tier * 20. - uT * 3.);
  float shock = exp(-pow((tk - 151.) * .16, 2.));
  y += shock * .12;
  float tone = side > 0. ? .97 : .03, dim = q.z < .98 ? -.62 : 0.;
  return vec4(side * sin(an) * R, y, cos(an) * R, tk < 0. ? -.9 : dim < 0. ? (side > 0. ? .97 : -.2) : tone);
}

/** Better with Less: a garbled receipt goes in, a name comes out. The wire cube is the large model at the same scale as the small solid one. */
vec4 reader(vec4 q, float r) {
  if (q.w > 3.5) { vec3 p = q.xyz; p.xz = rot(uT * .16) * p.xz; return vec4(p + vec3(.35, .1, -2.), -.5); }
  if (q.w > 2.5) { vec3 p = q.xyz * (1. + .07 * sin(uT * 7.) * exp(-3. * fract(uT * .45))); p.xz = rot(uT * .5) * p.xz; p.xy = rot(.4) * p.xy; return vec4(p, .5); }
  vec2 uv = gl_FragCoord.xy / uSide; vec4 o = texture(uOut, uv);
  float u = fract(uT * .105 + q.w * .3333 + r * .06), a, bad = q.w > 1.5 ? 1. : 0.;
  if (uFeed < 7.) u = clamp(.4 + (uFeed - q.w * .5 - r * .5) * .11, .39, .95); // sent through on request
  // rest, dive into the cube, rest again as the answer
  if (u < .40) return vec4(q.xyz, -.12);
  if (u < .56) { a = (u - .40) / .16; float e = a * a * (3. - 2. * a); vec3 c = vec3(0.), p = e < .5 ? mix(q.xyz, c, pow(e * 2., 1.4)) : mix(c, o.xyz, 1. - pow(1. - (e * 2. - 1.), 1.8)); p.yz += .06 * vec2(sin(r * 40.), cos(r * 40.)) * sin(e * PI); return vec4(p, .5); }
  if (u < .96) return vec4(o.xyz, bad > .5 ? 1. : .12);
  return vec4(q.xyz, -1.);
}

/** Between projects: the thread itself. A strand for each project, that braid and unbraid along the dates. */
vec4 thread_(vec4 q, float r) {
  float u = q.x, s = q.y, x = (u - .5) * 6.4, knot = abs(sin((u * 8. - .5) * PI)), k = .06 + .46 * knot, tw = u * 9. - uT * .55 + s * 6.28318 / 8.;
  vec2 o = vec2(cos(tw), sin(tw * (mod(s, 2.) < 1. ? 1. : -1.))) * k * (.65 + .35 * sin(uT * .3 + s));
  float a = q.z * 6.28318, w = .018 + .05 * pow(r, 5.);
  float run = exp(-pow((fract(u - uT * .09 - s / 8.) - .5) * 15., 2.));
  vec3 p = vec3(x, .16 * sin(x * .9 + uT * .4) + o.x + cos(a) * w, o.y + sin(a) * w);
  vec3 d = p - uHandle.xyz; d.z = 0.; p += uHandle.w * safeNormalize(d) * .4 * exp(-dot(d, d) * 5.);
  return vec4(p, -.35 + 1.35 * run);
}

/** The same strand of light runs through every project, a knot for each at its date. It keeps still while the scenes change; scrolling draws it along. */
vec4 strand(float r) {
  float h = h1(r * 977.3), a = h1(r * 61.3) * 6.28318, x, d, tone;
  float i = floor(h * 8.), here = exp(-pow((i - uStrand.y) * 1.6, 2.)); x = (i - uStrand.y) * 1.75 + cos(a) * (.05 + .06 * here); d = (.05 + .06 * here) * sin(a); tone = .1 + .9 * here;
  return vec4(uUnrig * vec3(x, uStrand.z + .13 * sin(x * .9 + uT * .25) + d, .25 * cos(x * .7 - uT * .2)), tone);
}

/** Veritas: one story goes into a prism and comes out as five columns, each leaning its own way. None is bigger or brighter. */
vec4 veritas(vec4 q, float r) {
  if (q.w < .5) {
    float u = fract(q.x + uT * .045), word = step(.22, h1(floor(q.x * 13.) + q.y * 7.));
    float x = mix(-2.35, -.78, u), pinch = 1. - .75 * smoothstep(-1.25, -.78, x);
    return vec4(x, (4. - q.y) * .165 * pinch + (q.z - .5) * .034, 0., word < .5 || u < .03 || u > .97 ? -1. : -.12);
  }
  if (q.w < 1.5) { // the prism
    vec2 a = vec2(-.72, -.32), b = vec2(-.02, -.32), c = vec2(-.37, .33);
    vec2 p = q.y < .5 ? mix(a, b, q.x) : q.y < 1.5 ? mix(b, c, q.x) : mix(c, a, q.x);
    return vec4(p + (q.z - .5) * .016, (h1(r * 7.) - .5) * .22, 0.);
  }
  if (q.w < 2.5) {
    float u = fract(q.x + uT * .22);
    vec2 p = mix(vec2(-.2, 0.), vec2(.14, (2. - q.y) * .34), u) + (q.z - .5) * .02;
    return vec4(p, 0., u > .95 || (uPick > -.5 && abs(uPick - q.y) > .5) ? -.75 : -.3);
  }
  float k = q.w - 3., slope = (k - 2.) * .17, lx = (q.x - .5) * .32, line = q.y;
  float yy = .78 - line * .13, len = .7 + .3 * h1(line * 5.3 + k * 11.);
  float word = step(.2, h1(floor(q.x * 7.) + line * 13. + k * 31.)) * step(q.x, len);
  float on = step(-.5, uPick), mine = on * step(abs(uPick - k), .5);
  float soft = on * (1. - mine);
  vec2 p = vec2(.38 + k * .47 + lx + slope * yy, yy + slope * lx + (q.z - .5) * (.03 + .05 * soft));
  p.x += (h1(r * 3.) - .5) * .03 * soft;
  return vec4(p, mine * .12, word < .5 ? -1. : mine > .5 ? 1. : soft > .5 ? -.68 : .2);
}

vec4 move(float id, vec4 q, float r) {
  if (id < .5) return q;
  if (id < 1.5) return ai(q, r);
  if (id < 2.5) return safety(q, r);
  if (id < 3.5) return flare(q, r);
  if (id < 4.5) return tides(q, r);
  if (id < 5.5) return focus_(q, r);
  if (id < 6.5) return plate(q, r);
  if (id < 7.5) return layout_(q, r);
  if (id < 8.5) return signal_(q, r);
  if (id < 9.5) return vessel(q, r);
  if (id < 10.5) return arena(q, r);
  if (id < 11.5) return reader(q, r);
  if (id < 12.5) return thread_(q, r);
  if (id > 13.5) return veritas(q, r);
  // Aegis: credit: evidence climbs from the filings to the claim it holds up
  float up = exp(-pow((fract(q.y * .42 - uT * .16 + uClimb) - .5) * 7., 2.));
  return vec4(q.x + .012 * sin(uT * 1.3 + q.y * 6.), q.y, q.z + .012 * cos(uT * 1.1 + q.x * 5.), clamp(q.w + .55 * up, 0., 1.));
}
`;
