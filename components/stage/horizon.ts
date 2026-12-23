/**
 * The line between two sections. Each section has its own colours; this draws the one below rising over the one
 * above as a curved edge that is locked to the scroll, with the light of that hour along it: dusk going into the
 * Path, embers into Work, dawn into Side, plain daylight into Contact. The dots use the same edge (EDGE_GLSL), so a
 * dot is ink above it and light below it. Text never crosses: the edge is the section's own boundary.
 */
import * as THREE from 'three';

/** uEdge: height of the edge at the centre (0 bottom, 1 top), its bow, 1 when on, page aspect. */
export const EDGE_GLSL = /* glsl */ `
uniform vec4 uEdge; uniform float uEdgeT;
float under(vec2 s) { float x = (s.x - .5) * 2.; return uEdge.x - uEdge.y * x * x + .006 * sin(s.x * 9. + uEdgeT * .5) + .004 * sin(s.x * 23. - uEdgeT * .8) - s.y; }
`;
const vert = /* glsl */ `void main() { gl_Position = vec4(position.xy, 1., 1.); }`;
const frag = /* glsl */ `
uniform vec3 uA, uB; uniform vec2 uRes; uniform float uHour;
${EDGE_GLSL}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
void main() {
  vec2 s = gl_FragCoord.xy / uRes; float d = under(s), px = 1. / uRes.y;
  float haze = noise(vec2(s.x * uEdge.w * 3. + uEdgeT * .05, d * 9.)) * .6 + noise(vec2(s.x * uEdge.w * 9. - uEdgeT * .08, d * 22.)) * .4;
  vec3 c = uB, up = uA;
  float t = max(d, 0.), g = max(-d, 0.);
  if (uHour < 1.5) { // dusk: straw, orange, rose, violet, then night with stars
    float k = t * (1. + .5 * (haze - .5));
    vec3 sky = mix(vec3(1., .90, .70), vec3(1., .60, .26), smoothstep(0., .035, k));
    sky = mix(sky, vec3(.86, .27, .30), smoothstep(.025, .085, k)); sky = mix(sky, vec3(.36, .16, .44), smoothstep(.07, .155, k));
    sky = mix(sky, vec3(.07, .09, .26), smoothstep(.13, .25, k)); c = mix(sky, uB, smoothstep(.20, .42, k));
    vec2 q = s * uRes / 3.; float st = step(.9985, hash(floor(q))); c += st * vec3(.7, .8, 1.) * smoothstep(.16, .4, k) * (.5 + .5 * sin(uEdgeT * 2. + hash(floor(q) + 3.) * 40.)) * .8;
    up = mix(uA, vec3(1., .93, .84), exp(-g * 11.) * .75);
  } else if (uHour < 2.5) c = uB + vec3(.95, .36, .16) * exp(-t * 34.) * .55 + vec3(.40, .12, .10) * exp(-t * 9.) * (.25 + .4 * haze);
  else if (uHour < 3.5) { c = mix(vec3(1., .80, .52), uB, smoothstep(0., .16, t)); up = uA + vec3(.95, .42, .22) * exp(-g * 15.) * (.35 + .4 * haze) + vec3(.35, .10, .24) * exp(-g * 5.) * .5; }
  else { c = mix(vec3(1., .98, .93), uB, smoothstep(0., .1, t)); up = mix(uA, vec3(1., .94, .86), exp(-g * 14.) * .5); }
  float k = smoothstep(0., 1., clamp(d / (px * 1.6) + .5, 0., 1.));
  c = mix(up, c, k) + (hash(gl_FragCoord.xy) - .5) / 200.;
  gl_FragColor = vec4(c, 1.);
}
`;

export interface Edge { on: boolean; y: number; bow: number; hour: number }

export function createHorizon(scene: THREE.Scene, shared: { uRes: THREE.IUniform; uEdge: THREE.IUniform; uEdgeT: THREE.IUniform }) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const U = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uHour: { value: 1 }, uRes: shared.uRes, uEdge: shared.uEdge, uEdgeT: shared.uEdgeT };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -30; mesh.visible = false; scene.add(mesh);
  // any CSS colour to its sRGB bytes, by painting one pixel with it
  const c2 = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const read = (el: Element, to: THREE.Color) => { if (!c2) return; c2.fillStyle = getComputedStyle(el).getPropertyValue('--bg').trim() || '#fff'; c2.fillRect(0, 0, 1, 1); const p = c2.getImageData(0, 0, 1, 1).data; to.setRGB(p[0] / 255, p[1] / 255, p[2] / 255); };
  let at = -1, last = 0, sections: HTMLElement[] = [];
  return {
    mesh,
    /** Finds the boundary on screen, if any. Returns its number (1 is About to Path) or 0. */
    update(t: number, width: number, height: number, active: boolean): number {
      if (!sections.length || !sections[0].isConnected) sections = [...document.querySelectorAll<HTMLElement>('main section[data-stage]')];
      let hit = 0, top = 0; const bow = 0.12;
      if (active) for (let i = 1; i < sections.length; i++) { const y = sections[i].getBoundingClientRect().top / height; if (y < 1.02 && y > -bow - 0.02) { hit = i; top = y; } }
      const E = shared.uEdge.value as THREE.Vector4; E.set(1 - top, bow, hit ? 1 : 0, width / height); shared.uEdgeT.value = t;
      mesh.visible = hit > 0;
      if (hit && (hit !== at || t - last > 0.15)) { last = t; read(sections[hit - 1], U.uA.value); read(sections[hit], U.uB.value); U.uHour.value = hit; }
      if ((hit > 0) !== (at > 0)) document.body.classList.toggle('dusk', hit > 0);
      at = hit; return hit;
    },
    dispose() { geo.dispose(); mat.dispose(); scene.remove(mesh); document.body.classList.remove('dusk'); },
  };
}
