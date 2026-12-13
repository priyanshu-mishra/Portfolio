/**
 * Round dots (About, Path, Contact), square data pixels (Work) and hollow rings (Side quests),
 * crossfaded continuously by the world weights so the shape never snaps.
 */
export const particlesFrag = /* glsl */ `
uniform vec3 uColor, uColor2; uniform float uAlpha;
varying float vFade; varying float vTone; varying float vH; varying vec2 vShape;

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

  gl_FragColor = vec4(mix(uColor, uColor2, tone), uAlpha * vFade * a * contour);
}
`;
