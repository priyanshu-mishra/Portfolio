/**
 * GLSL chunks shared by the sim body's shaders. Every chunk below is a verbatim copy of text in
 * components/stage/shaders/particles.vert.ts (the classic path); line numbers refer to that file:
 *
 *   NORM      lines 24-25    safeNormalize, safeNormalize2
 *   CURL      lines 35-42    curl (divergence-free potential, two octaves)
 *   ABOUT     lines 59-60    the shell breathes
 *   SWAY      lines 62-64 (+ the sway line only; the per-project terrains moved into the sim target)
 *   SIDE      lines 79-87    ring audio waves
 *   CONTACT   lines 89-94    the ripple along the line (uRipX / uRipAge; splashAt keeps working unchanged)
 *   TONE      line 96        vTone from height and ring radius
 *   DAY       lines 98-100   day/night terminator
 *   INTRO     lines 102-120  the opening sequence, name -> heading. MUST stay identical to classic:
 *                            at uIntro = 1 every particle has ki = 1, so the name and its landing on the
 *                            h1 do not depend on where the simulated body is.
 *   REPEL     lines 123-125  pointer repulsion
 *   GRID      lines 127-129  graticule / far side / night factors
 *   DOF       lines 131-133  depth of field
 *
 * Any later edit to those lines in particles.vert.ts must be mirrored here (and the other way round).
 * Guardrails: every smoothstep has literal edges with edge0 < edge1 (scripts/check-glsl.mjs),
 * no unguarded normalize (use safeNormalize).
 */

export const CHUNK_NORM = /* glsl */ `
vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }
vec2 safeNormalize2(vec2 v) { return v / max(length(v), 1e-4); }
`;

export const CHUNK_CURL = /* glsl */ `
// Curl of the vector potential A = (sin(k y + s), sin(k z + s), sin(k x + s)), two octaves.
// Divergence-free by construction, so the body swirls in flight instead of puffing out.
vec3 curl(vec3 q, float s) {
  vec3 c = -1.7 * vec3(cos(1.7 * q.z + s), cos(1.7 * q.x + 1.3 * s), cos(1.7 * q.y - s));
  vec3 r = q.yzx + 4.1;
  c += -2.6 * vec3(cos(2.9 * r.z - s), cos(2.9 * r.x + s), cos(2.9 * r.y + .7 * s));
  return c * .22;
}
`;

export const CHUNK_ABOUT = /* glsl */ `
  // About: the shell breathes
  pos += w0 * .11 * safeNormalize(a) * sin(uT * .8 + a.y * 3. + a.x * 2.);
`;

export const CHUNK_SWAY = /* glsl */ `
  // Work: idle sway (halved from v3); the project terrains are part of the simulated target
  pos.y += w2 * .04 * sin(pos.x * 3. + uT) * cos(pos.z * 2.5 + uT * .7);
`;

export const CHUNK_SIDE = /* glsl */ `
  // Side quests: bass drives the inner rings, mids and highs the outer rings
  {
    float rr = length(p3.xz);
    float inner = 1. - smoothstep(.2, 1.2, rr);
    float outer = smoothstep(.8, 2.2, rr);
    float hi = smoothstep(1.5, 2.24, rr);
    float drive = inner * uBass + outer * mix(uMid, uHigh, hi);
    pos.y += w3 * (.12 + .3 * uBeat + .55 * drive) * sin(length(pos.xz) * 9. - uT * 2.2);
  }
`;

export const CHUNK_CONTACT = /* glsl */ `
  // Contact: a level horizon; a ripple travels along the line from the pointer
  {
    float dx = abs(p4.x - uRipX);
    float front = exp(-pow(dx - uRipAge * 1.6, 2.) * 6.) * exp(-uRipAge * .9);
    pos.y += w4 * .16 * front * sin(dx * 14. - uRipAge * 10.);
  }
`;

export const CHUNK_TONE = /* glsl */ `
  vTone = w2 * smoothstep(-.35, .55, pos.y) + w3 * smoothstep(.3, 2.1, length(pos.xz));
`;

export const CHUNK_DAY = /* glsl */ `
  // Path: day/night terminator from the real sun position
  float day = smoothstep(-.12, .18, dot(safeNormalize(p1), uSun));
  vTone += w1 * aLand * .55 * day;
`;

export const CHUNK_INTRO = /* glsl */ `
  // opening sequence: the name lives in world space (so the camera's flight is felt), the heading in
  // screen space; both are blended with the body in view space
  vec4 mv = viewMatrix * (modelMatrix * vec4(pos, 1.));
  float ki = 0., introFade = 1.;
  if (uIntro > 0.) {
    ki = clamp(uIntro * 1.5 - aR * .5, 0., 1.);
    ki = ki * ki * (3. - 2. * ki);
    float g = clamp(uGather * 1.6 - aR * .6, 0., 1.);
    g = g * g * (3. - 2. * g);
    vec3 nm = aName + uShimmer * .0035 * vec3(sin(uT * 2.3 + aR * 61.), cos(uT * 1.7 + aR * 47.), 0.);
    vec3 np = mix(aFrom, nm, g) + sin(g * 3.14159) * .3 * curl(aFrom * .8 + aR * 6., uT * .6);
    vec3 nv = (viewMatrix * vec4(np, 1.)).xyz;
    float l = clamp(uLand * 1.03 - aR * .03, 0., 1.);
    l = l * l * (3. - 2. * l);
    vec3 hv = vec3(aHero.x * uNameZ / projectionMatrix[0][0], aHero.y * uNameZ / projectionMatrix[1][1], -uNameZ);
    nv = mix(nv, hv, l) + sin(l * 3.14159) * .02 * curl(nv * 1.4 + aR * 4., uT * .7);
    mv.xyz = mix(mv.xyz, nv, ki) + sin(ki * 3.14159) * .45 * curl(mv.xyz * 1.1 + aR * 5., uT * .5 + aR * 8.);
    introFade = mix(1., .3 + .7 * g, ki); // the scatter is faint; it firms up as it lands in the letters
  }
`;

export const CHUNK_REPEL = /* glsl */ `
  // pointer repulsion; never on the globe, so it cannot tear away from its pins
  vec2 d = gl_Position.xy / gl_Position.w - uPtr; d.x *= uAspect;
  gl_Position.xy += safeNormalize2(d) * vec2(1. / uAspect, 1.) * .16 * exp(-dot(d, d) * 9.) * gl_Position.w * (1. - w1) * (1. - ki) * uRepel;
`;

export const CHUNK_GRID = /* glsl */ `
  float grid = w1 * (1. - aLand);                                       // graticule points are smaller and dimmer than land
  float back = w1 * (1. - smoothstep(-.5, .15, safeNormalize(normalMatrix * safeNormalize(pos)).z)); // far side recedes
  float night = w1 * (1. - day);
`;

export const CHUNK_DOF = /* glsl */ `
  // depth of field: circle of confusion grows away from the focal distance
  float coc = abs(-mv.z - uFocus);
  float blur = uDof * min(coc, 3.) * (1. - ki);
`;
