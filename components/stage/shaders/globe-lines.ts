/**
 * Route arcs (solid, drawn progressively) and orbit arcs (dashed, from the parent).
 * Both fade with a view-space hemisphere term so nothing shines through the Earth.
 * Arcs are lifted above the surface, so the occlusion limit depends on each vertex's radius.
 */
const hemisphere = /* glsl */ `
uniform vec3 uCenter;   // globe centre in view space
uniform float uR;       // globe radius in view units
float hemisphere(vec3 mvPos) {
  vec3 rel = mvPos - uCenter;
  float r = max(length(rel), 1e-4);
  vec3 n = rel / r;
  vec3 toCam = -uCenter / max(length(uCenter), 1e-4);
  float facing = dot(n, toCam);
  float lim = -sqrt(max(0., 1. - (uR * uR) / (r * r)));
  return smoothstep(lim - .02, lim + .12, facing);
}
`;

export const routeVert = /* glsl */ `
attribute float aLeg;       // leg index + fraction along the leg
uniform float uDraw;        // how many legs are drawn
varying float vA;
${hemisphere}
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  float drawn = 1. - smoothstep(uDraw, uDraw + .03, aLeg);
  vA = hemisphere(mv.xyz) * drawn;
  gl_Position = projectionMatrix * mv;
}
`;

export const orbitVert = /* glsl */ `
attribute float aOrbit;     // index into PLACES of the orbit this arc leads to
attribute float aDist;      // 0..1 along the arc
uniform float uActive;
varying float vA; varying float vDist;
${hemisphere}
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  float on = 1. - step(.5, abs(aOrbit - uActive));
  vA = hemisphere(mv.xyz) * mix(.38, 1., on);
  vDist = aDist;
  gl_Position = projectionMatrix * mv;
}
`;

export const lineFrag = /* glsl */ `
uniform vec3 uColor; uniform float uOpacity;
varying float vA;
void main() {
  if (vA < .005) discard;
  gl_FragColor = vec4(uColor, uOpacity * vA);
}
`;

export const dashedFrag = /* glsl */ `
uniform vec3 uColor; uniform float uOpacity;
varying float vA; varying float vDist;
void main() {
  if (fract(vDist * 22.) > .55 || vA < .005) discard;
  gl_FragColor = vec4(uColor, uOpacity * vA);
}
`;
