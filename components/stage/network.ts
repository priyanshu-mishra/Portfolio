/**
 * The fine half of the hero's network: hairlines with a pulse running along them, a solid centre in every
 * node, and the page's own links (components/hub/NetworkMap.tsx) kept beside their nodes. The dots around
 * them are the particle body (forms.ts, `network`), which reads the same layout.
 */
import * as THREE from 'three';
import { EDGES, NODES, NODE_R, WEB, edgePoint, netLayout } from '@/content/network';
import { live } from './bridge';

const SEG = 22;
/** Outside the opening's light it is night: white lines. Inside it, ink. */
const NIGHT = 'uniform vec4 uWipe; uniform vec2 uRes; float night() { vec2 p = (gl_FragCoord.xy / uRes * 2. - 1.) * vec2(uRes.x / uRes.y, 1.); return uWipe.w * smoothstep(-.01, .01, distance(p, uWipe.xy) - uWipe.z); }';

export function createNetwork(rig: THREE.Group, shared: { uWipe: THREE.IUniform; uRes: THREE.IUniform; uT: THREE.IUniform; uPx: THREE.IUniform }) {
  const L = netLayout(), E = EDGES.length, N = NODES.length;
  const pos = new Float32Array(E * SEG * 6), along = new Float32Array(E * SEG * 4), hotE = new Float32Array(E * SEG * 2);
  for (let e = 0; e < E; e++) for (let s = 0; s < SEG; s++) for (let q = 0; q < 2; q++) {
    const k = (e * SEG + s) * 2 + q, u = (s + q) / SEG;
    pos.set(edgePoint(e, u, L), k * 3); along[k * 2] = u; along[k * 2 + 1] = (e * 0.61803) % 1;
  }
  const U = { ...shared, uO: { value: 0 }, uDraw: { value: 1 }, uDim: { value: 0 } };
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lines.setAttribute('aU', new THREE.BufferAttribute(along, 2)); lines.setAttribute('aHot', new THREE.BufferAttribute(hotE, 1));
  const lineMat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'attribute vec2 aU; attribute float aHot; varying vec2 vU; varying float vHot, vD; void main(){ vU = aU; vHot = aHot; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NIGHT} uniform float uO, uT, uDraw, uDim; varying vec2 vU; varying float vHot, vD;
      void main(){
        if (vU.x > clamp(uDraw * 1.7 - vU.y * .7, 0., 1.)) discard;
        float n = night(), run = fract(uT * (.09 + .07 * vU.y) + vU.y * 7.) * 1.6 - .3, pulse = exp(-pow((vU.x - run) * 13., 2.));
        float a = mix(.34, .10, uDim) + .5 * pulse * (1. - uDim) + .8 * vHot;
        vec3 ink = mix(vec3(.05, .05, .07), vec3(.82, .23, .11), max(vHot, pulse * .85));
        gl_FragColor = vec4(mix(ink, vec3(.72, .84, 1.), n), a * uO * mix(1., 1.3, n) * (1. - .55 * smoothstep(5.2, 8., vD)));
      }` });
  const lineMesh = new THREE.LineSegments(lines, lineMat); lineMesh.frustumCulled = false; lineMesh.renderOrder = 2;

  const webGeo = new THREE.BufferGeometry().setFromPoints(WEB.links.flatMap(([a, b]) => [new THREE.Vector3(...WEB.pts[a]), new THREE.Vector3(...WEB.pts[b])]));
  const webMat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NIGHT} uniform float uO, uDraw, uDim; varying float vD; void main(){ float n = night(); gl_FragColor = vec4(mix(vec3(.05, .05, .07), vec3(.6, .74, 1.), n), uO * mix(.10, .24, n) * clamp(uDraw * 1.6 - .5, 0., 1.) * (1. - .5 * uDim) * (1. - .75 * smoothstep(4.6, 8., vD))); }` });
  const webMesh = new THREE.LineSegments(webGeo, webMat); webMesh.frustumCulled = false; webMesh.renderOrder = 1;

  const hotN = new Float32Array(N), size = new Float32Array(NODES.map((k) => NODE_R[k.kind] * 0.62)), red = new Float32Array(NODES.map((k) => (k.kind === 'me' || k.kind === 'thread' ? 1 : 0)));
  const nodes = new THREE.BufferGeometry();
  nodes.setAttribute('position', new THREE.BufferAttribute(L.slice(), 3)); nodes.setAttribute('aS', new THREE.BufferAttribute(size, 1)); nodes.setAttribute('aRed', new THREE.BufferAttribute(red, 1)); nodes.setAttribute('aHot', new THREE.BufferAttribute(hotN, 1));
  const nodeMat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'attribute float aS, aRed, aHot; uniform float uPx; varying float vRed, vHot, vD; void main(){ vRed = aRed; vHot = aHot; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; gl_PointSize = aS * (1. + .9 * aHot) * 2600. * uPx / vD; }',
    fragmentShader: `${NIGHT} uniform float uO, uDraw, uDim; varying float vRed, vHot, vD;
      void main(){
        float d = length(gl_PointCoord - .5) * 2., w = fwidth(d) + .001, n = night();
        float a = 1. - clamp((d - .46) / w + .5, 0., 1.), ring = (1. - clamp(abs(d - .84) / w - .4, 0., 1.)) * vHot;
        vec3 ink = mix(vec3(.05, .05, .07), vec3(.82, .23, .11), max(vRed, vHot));
        gl_FragColor = vec4(mix(ink, vec3(1.), n), max(a, ring) * uO * clamp(uDraw * 2., 0., 1.) * mix(1., .35 + .65 * vHot, uDim) * (1. - .4 * smoothstep(5.2, 8., vD)));
      }` });
  const nodeMesh = new THREE.Points(nodes, nodeMat); nodeMesh.frustumCulled = false; nodeMesh.renderOrder = 3;
  const root = new THREE.Group(); root.add(webMesh, lineMesh, nodeMesh); root.visible = false; rig.add(root);

  // ── the page's links ──
  let els: (HTMLElement | null)[] = [], wide: number[] = [], host: HTMLElement | null = null, text: Element | null = null, copy = { left: 0, right: -1, top: 0, bottom: -1 }, hover = -1, lastHover = -2;
  const near = EDGES.reduce<number[][]>((a, [i, j]) => { a[i].push(j); a[j].push(i); return a; }, NODES.map(() => []));
  const over = (e: Event) => { const n = (e.target as Element).closest<HTMLElement>('[data-node]'); hover = n ? Number(n.dataset.node) : -1; };
  const out = () => { hover = -1; };
  const bind = () => {
    const h = document.querySelector<HTMLElement>('.net');
    if (h === host) return;
    host = h; text = document.querySelector('.hero > .col'); els = NODES.map((_, i) => h?.querySelector<HTMLElement>(`[data-node="${i}"]`) ?? null); wide = els.map((e) => e?.offsetWidth ?? 0);
    h?.addEventListener('pointerover', over); h?.addEventListener('focusin', over); h?.addEventListener('pointerleave', out); h?.addEventListener('focusout', out);
  };
  const p = new THREE.Vector3(), shown = new Float32Array(N), sx = new Float32Array(N), sy = new Float32Array(N), sd = new Float32Array(N), free = new Uint8Array(N).fill(1), flip = new Uint8Array(N);
  // names are placed in order of rank; one that would touch a name already placed waits
  const RANK: Record<string, number> = { me: 9, thread: 0, project: 1, toy: 2, place: 3, room: 4, trip: 5 }, order = NODES.map((_, i) => i).sort((a, b) => RANK[NODES[a].kind] - RANK[NODES[b].kind]);
  const always = (i: number) => { const k = NODES[i].kind; return live.wide ? k === 'thread' || k === 'project' || k === 'toy' : k === 'thread'; };

  /** Whether name i, on its current side, clears every name already placed. */
  const fits = (i: number, q: number) => {
    const x0 = sx[i] - (flip[i] ? wide[i] : 0), pad = free[i] ? 0 : 7;
    if (x0 < copy.right + pad && x0 + wide[i] > copy.left && sy[i] > copy.top - 12 && sy[i] < copy.bottom + 12) return false; // never on the introduction
    for (let r = 0; r < q; r++) { const j = order[r]; if (!free[j]) continue; const y0 = sx[j] - (flip[j] ? wide[j] : 0); if (Math.abs(sy[i] - sy[j]) < 19 + pad && x0 < y0 + wide[j] + pad && y0 < x0 + wide[i] + pad) return false; }
    return true;
  };

  return {
    /** Where the centre node is on screen, for the opening's light. */
    centre(camera: THREE.Camera) { root.updateWorldMatrix(true, false); return p.set(L[0], L[1], L[2]).applyMatrix4(root.matrixWorld).project(camera); },
    update(vis: number, draw: number, labels: number, real: number, camera: THREE.Camera, width: number, height: number) {
      root.visible = vis > 0.004; bind();
      if (host) { const on = labels > 0.02 && root.visible; if (host.dataset.on !== (on ? '1' : '0')) host.dataset.on = on ? '1' : '0'; if (!on) hover = -1; }
      if (!root.visible) { els.forEach((el, i) => { if (shown[i]) { shown[i] = 0; el!.style.opacity = '0'; } }); return; }
      U.uO.value = vis; U.uDraw.value = draw;
      const k = 1 - Math.exp(-11 * real);
      U.uDim.value += ((hover >= 0 ? 1 : 0) - U.uDim.value) * k;
      if (hover !== lastHover) {
        lastHover = hover;
        for (let e = 0; e < E; e++) hotE.fill(hover >= 0 && (EDGES[e][0] === hover || EDGES[e][1] === hover) ? 1 : 0, e * SEG * 2, (e + 1) * SEG * 2);
        for (let i = 0; i < N; i++) hotN[i] = i === hover ? 1 : 0;
        lines.getAttribute('aHot').needsUpdate = true; nodes.getAttribute('aHot').needsUpdate = true;
      }
      root.updateWorldMatrix(true, false);
      copy = text?.getBoundingClientRect() ?? copy;
      const mx = (live.px + 0.5) * width, my = (live.py + 0.5) * height;
      for (let i = 0; i < N; i++) {
        p.set(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]).applyMatrix4(root.matrixWorld);
        sd[i] = p.distanceTo(camera.position); p.project(camera);
        sx[i] = (p.x * 0.5 + 0.5) * width; sy[i] = (0.5 - p.y * 0.5) * height;
        // a name points away from the middle; it changes sides only once clearly past it
        const from = sx[i] - sx[0]; if (from < -40) flip[i] = 1; else if (from > 40) flip[i] = 0;
      }
      for (let q = 0; q < N; q++) {
        const i = order[q], el = els[i]; if (!el) { free[i] = 0; continue; }
        const linked = hover >= 0 && (i === hover || near[hover].includes(i)), close = live.wide && Math.hypot(sx[i] - mx, sy[i] - my) < 90;
        const want = linked || (hover < 0 && close) ? 1 : always(i) ? (hover >= 0 ? 0.14 : 1 - 0.32 * Math.min(1, Math.max(0, (sd[i] - 5.6) / 1.8))) : 0;
        let ok = want > 0 ? 1 : 0;
        if (ok && !fits(i, q)) { flip[i] ^= 1; if (!fits(i, q)) { flip[i] ^= 1; ok = 0; } }
        if (i === hover) ok = 1;
        free[i] = ok;
        shown[i] += ((ok ? want : 0) * labels - shown[i]) * k;
        el.style.opacity = shown[i].toFixed(3);
        el.style.transform = `translate3d(${(sx[i] + (flip[i] ? 52 - wide[i] : 0)).toFixed(1)}px, ${sy[i].toFixed(1)}px, 0)`;
        el.classList.toggle('flip', !!flip[i]); el.classList.toggle('hot', i === hover);
      }
    },
    dispose() {
      host?.removeEventListener('pointerover', over); host?.removeEventListener('focusin', over); host?.removeEventListener('pointerleave', out); host?.removeEventListener('focusout', out);
      webGeo.dispose(); webMat.dispose(); lines.dispose(); nodes.dispose(); lineMat.dispose(); nodeMat.dispose(); rig.remove(root);
    },
  };
}
