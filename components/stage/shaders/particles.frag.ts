/** Before the shock front passes a pixel it is night: dots there are stars. Behind it, ink on white. */
export const STAR_GLSL = /* glsl */ `
uniform vec4 uWipe; uniform vec2 uRes; varying float vStar; varying float vHue;
vec4 starlight(vec4 c, float dot_) {
  vec2 p = (gl_FragCoord.xy / uRes * 2. - 1.) * vec2(uRes.x / uRes.y, 1.);
  float night = uWipe.w * smoothstep(-.01, .01, distance(p, uWipe.xy) - uWipe.z);
  vec3 s = mix(vec3(.55, .7, 1.), vec3(1.), smoothstep(0., .6, vHue)); s = mix(s, vec3(1., .72, .45), smoothstep(.8, 1., vHue));
  return mix(c, vec4(s, dot_ * vFade), night);
}
`;

/**
 * Round dots (About, Path, Contact), square data pixels (Work) and hollow rings (Side quests),
 * crossfaded continuously by the world weights so the shape never snaps.
 */
export const particlesFrag = /* glsl */ `
uniform vec3 uColor, uColor2; uniform float uAlpha;
varying float vFade; varying float vTone; varying float vH; varying vec2 vShape;
${STAR_GLSL}
void main() {
  vec2 c = gl_PointCoord - .5;
  float d = length(c);
  float round_ = 1. - smoothstep(.32, .5, d);
  float square = 1. - smoothstep(.3, .36, max(abs(c.x), abs(c.y)));
  float ring = (1. - smoothstep(.44, .5, d)) * smoothstep(.2, .3, d);
  float sq = clamp(vShape.x, 0., 1.), rg = clamp(vShape.y, 0., 1.);
  float a = mix(mix(round_, square, sq), ring, rg);
  if (a < .01) discard;

  // Work: elevation contour bands on the terrain
  float cl = abs(fract(vH * 7.) - .5);
  float band = 1. - smoothstep(.07, .17, cl);
  float tone = clamp(vTone + sq * .25 * band, 0., 1.);
  float contour = 1. - sq * .4 * (1. - band);

  gl_FragColor = starlight(vec4(mix(uColor, uColor2, tone), uAlpha * vFade * a * contour), mix(round_, min(1., 1.5 * exp(-d * d * 24.)), vStar));
}
`;
