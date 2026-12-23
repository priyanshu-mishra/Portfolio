/**
 * The thread through Work: one lit line that stays where it is while the scenes change around it. It follows the
 * same curve as the knots in sim/shaders/motion.ts (`strand`), and light runs along it towards the open project.
 */
import * as THREE from 'three';

export function createRibbon(scene: THREE.Scene, uRes: THREE.IUniform) {
  const geo = new THREE.PlaneGeometry(1, 2, 320, 1);
  const U = { uRes, uT: { value: 0 }, uY: { value: -0.95 }, uO: { value: 0 }, uPos: { value: new THREE.Vector3() }, uC: { value: new THREE.Color() }, uPx: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
uniform vec2 uRes; uniform float uT, uY, uPx; uniform vec3 uPos; varying float vX; varying float vV;
vec4 at(float x) { return projectionMatrix * viewMatrix * vec4(uPos + vec3(x, uY + .13 * sin(x * .9 + uT * .25), .25 * cos(x * .7 - uT * .2)), 1.); }
void main() {
  float x = position.x * 11.; vec4 a = at(x), b = at(x + .02); vec2 d = (b.xy / b.w - a.xy / a.w) * uRes; d /= max(length(d), 1e-4);
  a.xy += vec2(-d.y, d.x) * position.y * 9. * uPx / uRes * a.w * 2.; vX = x; vV = position.y; gl_Position = a;
}`,
    fragmentShader: /* glsl */ `
uniform float uT, uO; uniform vec3 uC; varying float vX; varying float vV;
void main() {
  float core = exp(-vV * vV * 60.), halo = exp(-vV * vV * 5.) * .22, near = exp(-vX * vX * .9);
  float run = exp(-pow((fract(abs(vX) * .22 + uT * .11) - .5) * 9., 2.)), done = mix(.32, 1., smoothstep(-.1, .1, -vX));
  float ends = 1. - smoothstep(3.6, 5.5, abs(vX));
  gl_FragColor = vec4(mix(uC, vec3(1.), .35 * core), (core * (.55 + .45 * run) + halo * (.5 + near + run)) * done * ends * uO);
}`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -5; scene.add(mesh);
  return {
    mesh,
    update(on: boolean, dt: number, t: number, rig: THREE.Object3D, color: THREE.Color, dpr: number) {
      U.uO.value += ((on ? 0.9 : 0) - U.uO.value) * Math.min(1, dt * 3.5);
      mesh.visible = U.uO.value > 0.01; if (!mesh.visible) return;
      U.uT.value = t; U.uPos.value.copy(rig.position); U.uC.value.copy(color); U.uPx.value = dpr;
    },
    dispose() { geo.dispose(); mat.dispose(); scene.remove(mesh); },
  };
}
