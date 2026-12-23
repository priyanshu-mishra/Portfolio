import {
  CHUNK_ABOUT, CHUNK_CONTACT, CHUNK_CURL, CHUNK_DAY, CHUNK_DOF, CHUNK_GRID, CHUNK_INTRO, CHUNK_NORM,
  CHUNK_REPEL, CHUNK_SIDE, CHUNK_SWAY, CHUNK_TONE,
} from './chunks';

/**
 * Render vertex shader of the sim body. Same uniform names as shaders/particles.vert.ts (a superset),
 * but the body position comes from the simulation texture instead of the per-vertex morph. Everything
 * after it (overlays, the intro, repulsion, depth of field, fade) is copied verbatim; see chunks.ts.
 * Extras: density compensation (uDensity = 26000 / n), tier cross-fade, the scan band.
 * `position` is not a position here: it holds the particle's texel centre in the simulation textures.
 */
export const renderVert = /* glsl */ `
attribute float aR; attribute float aLand;
attribute vec2 aHero;
uniform highp sampler2D uPosTex;
uniform vec3 uLive; // breath, sway, sound
uniform float uIntro, uGather, uFlight, uWarp, uNameSize, uLand, uNameZ;
uniform float uP, uT, uSize, uPx, uAspect, uRepel;
uniform float uBeat, uBass, uMid, uHigh;
uniform float uFocus, uDof;
uniform float uRipX, uRipAge;
uniform vec2 uPtr; uniform vec3 uSun;
uniform float uDensity, uDensPow, uSizePow, uBoost, uNameK, uDpr, uSide, uFadeLo, uFadeHi, uFadeK;
uniform vec4 uEv[4]; uniform vec4 uEvT[4]; uniform vec3 uEvAx[4];
uniform vec2 uCamVel; uniform vec4 uHand;
varying float vFade; varying float vTone; varying float vH; varying vec2 vShape; varying vec2 vVel; varying float vEvent; varying float vStar; varying float vHue;
${CHUNK_NORM}
${CHUNK_CURL}
void main() {
  vec2 uv = position.xy;
  vec4 q = texture2D(uPosTex, uv); // w = the form's own tone
  vec3 pos = q.xyz;

  float w0 = 1. - clamp(abs(uP), 0., 1.);
  float w1 = 1. - clamp(abs(uP - 1.), 0., 1.);
  float w2 = 1. - clamp(abs(uP - 2.), 0., 1.);
  float w3 = 1. - clamp(abs(uP - 3.), 0., 1.);
  float w4 = 1. - clamp(abs(uP - 4.), 0., 1.);
${CHUNK_ABOUT}
  if (w1 > 0. && uHand.w > .001) { // the globe's own dots rise with the land under the pointer (globe-surface.ts)
    float ha = acos(clamp(dot(safeNormalize(pos), uHand.xyz), -1., 1.));
    pos *= 1. + w1 * .062 * uHand.w * (exp(-ha * ha * 34.) + .22 * exp(-ha * ha * 9.) * sin(ha * 40. - uT * 4.5));
  }
${CHUNK_SWAY}
${CHUNK_SIDE}
${CHUNK_CONTACT}
${CHUNK_TONE}
${CHUNK_DAY}
  // scan & splash (grammar): sweep along the axis, plus event-only bloom energy (never ambient)
  float scanB = 0., splashB = 0.;
  for (int e = 0; e < 4; e++) {
    if (uEvT[e].z > 1.5 && uEvT[e].z < 2.5) {
      float u = uEvT[e].x / max(uEvT[e].y, 1e-3);
      if (u >= 0. && u <= 1.) {
        float sd = (dot(pos, uEvAx[e]) - mix(-3.4, 3.4, u)) / .3;
        scanB += exp(-sd * sd) * sin(3.14159 * u) * uEv[e].w;
      }
    } else if (uEvT[e].z > -.5 && uEvT[e].z < .5) {
      float age = uEvT[e].x, dur = max(uEvT[e].y, 1e-3);
      if (age >= 0. && age <= dur) {
        vec3 dd = pos - uEv[e].xyz;
        splashB += exp(-age * 3.2) * exp(-dot(dd, dd) * 1.1) * clamp(uEv[e].w, 0., 1.5);
      }
    }
  }
  scanB = min(scanB, 1.);
  splashB = min(splashB, 1.);
  vTone += 1.2 * scanB;
${CHUNK_INTRO}
  gl_Position = projectionMatrix * mv;
${CHUNK_REPEL}
${CHUNK_GRID}
${CHUNK_DOF}
  // density compensation: more, smaller, slightly fainter dots; the intro name keeps its own sizing, scaled for the particles actually drawn (the engine sized it for the capacity)
  float fi = floor(uv.y * uSide) * uSide + floor(uv.x * uSide);
  float cf = (fi >= uFadeLo && fi < uFadeHi) ? uFadeK : 1.;
  vVel = uCamVel * (1. - ki) * (1. - w4) * (1. - vStar) + streak;
  vEvent = clamp(scanB * .9 + splashB * .75, 0., 1.) * (1. - ki);
  float speedStretch = 1. + min(.75, length(vVel) * .75);
  float sz = uSize * uPx / -mv.z * (1. - .45 * grid) * (1. + .35 * blur) * mix(1., uNameSize, ki) * (1. + .5 * scanB);
  sz = min(sz * mix(1., .55 + .9 * vGleam, vStar), 20. * uDpr);
  float ps = mix(max(sz * pow(uDensity, uSizePow * (1. - w4)), uDpr * min(1., 12. * (1. - uDensity))) * speedStretch, sz * uNameK, ki);
  gl_PointSize = mix(ps, max(ps, 1.7 * uDpr), vStar);
  vFade = (1. - smoothstep(3., 11., -mv.z)) * (1. - .62 * grid) * (1. - .8 * back) * (1. - .45 * night) / (1. + .55 * blur);
  // round sprites under about 2 px lose coverage to rasterisation; made up in alpha, never at classic density.
  // The contact line is 1-D and already saturated along its length, so its dots keep their size (its thickness is the picture)
  vFade *= mix(pow(uDensity, uDensPow) * (1. + (1. - uDensity) * uBoost * (1. - .55 * w2 + .6 * w3) * (1. - smoothstep(1., 3., ps))), 1., ki) * cf;
  vFade = mix(vFade, vGleam * clamp((-mv.z - .4) * 1.5, 0., 1.) * cf, vStar);
  vFade *= 1. - clamp(-q.w, 0., 1.) * (1. - vStar) * (1. - ki); // a form may ask for faint dots with a negative tone
  vH = pos.y;
  vShape = vec2(w2, w3);
}
`;
