import { STAR_GLSL } from '../../shaders/particles.frag';

/**
 * Sim body fragment shader: matches classic particles.frag.ts identically at rest,
 * adding shutter motion-blur stretch along vVel and event-only bloom on scan/splash (Phase 3 P5).
 * Guardrails: every smoothstep has literal edge0 < edge1; no unguarded normalize.
 */
export const renderFrag = /* glsl */ `
uniform vec3 uColor, uColor2; uniform float uAlpha, uBand;
varying float vFade; varying float vTone; varying float vH; varying vec2 vShape;
varying vec2 vVel; varying float vEvent;
${STAR_GLSL}
void main() {
  vec2 c = gl_PointCoord - .5;
  float vLen = length(vVel);
  if (vLen > .02) {
    vec2 dir = vVel / vLen;
    c -= dir * dot(c, dir) * min(.52, vLen * .45);
    c *= 1. + vStar * min(.95, vLen * .8); // a passing star is a thin streak, whole inside its sprite
  }
  float d = length(c);
  float round_ = 1. - smoothstep(.32, .5, d);
  float square = 1. - smoothstep(.3, .36, max(abs(c.x), abs(c.y)));
  float ring = (1. - smoothstep(.44, .5, d)) * smoothstep(.2, .3, d);
  float sq = clamp(vShape.x, 0., 1.), rg = clamp(vShape.y, 0., 1.);
  float a = mix(mix(round_, square, sq), ring, rg);
  if (a < .01) discard;

  // Work: elevation contour bands, on the resting terrain only (uBand); data forms carry their own tone
  float cl = abs(fract(vH * 7.) - .5);
  float band = mix(1., 1. - smoothstep(.07, .17, cl), uBand);
  float tone = clamp(vTone + sq * .25 * band * uBand + vEvent * .35, 0., 1.);
  float contour = 1. - sq * .4 * (1. - band);
  float b = side_(); vec3 col = mix(mix(uColor, uColor2, tone), mix(uColorB, uColorB2, tone), b);
  col += col * (.45 * vEvent);

  gl_FragColor = ink(starlight(vec4(col, mix(uAlpha, uAlphaB, b) * vFade * a * contour * (1. + .25 * vEvent)), mix(round_, min(1., 1.5 * exp(-d * d * 24.)), vStar)), mix(uAdd, uAddB, b));
}
`;
