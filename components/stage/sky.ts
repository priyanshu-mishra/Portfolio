/**
 * The night the site starts in. A full-screen quad behind the dots: deep space whose dust drifts outward as
 * the camera flies in. At the end a light opens from the network's centre and the page's own white shows
 * through behind it. Drawn only while the opening runs.
 */
import * as THREE from 'three';

const vert = /* glsl */ `void main() { gl_Position = vec4(position.xy, 1., 1.); }`;
const frag = /* glsl */ `
uniform vec4 uWipe; uniform vec2 uRes; uniform float uT, uFlight, uGather, uTan;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
void main() {
  vec2 q = (gl_FragCoord.xy / uRes * 2. - 1.) * vec2(uRes.x / uRes.y, 1.), p = q - uWipe.xy;
  // two layers of dust, the near one opening faster than the far one
  float fly = uFlight / 37.;
  vec2 a = q / (1. + fly * .55), b = q / (1. + fly * 2.2) + 4.;
  float dust = fbm(a * 1.5 + vec2(uT * .012, 3.)), veil = fbm(b * 2.1 - vec2(uT * .02, 0.) + dust);
  float lane = exp(-pow(dot(a, vec2(-.36, .93)) + (dust - .5) * 1.1, 2.) * 2.6);
  vec3 c = vec3(.004, .006, .013) + vec3(.055, .095, .24) * lane * dust * dust * 1.5 + vec3(.26, .10, .13) * lane * pow(veil, 3.) * 1.15;
  // the spiral itself: where this pixel's ray crosses the disc of dust (same tilt and winding as the dots, chunks.ts)
  float left = 37. - uFlight, ti = 1.02 - uFlight * .012, ct = cos(ti), st = sin(ti);
  vec3 rd = vec3(q * uTan, -1.), n = vec3(-.34 * ct, .94 * ct, st);
  float dn = dot(rd, n), t = -left * n.z / (abs(dn) < .02 ? .02 : dn);
  if (t > 0.) {
    vec3 h = rd * t + vec3(0., 0., left);
    float y1 = -.34 * h.x + .94 * h.y; vec2 g = vec2(.94 * h.x + .34 * h.y, -y1 * st + h.z * ct);
    float r = length(g), wind = atan(g.y, g.x + 1e-5) - 2.6 * log(r + .4) + uT * .7 / (r + .8);
    float arm = pow(.5 + .5 * cos(2. * wind), 2.2), cloud = fbm(g * 1.7 + 9.), far = smoothstep(3., 13., left) * (1. - uGather);
    c += far * (vec3(.30, .44, 1.) * arm * exp(-r * .5) * (.25 + 1.1 * cloud) * .62 + vec3(1., .74, .5) * (exp(-r * 1.9) * 1.15 + arm * exp(-r * 1.1) * .22));
  }
  c += vec3(.5, .55, .8) * exp(-dot(q, q) * 1.8) * .10 * fly * (1. - uGather);
  c *= 1. - .35 * uGather; c *= 1. - .28 * dot(q, q) / (1. + dot(q, q));
  float alpha = 1.;
  if (uWipe.z > 0.) {
    float d = length(p), rag = (fbm(vec2(atan(p.y, p.x) * 1.6, uT * .8)) - .5) * .05 * smoothstep(0., .5, uWipe.z);
    float e = d - uWipe.z - rag;
    c += vec3(.62, .76, 1.) * exp(-max(e, 0.) * 4.5) * .6 + vec3(1., .96, .9) * exp(-max(e, 0.) * 26.);
    float inside = 1. - smoothstep(-.02, .004, e);
    c = mix(c, vec3(1., .985, .96), inside); alpha = mix(1., exp(min(e, 0.) * 9.), inside);
  }
  c += (hash(gl_FragCoord.xy + uT) - .5) / 128.;
  gl_FragColor = vec4(c, alpha);
}
`;

export function createSky(scene: THREE.Scene, shared: { uWipe: THREE.IUniform; uRes: THREE.IUniform; uFlight: THREE.IUniform; uGather: THREE.IUniform; uT: THREE.IUniform }) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({ uniforms: { uWipe: shared.uWipe, uRes: shared.uRes, uFlight: shared.uFlight, uGather: shared.uGather, uTan: { value: 0.3443 }, uT: shared.uT }, vertexShader: vert, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -20; mesh.visible = false;
  scene.add(mesh);
  return { mesh, setFov(deg: number) { mat.uniforms.uTan.value = Math.tan((deg * Math.PI) / 360); }, dispose() { geo.dispose(); mat.dispose(); scene.remove(mesh); } };
}
