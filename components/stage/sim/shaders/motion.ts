/**
 * Living forms. A form's texture (living.ts) holds seeds, not finished positions: `move(id, q, r)` turns a seed into
 * where that dot should be right now, from the time, the pointer and the project's own data. The simulation's spring
 * then chases it, so every form has weight, and two living forms can still morph into each other.
 * Returned w is the tone; below zero it means fainter. Every smoothstep has literal edges, edge0 < edge1.
 */
export const MOTION: Record<string, number> = {
  sand: 1, flock: 2, wave: 3, throw: 4, obscura: 5, plate: 6, layout: 7, signal: 8, vessel: 9, arena: 10, reader: 11, thread: 12, roots: 13,
};

export const CHUNK_MOTION = /* glsl */ `
uniform vec4 uHandle;          // the pointer in the form's own space, w = how present it is
uniform float uLimit, uHole, uAlarm, uHead, uJolt, uClimb, uShift, uFeed;
uniform vec3 uStrand; uniform mat3 uUnrig; // the thread through Work: on or off, which date is at the centre, height
uniform vec3 uRow;             // Aegis: risk: series row now, series row before, blend
uniform float uReads[28];
uniform highp sampler2D uSkel, uSeries, uBook, uOut;
const float PI = 3.14159265;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float h1(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }

/** Risk: every day the study tested is a grain. It pours, it lands where its return puts it; past the limit it runs off the edge. */
vec4 sand(vec4 q, float r) {
  float edge = uLimit, base = -.95;
  if (q.w > 1.5) return vec4(mix(edge, 2.35, q.x), q.y, q.z, q.w - 2.);
  float day = q.w / .9;
  vec3 spout = vec3(.12 * sin(uT * .6), 1.9, .08 * cos(uT * .47)), p = q.xyz;
  if (q.x < edge) {
    float a = fract(uT / 3.4 + day * 41.) * 3.4, fall = .62;
    if (a < fall) { float u = a / fall; p = mix(spout, vec3(edge + .04, base + .12, q.z), vec3(u, u * u, u)); }
    else { float b = a - fall; p = vec3(edge - .16 * b - (edge - q.x) * .28 * b, base + .12 - 1.55 * b * b, q.z * (1. + .2 * b)); }
    p += (q.xyz - floor(q.xyz * 40.) / 40.) * .5;
    return vec4(p, p.y < -2.5 ? -1. : 1.);
  }
  float L = 30., age = fract(uT / L - day) * L;
  // the pile slumps towards the edge at its angle of repose
  p.y = min(p.y, base + .02 + (q.x - edge) * 1.35);
  if (age < .75) { float u = age / .75; return vec4(mix(spout, p, vec3(u, u * u, u)) + (r - .5) * .03, .12); }
  if (age > L - .5) return vec4(p.x, p.y - (age - L + .5) * .8, p.z, -1.);
  float near = exp(-pow((q.x - edge) * 7., 2.));
  return vec4(p, .55 * near);
}

/** Markets: two flocks, buyers and sellers, wheel round one price. Folding a ball through itself gives the dark bands of a murmuration. */
vec4 flock(vec4 q, float r) {
  if (q.w > 2.) { float u = q.x / 5.2 + .5; return vec4(q.x, q.y + .05 * sin(q.x * 3. - uT * 1.4), q.z, .55 + .45 * exp(-pow((u - fract(uT * .12)) * 16., 2.))); }
  float s = q.w > .5 ? 1. : 0., T = uT * .62 + s * 2.4;
  vec3 p = q.xyz;
  p += .62 * sin(p.yzx * 2.1 + vec3(T, T * 1.31, T * .73) + s * 4.);
  p += .30 * sin(p.zxy * 4.3 + vec3(T * 1.7, -T * 1.13, T * 1.9));
  p += .11 * sin(p.yzx * 9. + vec3(-T * 2.6, T * 2.1, T * 3.));
  p *= vec3(1.08, .5, .72);
  p.xy = rot(.55 * sin(T * .7)) * p.xy; p.xz = rot(T * .55 + s * PI) * p.xz;
  float o = T * .5 + s * PI;
  p += vec3(cos(o) * .78, .42 * sin(o * 1.7) + (s - .5) * .34, sin(o) * .5);
  vec3 d = p - uHandle.xyz; d.z *= .35; float l = length(d);
  p += uHandle.w * safeNormalize(d) * .95 * exp(-l * l * 1.6) + uHandle.w * .35 * exp(-l * 1.3) * curl(p * 1.6, uT * 1.5);
  return vec4(p, s > .5 ? .96 : .02);
}

float swellAt(vec2 p) { return .05 * sin(p.x * 2.3 + p.y * 1.1 - uT * 1.1) + .035 * sin(p.y * 3.9 - p.x * 1.3 + uT * 1.5) + .016 * sin(p.x * 7.1 + p.y * 5.3 - uT * 2.3); }
/** How far the wave has broken at this point of its crest: it peels, so every stage is on show at once. */
float breaking(float z) { return fract(.31 - z * .155 + uT * .052 - uHandle.w * .06 * uHandle.x); }
/** The wave's outline at v (0 behind it, 1 far in front) when it has broken by b. */
vec2 outline(float v, float b, float z) {
  float grow = smoothstep(0., .42, b), die = smoothstep(.76, 1., b), hollow = smoothstep(.26, .52, b) * (1. - die), lift = 1. + .28 * uHandle.w * clamp(uHandle.y + .3, -.4, 1.);
  float H = mix(.16, 1.95 * lift, grow) * (1. - .92 * die), r = H * .40;
  float x0 = (v - .5) * 4.6; vec2 easy = vec2(x0, H * exp(-x0 * x0 * 1.5));
  vec2 C = vec2(.02, H - r), p; float tip = 3.05 * smoothstep(.3, .66, b) + .05 + .22 * sin(z * 17.) * sin(z * 7.3 + 1.) * hollow;
  if (v < .42) { float t = v / .42; p = vec2(mix(-2.3, 0., t), H * pow(t, 2.4)); }
  else if (v < .6) { float a = (v - .42) / .18 * tip; p = C + r * vec2(sin(a) * 1.28, cos(a)); }
  else if (v < .84) { float a = mix(tip, -2.75, (v - .6) / .24); p = C + r * .9 * vec2(sin(a) * 1.28, cos(a)); }
  else { float t = (v - .84) / .16; vec2 s = C + r * .9 * vec2(sin(-2.75) * 1.28, cos(-2.75)); p = mix(s, vec2(2.5, 0.), vec2(t, 1. - pow(1. - t, 3.))); }
  return mix(easy, p, hollow);
}
/** Sea: one wave. It is drawn in lines, like a woodcut, and a small red boat has to get past it. */
vec4 wave(vec4 q, float r) {
  float z = q.z, Y = -1.0;
  if (q.w > 3.5) { // the boat
    float bz = -.35 + .25 * sin(uT * .21), bx = 1.62 + .12 * sin(uT * .5); vec2 a = vec2(bx, bz);
    float y = swellAt(a), k = (swellAt(a + vec2(.12, 0.)) - y) / .12; vec3 p = q.xyz; p.xy = rot(k * 1.3 + .1 * sin(uT * 1.1)) * p.xy;
    return vec4(p + vec3(bx, Y + y + .05, bz), 1.);
  }
  float b = breaking(z), hollow = smoothstep(.4, .62, b) * (1. - smoothstep(.8, 1., b));
  if (q.w > 1.5) { // spray thrown off the lip
    float a = fract(uT * .8 + r * 7.), k = h1(r * 91.) - .5, m = h1(r * 17.);
    vec2 o = outline(.585 + .02 * k, b, z), d = vec2(.55 + .9 * m, .75 + .9 * h1(r * 53.));
    vec3 p = vec3(o.x + d.x * a * .62, Y + o.y + d.y * a * .55 - 1.5 * a * a, z + k * a * .7);
    float foam = smoothstep(.74, .9, b);
    if (foam > .5) p = vec3(mix(.2, 2.1, m) + k * .4, Y + abs(sin(a * PI)) * .34 * (1.4 - b) * 2.2 + .04, z + k * .3);
    return vec4(max(p, vec3(-9., Y - .05, -9.)), hollow + foam > .25 ? -.05 - .7 * a : -1.);
  }
  vec2 o = outline(q.x, b, z); vec3 p = vec3(o.x, Y + o.y, z);
  p.y += swellAt(vec2(o.x, z)) * (1. - .7 * hollow);
  float foam = smoothstep(.74, .92, b) * (1. - smoothstep(.96, 1., b)) * exp(-pow((q.x - .66) * 3.2, 2.));
  p += foam * .16 * curl(vec3(q.x * 9., z * 4., r * 3.), uT * 1.6);
  float face = smoothstep(.58, .74, q.x) * (1. - smoothstep(.8, .92, q.x)) * hollow; // inside the barrel it is dark
  float rim = exp(-pow((q.x - .595) * 34., 2.)) * hollow, back = 1. - smoothstep(.05, .42, q.x);
  return vec4(p, -.3 + .28 * max(face, rim) - .25 * back + .1 * foam);
}

vec3 joint(float j, float tau) { float y = clamp(tau, 0., 1.) * 47., a = floor(y); return mix(texelFetch(uSkel, ivec2(int(j), int(a)), 0).xyz, texelFetch(uSkel, ivec2(int(j), int(min(a + 1., 47.))), 0).xyz, y - a); }
/** Mat: one shoulder throw, exposed eight times on the same plate. Seeds are places on two bodies; the poses are in uSkel. */
vec4 thrown(vec4 q, float r) {
  const float K = 8.;
  float shift = uShift, seg = floor(q.x), s = fract(q.x) / .98;
  if (q.w > 1.5) { float tau = q.z; vec3 p = joint(q.x, tau); return vec4(p.x + (tau - .5) * 3.5, p.y - 1.0, p.z, -.38 + 1.38 * exp(-pow((tau - fract(uT * .16)) * 13., 2.))); }
  float tau = fract(floor(q.z * K) / K + shift);
  vec4 S = texelFetch(uSkel, ivec2(int(seg), 48), 0); // joints a and b, radius at each end
  vec3 a = joint(S.x, tau), b = joint(S.y, tau), d = b - a, n = safeNormalize(d), p;
  float an = q.y * 2. * PI;
  if (S.x == S.y) { float y = 1. - 2. * s, k = sqrt(max(0., 1. - y * y)); p = a + S.z * vec3(k * cos(an), y * 1.18, k * sin(an)); }
  else { vec3 e = safeNormalize(cross(n, abs(n.z) > .8 ? vec3(0., 1., 0.) : vec3(0., 0., 1.))), g = cross(n, e); float R = mix(S.z, S.w, s) * (1. + .22 * sin(s * PI)); p = a + d * s + R * (cos(an) * e + sin(an) * g); }
  float end = smoothstep(0., .07, tau) * (1. - smoothstep(.93, 1., tau)), hot = exp(-pow((tau - .55) * 3.2, 2.));
  float seen = -1. + end * mix(.62, 1., hot);
  return vec4(p.x + (tau - .5) * 3.5, p.y - 1.0, p.z, q.w > .5 ? (end > .9 ? mix(.5, 1., hot) : seen) : seen);
}

/** Light: a room with one small hole. Every dot of light leaves a real Frankfurt roof in a straight line, so the picture lands upside down. */
vec4 obscura(vec4 q, float r) {
  const float A = -2.15, B = 1.75;
  if (q.w > 2.5) { vec3 p = q.xyz; vec2 o = p.yz; float l = length(o); if (abs(p.x) < .01) p.yz = safeNormalize2(o) * max(l, uHole + .015); return vec4(p, q.w - 4.); }
  vec3 src = vec3(A, q.y, q.x);
  float k = 6.2831 * h1(r * 71.), m = sqrt(h1(r * 37.)) * uHole; vec3 hole = vec3(0., cos(k) * m, sin(k) * m);
  vec3 img = src + (hole - src) * (B - A) / -A;
  if (q.w < .5) return vec4(img, -.62 + .9 * smoothstep(.0, .09, uHole) * exp(-uHole * 3.));
  if (q.w < 1.5) return vec4(src, -.25);
  float u = fract(q.z + uT * .22);
  return vec4(mix(src, img, u), u < .55 ? .82 : 1.);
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

// six panels in four arrangements: x, y (top left), width, height
const vec4 LAY[24] = vec4[24](
  vec4(-1.75, 1.15, 3.5, .34), vec4(-1.75, .68, 2.1, 1.75), vec4(.5, .68, 1.25, .8), vec4(.5, -.25, 1.25, .82), vec4(-1.75, -1.2, 1.6, .22), vec4(0., -1.2, 1.75, .22),
  vec4(-1.75, 1.15, .7, 2.57), vec4(-.9, 1.15, 2.65, .95), vec4(-.9, .07, .8, 1.5), vec4(.03, .07, .8, 1.5), vec4(.95, .07, .8, .7), vec4(.95, -.76, .8, .67),
  vec4(-.62, 1.4, 1.24, .22), vec4(-.62, 1.06, 1.24, .95), vec4(-.62, 0., 1.24, .3), vec4(-.62, -.4, 1.24, .3), vec4(-.62, -.8, .56, .55), vec4(.06, -.8, .56, .55),
  vec4(-1.9, .95, 1.15, .85), vec4(-.6, 1.25, 1.2, 1.35), vec4(.75, .95, 1.15, .85), vec4(-1.9, -.05, 1.15, 1.), vec4(-.6, -.25, 1.2, .95), vec4(.75, -.05, 1.15, 1.));
/** Interfaces: one screen that cannot stop improving itself. The cursor is yours. */
vec4 layout_(vec4 q, float r) {
  if (q.w > 2.) { float t = uT * .5; vec3 c = mix(vec3(1.1 * sin(t * 1.3), .7 * cos(t), .55), vec3(uHandle.xy, .55), uHandle.w); return vec4(q.xyz + c, 1.); }
  float pn = floor(q.x), at = uT / 3.6 + pn * .035, i = floor(at), k = clamp((fract(at) - .0) / .3, 0., 1.); k = 1. - pow(1. - k, 4.);
  vec4 A = LAY[int(mod(i, 4.)) * 6 + int(pn)], B = LAY[int(mod(i + 1., 4.)) * 6 + int(pn)], R = mix(A, B, k);
  float over = uHandle.w * step(R.x, uHandle.x) * step(uHandle.x, R.x + R.z) * step(uHandle.y, R.y) * step(R.y - R.w, uHandle.y);
  float z = .12 * pn - .3 + .5 * sin(k * PI) * (.4 + .12 * pn) + .35 * over;
  return vec4(R.x + fract(q.x) / .98 * R.z, R.y - q.y * R.w, z + q.z, max(q.w, .85 * over));
}

/** Naval telemetry: rows of made-up readings roll in like a sea. What stands above the line lights up. */
vec4 signal_(vec4 q, float r) {
  const float R = 56.;
  float row = floor(q.y * R), f = q.y * R - row, s = uT * 1.5, slot = mod(row + s, R), id = row - floor((row + s) / R) * R;
  float z = (slot / R - .5) * 4.4 , x = q.x, k = mod(id, 28.); k = k < 0. ? k + 28. : k;
  float amp = mod(id, 2.) < 1. ? uReads[int(mod(floor(id * .5), 28.))] : 0., x0 = (h1(floor(id) * 3.7) - .5) * 3.6, w = .055 + .05 * h1(id * 9.1);
  float spike = amp * exp(-pow((x - x0) / w, 2.)), hum = .045 * sin(x * 9. + id * 2.1) * sin(x * 3.1 - id) + .022 * sin(x * 31. + id * 5.) + .012 * (h1(floor(x * 60.) + id * 7.) - .5);
  float body = .15 * sin(x * 1.25 + z * .9 + uT * .5) + .10 * sin(z * 1.7 - x * .6 - uT * .8);
  float up = step(uAlarm, amp), lit = up * smoothstep(.12, .3, spike), y = -.72 + body + hum * (1. - .5 * lit) + spike * 1.45;
  float edge = smoothstep(0., .08, slot / R) * (1. - smoothstep(.93, 1., slot / R)) * (1. - smoothstep(1.9, 2.6, abs(x)));
  return vec4(x, y, z, edge < .98 ? edge - 1. : lit > .01 ? lit : -.16 + .3 * max(0., spike) - .3 * step(.5, mod(id, 2.)));
}

/** Aegis: risk: 1,741 days along a vessel. Its wall is the loss the model allowed for; thorns are the losses that went through. */
vec4 vessel(vec4 q, float r) {
  float day = floor(q.x * 1740. + .5); int d = int(day);
  float a0 = texelFetch(uSeries, ivec2(d, int(uRow.x)), 0).r, b0 = texelFetch(uSeries, ivec2(d, int(uRow.y)), 0).r, ret = texelFetch(uSeries, ivec2(d, 18), 0).r;
  float v = mix(b0, a0, uRow.z), sweep = fract(uT * .055), x = (q.x - .5) * 5.4, head = exp(-pow((q.x - sweep) * 46., 2.));
  #define RAD(V) (.13 + 1.55 * (1. - exp(-(V) * .00115)))
  float wall = RAD(-v), loss = RAD(max(0., -ret)), an = q.y * 2. * PI + uT * .12, R, tone;
  if (q.w < .5) { R = wall * (1. + .10 * head + .012 * sin(q.x * 90. - uT * 3.)); tone = -.42 + .95 * head + .22 * smoothstep(.45, 1.1, wall); }
  else {
    an = h1(day * 1.7) * 2. * PI + uT * .12 + (q.y - .5) * .09;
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
  float up = tk < 0. ? 0. : S.r, y = -1. + tier * tier * .95 + up * .026, floor_ = -1. + tier * tier * .95;
  y = mix(floor_, y, q.z) + uJolt * .14 * exp(-pow((tier - (1. - uJolt)) * 7., 2.)) + .012 * sin(tier * 20. - uT * 3.);
  float shock = exp(-pow((tk - 151.) * .16, 2.));
  y += shock * .12;
  float tone = side > 0. ? .97 : .03, dim = q.z < .98 ? -.62 : 0.;
  return vec4(side * sin(an) * R, y, cos(an) * R, tk < 0. ? -.9 : dim < 0. ? (side > 0. ? .97 : -.6) : tone);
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

/** Between projects: the thread itself. Seven strands, one for each, that braid and unbraid along the dates. */
vec4 thread_(vec4 q, float r) {
  float u = q.x, s = q.y, x = (u - .5) * 6.4, knot = abs(sin((u * 7. - .5) * PI)), k = .06 + .46 * knot, tw = u * 9. - uT * .55 + s * 6.28318 / 7.;
  vec2 o = vec2(cos(tw), sin(tw * (mod(s, 2.) < 1. ? 1. : -1.))) * k * (.65 + .35 * sin(uT * .3 + s));
  float a = q.z * 6.28318, w = .018 + .05 * pow(r, 5.);
  float run = exp(-pow((fract(u - uT * .09 - s / 7.) - .5) * 15., 2.));
  vec3 p = vec3(x, .16 * sin(x * .9 + uT * .4) + o.x + cos(a) * w, o.y + sin(a) * w);
  vec3 d = p - uHandle.xyz; d.z = 0.; p += uHandle.w * safeNormalize(d) * .4 * exp(-dot(d, d) * 5.);
  return vec4(p, -.35 + 1.35 * run);
}

/** The same strand of light runs through every project, a knot for each at its date. It keeps still while the scenes change; scrolling draws it along. */
vec4 strand(float r) {
  float h = h1(r * 977.3), g = h1(r * 331.7), a = h1(r * 61.3) * 6.28318, x = (h - .5) * 11., d = .012 + .05 * pow(g, 6.), tone;
  if (g < .34) { float i = floor(h * 7.), here = exp(-pow((i - uStrand.y) * 1.6, 2.)); x = (i - uStrand.y) * 1.75 + cos(a) * (.035 + .06 * here); d = (.035 + .06 * here) * sin(a); tone = .1 + .9 * here;
    return vec4(uUnrig * vec3(x, uStrand.z + .13 * sin(x * .9 + uT * .25) + d, .25 * cos(x * .7 - uT * .2)), tone); }
  tone = -.25 + 1.2 * exp(-pow((fract(h * 2. - uT * .06) - .5) * 13., 2.));
  return vec4(uUnrig * vec3(x, uStrand.z + .13 * sin(x * .9 + uT * .25) + cos(a) * d, .25 * cos(x * .7 - uT * .2) + sin(a) * d), tone);
}

vec4 move(float id, vec4 q, float r) {
  if (id < .5) return q;
  if (id < 1.5) return sand(q, r);
  if (id < 2.5) return flock(q, r);
  if (id < 3.5) return wave(q, r);
  if (id < 4.5) return thrown(q, r);
  if (id < 5.5) return obscura(q, r);
  if (id < 6.5) return plate(q, r);
  if (id < 7.5) return layout_(q, r);
  if (id < 8.5) return signal_(q, r);
  if (id < 9.5) return vessel(q, r);
  if (id < 10.5) return arena(q, r);
  if (id < 11.5) return reader(q, r);
  if (id < 12.5) return thread_(q, r);
  // Aegis: credit: evidence climbs from the filings to the claim it holds up
  float up = exp(-pow((fract(q.y * .42 - uT * .16 + uClimb) - .5) * 7., 2.));
  return vec4(q.x + .012 * sin(uT * 1.3 + q.y * 6.), q.y, q.z + .012 * cos(uT * 1.1 + q.x * 5.), clamp(q.w + .55 * up, 0., 1.));
}
`;
