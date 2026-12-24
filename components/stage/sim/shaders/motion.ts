/**
 * Living forms. A form's texture (living.ts) holds seeds, not finished positions: `move(id, q, r)` turns a seed into
 * where that dot should be right now, from the time, the pointer and the project's own data. The simulation's spring
 * then chases it, so every form has weight, and two living forms can still morph into each other.
 * Returned w is the tone; below zero it means fainter. Every smoothstep has literal edges, edge0 < edge1.
 */
import { CHIMES, LENS, MARBLE, POOL } from '../../form-data';
import { HILLS } from '../../living-sim';

const F = (v: number) => v.toFixed(3);
const HILL_GLSL = HILLS.map(([x, z, a, k]) => `{ vec2 d = p - vec2(${F(x)}, ${F(z)}); float e = ${F(a)} * exp(-${F(k)} * dot(d, d)); v += vec3(e, -2. * ${F(k)} * d * e); }`).join('\n  ');

export const MOTION: Record<string, number> = {
  ai: 1, safety: 2, marbles: 3, tides: 4, lens: 5, chimes: 6, layout: 7, signal: 8, vessel: 9, arena: 10, reader: 11, thread: 12, roots: 13, veritas: 14,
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

/** Risk: the hill a bell curve expects, over the marbles, and the limit as a gate that follows the pointer. */
vec4 marbles_(vec4 q, float r) {
  if (q.w < .5) return vec4(q.xyz, 0.);
  if (q.w > 1.5) return vec4(q.xyz, -.35);
  float x = (uLimit + 125.) / 25. * ${F(MARBLE.d)}, top = 1.05, y = ${F(MARBLE.floor)} + q.x * top, z = q.y * .5;
  if (q.z < 1.) y = ${F(MARBLE.floor)} + top; else z = (q.z < 2.5 ? 1. : -1.) * .5;
  return vec4(x, y, z, 1.);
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

/**
 * Photography: light from a city, through a lens, onto a sensor. Every dot of the picture arrives by one path through the glass, so when the
 * paths cross in front of or behind the sensor the picture spreads by exactly the width of the opening. It lands upside down, as it does in a camera.
 */
vec3 landing(vec2 s, vec2 A, float xf) { vec3 I = vec3(xf, -s * ${F(LENS.up)}); return vec3(${F(LENS.sensor)}, mix(A, I.yz, ${F(LENS.sensor)} / xf)); }
vec4 lens_(vec4 q, float r) {
  float xf = ${F(LENS.sensor)} + (uFocal - .5) * 1.5, k = ${F(LENS.small)};
  if (q.w < .5) return vec4(${F(LENS.city)} + (r - .5) * .02, q.y * k * 1.15, q.x * k, q.z);
  if (q.w < 1.5) {
    float a = h1(r * 91.) * 2. * PI, m = sqrt(h1(r * 37.)) * uAper;
    vec3 p = landing(vec2(q.y * k * 1.15, q.x * k), m * vec2(cos(a), sin(a)), xf);
    return vec4(p, abs(p.y) > .5 || abs(p.z) > .74 ? -1. : q.z);
  }
  float a = (q.z + .5) / 12. * 2. * PI, id = q.x - 3.;
  vec2 s = vec2(.09 * sin(q.x * 2.4), id * .15), A = uAper * (.35 + .6 * step(.5, fract(q.z * .5))) * vec2(cos(a), sin(a));
  vec3 S = vec3(${F(LENS.city)}, s), G = vec3(0., A), P = landing(s, A, xf);
  float u = fract(q.y + uT * .06), part = .52;
  vec3 p = u < part ? mix(S, G, u / part) : mix(G, P, (u - part) / (1. - part));
  return vec4(p, .55 + .45 * step(.5, fract(q.x * .5)));
}

/** Sound: still water under the chimes. Each one that rings sends its own circles across it. */
vec4 chimes_(vec4 q, float r) {
  float y = 0.;
  for (int i = 0; i < ${CHIMES.length}; i++) { vec4 c = sim(i, 104); if (c.z < .004) continue; float d = length(q.xz - c.xy), front = 1. - smoothstep(0., .25, d - c.w * 1.1); y += c.z * front * exp(-d * 1.5) * sin(d * 17. - c.w * 11.); }
  return vec4(q.x, ${F(POOL)} + .2 * clamp(y, -1.2, 1.2) + .008 * sin(q.x * 5. + uT) * sin(q.z * 6. - uT * .8), q.z, abs(y) > .12 ? min(1., abs(y) * 2.2) : -.42 + abs(y) * 3.);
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
  if (u < .40) return vec4(q.xyz, -1.); // the paper card (work-scenes.ts) shows it; dots only while it is on its way
  if (u < .56) { a = (u - .40) / .16; float e = a * a * (3. - 2. * a); vec3 c = vec3(0.), p = e < .5 ? mix(q.xyz, c, pow(e * 2., 1.4)) : mix(c, o.xyz, 1. - pow(1. - (e * 2. - 1.), 1.8)); p.yz += .06 * vec2(sin(r * 40.), cos(r * 40.)) * sin(e * PI); return vec4(p, .5); }
  if (u < .96) return vec4(o.xyz, -1.);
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

/** Veritas: one story goes into a prism and comes out as five pages (work-solids.ts), each leaning its own way. None is bigger or brighter. */
vec4 veritas(vec4 q, float r) {
  if (q.w < .5) {
    float u = fract(q.x + uT * .045), word = step(.22, h1(floor(q.x * 13.) + q.y * 7.));
    float x = mix(-1.12, -.58, u), pinch = 1. - .75 * smoothstep(-1.05, -.58, x);
    return vec4(x, (4. - q.y) * .085 * pinch + (q.z - .5) * .034, 0., word < .5 || u < .03 || u > .97 ? -1. : -.12);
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
  // light from the prism to each page, spreading until it fills the sheet
  float k = q.w - 3., on = step(-.5, uPick), mine = on * step(abs(uPick - k), .5), u = fract(q.x + uT * .13);
  vec2 page = vec2(.38 + k * .47 + (h1(r * 91.) - .5) * .44, (q.y / 12. - .5) * .62);
  vec3 p = mix(vec3(-.16, 0., 0.), vec3(page, .06), u);
  return vec4(p, u < .04 || u > .97 ? -1. : mine > .5 ? 1. : on > .5 ? -.8 : .25 - 1.25 * smoothstep(.35, .9, u));
}

vec4 move(float id, vec4 q, float r) {
  if (id < .5) return q;
  if (id < 1.5) return ai(q, r);
  if (id < 2.5) return safety(q, r);
  if (id < 3.5) return marbles_(q, r);
  if (id < 4.5) return tides(q, r);
  if (id < 5.5) return lens_(q, r);
  if (id < 6.5) return chimes_(q, r);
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
