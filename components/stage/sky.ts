/**
 * The night the site starts in. A full-screen quad behind the dots: deep space with a faint nebula and a
 * core that brightens as everything falls into it. When it bursts, a shock front opens from the centre and
 * the page's own white shows through behind it. Drawn only while the opening runs.
 */
import * as THREE from 'three';

const vert = /* glsl */ `void main() { gl_Position = vec4(position.xy, 1., 1.); }`;
const frag = /* glsl */ `
uniform vec4 uWipe; uniform vec2 uRes; uniform float uT, uCollapse, uBlast;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
void main() {
  vec2 p = (gl_FragCoord.xy / uRes * 2. - 1.) * vec2(uRes.x / uRes.y, 1.) - uWipe.xy;
  float d = length(p), an = atan(p.y, p.x), k = uCollapse * uCollapse;
  // space: two dusty bands, pulled inward as the collapse begins
  vec2 w = p * (1. + k * 1.6 * exp(-d * 1.5)); float sw = k * 1.8 * exp(-d * 2.); w = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * w;
  float dust = fbm(w * 1.3 + vec2(uT * .02, 3.)), lane = exp(-pow(dot(w, vec2(-.42, .91)) + (dust - .5) * .9, 2.) * 3.);
  vec3 c = vec3(.006, .008, .016) + vec3(.10, .15, .34) * lane * dust * dust * 1.3 + vec3(.32, .12, .09) * lane * pow(fbm(w * 2.6 + 11.), 4.) * 2.2;
  c *= 1. - .75 * k;
  // the core
  float core = k * (.0032 / (d * d + .0009)) * .35 + k * exp(-abs(p.y) * 160.) * exp(-d * 5.) * .8;
  c += vec3(.75, .87, 1.) * core * step(uBlast, 0.);
  float a = 1.;
  if (uBlast >= 0.) {
    // the front: a ragged, cooling shell; ahead of it a compressed glow, behind it the page
    float rag = (fbm(vec2(an * 2.4, uBlast * 1.6)) - .5) * .10 * exp(-uBlast * 1.2) * smoothstep(0., .6, uWipe.z);
    float q = d - uWipe.z - rag;
    c += vec3(.55, .74, 1.) * exp(-max(q, 0.) * 7.) * 1.1 * exp(-uBlast * 1.1) + vec3(1.) * exp(-max(q, 0.) * 34.);
    float inside = 1. - smoothstep(-.012, .012, q);
    float heat = exp(min(q, 0.) * 6.5) * exp(-uBlast * 1.5), rays = .55 + .45 * noise(vec2(an * 22., uBlast * 2.));
    vec3 ember = mix(vec3(1., .42, .18), vec3(1., .86, .62), clamp(1. + q * 3.5, 0., 1.));
    c = mix(c, ember, inside); a = mix(1., clamp(heat * rays, 0., 1.) * .9, inside);
  }
  c += (hash(gl_FragCoord.xy + uT) - .5) / 128.;
  gl_FragColor = vec4(c, a);
}
`;

export function createSky(scene: THREE.Scene, shared: { uWipe: THREE.IUniform; uRes: THREE.IUniform; uCollapse: THREE.IUniform; uBlast: THREE.IUniform; uT: THREE.IUniform }) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({ uniforms: { uWipe: shared.uWipe, uRes: shared.uRes, uCollapse: shared.uCollapse, uBlast: shared.uBlast, uT: shared.uT }, vertexShader: vert, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -20; mesh.visible = false;
  scene.add(mesh);
  return { mesh, dispose() { geo.dispose(); mat.dispose(); scene.remove(mesh); } };
}
