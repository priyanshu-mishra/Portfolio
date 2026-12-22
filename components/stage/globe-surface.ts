/**
 * The globe under the particle body: a dark ocean that hides the far side, and a second, much denser layer
 * of land dots. When a flight lands, a ring of light runs outward from the city across the land.
 */
import * as THREE from 'three';
import { GLOBE_R, onSphere } from './organism';
import { isLand } from './land';

const oceanVert = /* glsl */ `
varying vec3 vN; varying vec3 vL; varying vec3 vP;
void main() { vL = normal; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }
`;
const oceanFrag = /* glsl */ `
uniform vec3 uSun; uniform float uOpacity;
varying vec3 vN; varying vec3 vL; varying vec3 vP;
vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }
void main() {
  vec3 n = safeNormalize(vN), v = safeNormalize(-vP);
  float f = max(0., dot(n, v)), day = smoothstep(-.25, .5, dot(safeNormalize(vL), uSun));
  vec3 c = mix(vec3(.010, .028, .115), vec3(.022, .075, .27), day) + vec3(.10, .24, .72) * pow(1. - f, 3.5) * (.35 + .65 * day);
  gl_FragColor = vec4(c, uOpacity * smoothstep(0., .08, f));
}
`;
const landVert = /* glsl */ `
attribute float aSeed;
uniform vec3 uCenter, uSun, uAt; uniform float uR, uPx, uPulse, uT, uOpacity;
varying float vA; varying float vHot;
vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }
void main() {
  vec3 n = safeNormalize(position);
  float ang = acos(clamp(dot(n, uAt), -1., 1.)), q = (ang - uPulse * 1.15) / .085;
  float ring = exp(-q * q) * exp(-uPulse * .9) * step(0., uPulse), near = exp(-ang * ang * 26.);
  vec4 mv = modelViewMatrix * vec4(position * (1. + .022 * ring), 1.);
  vec3 vn = safeNormalize(mv.xyz - uCenter);
  float facing = smoothstep(.02, .3, dot(vn, safeNormalize(-uCenter)));
  float day = smoothstep(-.2, .35, dot(n, uSun));
  vHot = clamp(ring + near * .35, 0., 1.);
  vA = uOpacity * facing * (.34 + .4 * day + .22 * aSeed + ring + near * .3);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((.95 + .5 * aSeed + 1.3 * ring) * uPx * 4.4 / max(-mv.z, .5), 1., 6.);
}
`;
const landFrag = /* glsl */ `
varying float vA; varying float vHot;
void main() {
  float a = vA * (1. - smoothstep(.25, .5, length(gl_PointCoord - .5)));
  if (a < .01) discard;
  gl_FragColor = vec4(mix(vec3(.50, .64, 1.), vec3(1., .93, .82), vHot), a);
}
`;

/** Bilinear read of the one-degree mask, so coasts curve instead of stepping. */
function landAt(lat: number, lon: number) {
  const y = lat - 0.5, x = lon - 0.5, y0 = Math.floor(y), x0 = Math.floor(x), fy = y - y0, fx = x - x0;
  const g = (a: number, b: number) => isLand(a + 0.5, b + 0.5);
  return (g(y0, x0) * (1 - fx) + g(y0, x0 + 1) * fx) * (1 - fy) + (g(y0 + 1, x0) * (1 - fx) + g(y0 + 1, x0 + 1) * fx) * fy;
}

export function createGlobeSurface(parent: THREE.Object3D, dense: boolean) {
  const sun = { value: new THREE.Vector3(1, 0, 0) }, opacity = { value: 0 };
  const ocean = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE_R * 0.988, 96, 64),
    new THREE.ShaderMaterial({ uniforms: { uSun: sun, uOpacity: opacity }, vertexShader: oceanVert, fragmentShader: oceanFrag, transparent: true, depthTest: false, depthWrite: false }),
  );
  ocean.renderOrder = -10;

  const pos: number[] = [], seed: number[] = [], M = dense ? 340000 : 110000, GA = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < M; i++) {
    const lat = (Math.asin(1 - ((i + 0.5) / M) * 2) * 180) / Math.PI, lon = (((i * GA * 180) / Math.PI) % 360) - 180;
    if (landAt(lat, lon) > 0.5) { pos.push(...onSphere(lat, lon, GLOBE_R * 0.999)); seed.push(Math.random()); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  const U = { uSun: sun, uOpacity: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector3(0, 0, 1) }, uR: { value: GLOBE_R }, uPx: { value: 1 }, uPulse: { value: -1 }, uT: { value: 0 } };
  const land = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: landVert, fragmentShader: landFrag, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  land.frustumCulled = false; land.renderOrder = -9;
  parent.add(ocean, land);

  return {
    /** Start the ring at a place. */
    pulse(lat: number, lon: number) { U.uAt.value.set(...onSphere(lat, lon, 1)); U.uPulse.value = 0; },
    update(vis: number, dt: number, sunDir: THREE.Vector3, centerView: THREE.Vector3, px: number) {
      sun.value.copy(sunDir); opacity.value = vis; U.uOpacity.value = vis;
      U.uCenter.value.copy(centerView); U.uPx.value = px;
      if (U.uPulse.value >= 0) { U.uPulse.value += dt; if (U.uPulse.value > 5) U.uPulse.value = -1; }
    },
    dispose() { ocean.geometry.dispose(); (ocean.material as THREE.Material).dispose(); geo.dispose(); (land.material as THREE.Material).dispose(); parent.remove(ocean, land); },
  };
}
