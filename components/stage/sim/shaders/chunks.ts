/**
 * GLSL chunks shared by the sim body's shaders. Every chunk below is a verbatim copy of text in
 * components/stage/shaders/particles.vert.ts (the classic path); line numbers refer to that file:
 *
 *   NORM      lines 24-25    safeNormalize, safeNormalize2
 *   CURL      lines 35-42    curl (divergence-free potential, two octaves)
 *   ABOUT     lines 59-60    the body breathes
 *   SWAY      lines 62-64 (+ the sway line only; the per-project terrains moved into the sim target)
 *   SIDE      lines 79-87    ring audio waves
 *   CONTACT   lines 89-94    the ripple along the line (uRipX / uRipAge; splashAt keeps working unchanged)
 *   TONE      each form carries its own tone, blended by the simulation (position.w)
 *   DAY       lines 98-100   day/night terminator
 *   INTRO     the opening sequence; the classic shader imports this chunk, so there is one copy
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
  // About: the body breathes
  pos += w0 * uLive.x * safeNormalize(pos) * sin(uT * .8 + pos.y * 3. + pos.x * 2.);
`;

export const CHUNK_SWAY = /* glsl */ `
  // Work: idle sway (halved from v3); the project terrains are part of the simulated target
  pos.y += w2 * uLive.y * sin(pos.x * 3. + uT) * cos(pos.z * 2.5 + uT * .7);
`;

export const CHUNK_SIDE = /* glsl */ `
  // Side quests: bass drives the inner rings, mids and highs the outer rings
  {
    float rr = length(pos.xz);
    float inner = 1. - smoothstep(.2, 1.2, rr);
    float outer = smoothstep(.8, 2.2, rr);
    float hi = smoothstep(1.5, 2.24, rr);
    float drive = inner * uBass + outer * mix(uMid, uHigh, hi);
    pos.y += w3 * uLive.z * (.12 + .3 * uBeat + .55 * drive) * sin(length(pos.xz) * 9. - uT * 2.2);
  }
`;

export const CHUNK_CONTACT = /* glsl */ `
  // Contact: a level horizon; a ripple travels along the line from the pointer
  {
    float dx = abs(pos.x - uRipX);
    float front = exp(-pow(dx - uRipAge * 1.6, 2.) * 6.) * exp(-uRipAge * .9);
    pos.y += w4 * .16 * front * sin(dx * 14. - uRipAge * 10.);
  }
`;

export const CHUNK_TONE = /* glsl */ `
  vTone = max(q.w, 0.) * (1. - w1);
`;

export const CHUNK_DAY = /* glsl */ `
  // Path: day/night terminator from the real sun position
  float day = smoothstep(-.12, .18, dot(safeNormalize(pos), uSun));
  vTone += w1 * aLand * .55 * day;
`;

export const CHUNK_INTRO = /* glsl */ `
  // opening sequence, in view space: a flight through a field of stars into a spiral of dust (uFlight is the
  // distance covered, uWarp the speed), then every dot finds its place in the page's shape (uGather) and a
  // third of them cross to the page heading's letters (uLand); uIntro lets the letters go.
  vec4 mv = viewMatrix * (modelMatrix * vec4(pos, 1.));
  float ki = 0., vGleam = 1.; vStar = 0.; vHue = 0.; vec2 streak = vec2(0.);
  if (uIntro > 0.) {
    vec3 h = fract(sin((aR + .137) * vec3(1269.5, 3113.7, 7491.3)) * vec3(43758.55, 22578.15, 19642.35));
    vec3 g = fract(h * vec3(91.7, 57.3, 73.9)); // independent of where the star sits
    vec3 v0;
    if (g.y < .5) {
      float u = pow(h.x, .8), r = .12 + 7. * u, arm = floor(h.y * 2.) * 3.14159;
      float a = arm + 2.6 * log(r + .4) + (g.z + h.z - 1.) * (1.5 - .8 * u) - uT * .7 / (r + .8);
      float thick = .75 * exp(-r * 1.1) + .09;
      vec3 d = vec3(r * cos(a), (g.x + fract(h.y * 2.) - 1.) * thick, r * sin(a));
      float ti = 1.02 - uFlight * .012, ct = cos(ti), st = sin(ti);
      d = vec3(d.x, d.y * ct - d.z * st, d.y * st + d.z * ct); d.xy = mat2(.94, .34, -.34, .94) * d.xy;
      v0 = d + vec3(0., 0., uFlight - 37.);
      vHue = mix(.98, .04, smoothstep(.02, .34, u + (g.x - .5) * .22));
      vGleam = mix(.34, 1.25, pow(g.z, 3.)) * (1. - .4 * u);
    } else {
      float dep = mod(h.z * 46. - uFlight * 1.3, 46.);
      v0 = vec3((h.xy * 2. - 1.) * vec2(11. * max(uAspect, 1.), 11.), -dep);
      vHue = g.x; vGleam = mix(.42, 1.35, pow(g.z, 4.)) * (1. - smoothstep(34., 46., dep));
      streak = safeNormalize2(vec2(v0.x, -v0.y)) * uWarp * min(1.7, 10. / max(dep, .5));
    }
    v0.xy += projectionMatrix[2].xy * -v0.z / vec2(projectionMatrix[0][0], projectionMatrix[1][1]); // dead ahead, whatever the view is shifted by
    float l = clamp(uGather * 1.6 - h.z * .6, 0., 1.); l = l * l * l * (l * (l * 6. - 15.) + 10.);
    float nm = step(g.x, .34), b = clamp(uLand * 1.5 - h.y * .5, 0., 1.), off = clamp(uIntro * 1.5 - aR * .5, 0., 1.);
    b = nm * b * b * b * (b * (b * 6. - 15.) + 10.) * off * off * (3. - 2. * off);
    vec3 hv = vec3((aHero.x + projectionMatrix[2][0]) * uNameZ / projectionMatrix[0][0], (aHero.y + projectionMatrix[2][1]) * uNameZ / projectionMatrix[1][1], -uNameZ);
    vec3 home = mix(mv.xyz, hv, b) + sin(b * 3.14159) * .35 * curl(mv.xyz + aR * 5., uT * .5);
    mv.xyz = mix(v0, home, l) + sin(l * 3.14159) * .8 * curl(v0 * .3 + aR * 3., uT * .4);
    ki = b * l; vStar = 1. - l; vGleam = mix(1., vGleam, vStar); streak *= vStar;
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
