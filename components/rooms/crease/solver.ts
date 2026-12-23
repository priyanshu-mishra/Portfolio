/**
 * Bar-and-hinge folding after Ghassaei, Demaine and Gershenfeld (2018): every edge is a stiff bar,
 * every interior edge an angular spring (towards its fold angle on creases, towards flat inside faces),
 * integrated explicitly with viscous damping between neighbours. Unit masses.
 */
import type { Model } from './pattern';

const EA = 20, K_FOLD = 0.7, K_FACET = 0.7, ZETA = 0.4;
/** the driven fold may move this much per step, so no slider speed can shock the sheet */
const SLEW = 0.004;

export class Solver {
  readonly n: number;
  readonly pos: Float64Array;
  readonly vel: Float64Array;
  readonly rest: Float64Array;
  private force: Float64Array;
  private bars: Int32Array;
  private barData: Float64Array;
  private hinge: Int32Array;
  private hingeData: Float64Array;
  /** current signed angle per hinge (unwrapped), and which edge each hinge is */
  readonly theta: Float64Array;
  readonly hingeEdge: Int32Array;
  readonly dt: number;
  fold = 0;
  private max = 0;
  pin = -1;
  readonly target = new Float64Array(3);
  private q = [0, 0, 0, 1];

  constructor(model: Model) {
    const { nodes, edges, max, seed } = model;
    this.n = nodes.length;
    this.pos = new Float64Array(this.n * 3);
    this.vel = new Float64Array(this.n * 3);
    this.force = new Float64Array(this.n * 3);
    this.rest = new Float64Array(this.n * 3);
    let cx = 0, cy = 0;
    for (const p of nodes) { cx += p[0] / this.n; cy += p[1] / this.n; }
    nodes.forEach(([x, y], i) => {
      this.rest.set([x - cx, y - cy, 0], i * 3);
      this.pos.set([x - cx, y - cy, seed ? seed(x, y) * 0.3 : 0], i * 3);
    });
    const len = (a: number, b: number) => Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
    this.bars = new Int32Array(edges.length * 2);
    this.barData = new Float64Array(edges.length * 3);
    let kmax = 0;
    edges.forEach((e, i) => {
      const l = len(e.a, e.b), k = EA / l;
      this.bars.set([e.a, e.b], i * 2);
      this.barData.set([l, k, 2 * ZETA * Math.sqrt(k)], i * 3);
      kmax = Math.max(kmax, k);
    });
    const inner = edges.flatMap((e, i) => (e.f2 >= 0 ? [i] : []));
    this.hinge = new Int32Array(inner.length * 4);
    this.hingeData = new Float64Array(inner.length * 3);
    this.theta = new Float64Array(inner.length);
    this.hingeEdge = Int32Array.from(inner);
    inner.forEach((ei, h) => {
      const e = edges[ei], l = len(e.a, e.b), crease = e.kind === 'M' || e.kind === 'V';
      const k = l * (crease ? K_FOLD : K_FACET);
      // p1, p2 are the far corners; p3 to p4 runs as the first triangle does
      this.hinge.set([e.o1, e.o2, e.a, e.b], h * 4);
      this.hingeData.set([k, e.kind === 'M' ? 1 : e.kind === 'V' ? -1 : 0, e.ratio ?? 1], h * 3);
      this.max = max;
      for (const o of [e.o1, e.o2]) {
        const height = Math.abs((nodes[e.b][0] - nodes[e.a][0]) * (nodes[o][1] - nodes[e.a][1]) - (nodes[e.b][1] - nodes[e.a][1]) * (nodes[o][0] - nodes[e.a][0])) / l;
        kmax = Math.max(kmax, (4 * k) / (height * height));
      }
    });
    this.dt = 0.9 / (2 * Math.PI * Math.sqrt(kmax));
  }

  /** advance, moving the fold towards `goal` */
  step(goal: number, steps: number) {
    const { pos: x, vel: v, force: f, bars, barData, hinge, hingeData, theta, dt } = this;
    for (let s = 0; s < steps; s++) {
      this.fold += Math.max(-SLEW, Math.min(SLEW, goal - this.fold));
      f.fill(0);
      // the angle of a leading crease; the others follow from it through their ratio
      const lead = Math.max(-3.11, Math.min(3.11, this.max * this.fold)), half = Math.tan(lead / 2);
      for (let i = 0, m = barData.length / 3; i < m; i++) {
        const a = bars[i * 2] * 3, b = bars[i * 2 + 1] * 3;
        const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2];
        const l = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), 1e-6);
        const k = barData[i * 3 + 1] * (1 - barData[i * 3] / l), c = barData[i * 3 + 2];
        const fx = k * dx + c * (v[b] - v[a]), fy = k * dy + c * (v[b + 1] - v[a + 1]), fz = k * dz + c * (v[b + 2] - v[a + 2]);
        f[a] += fx; f[a + 1] += fy; f[a + 2] += fz;
        f[b] -= fx; f[b + 1] -= fy; f[b + 2] -= fz;
      }
      for (let h = 0, m = theta.length; h < m; h++) {
        const p1 = hinge[h * 4] * 3, p2 = hinge[h * 4 + 1] * 3, p3 = hinge[h * 4 + 2] * 3, p4 = hinge[h * 4 + 3] * 3;
        const ex = x[p4] - x[p3], ey = x[p4 + 1] - x[p3 + 1], ez = x[p4 + 2] - x[p3 + 2];
        const el2 = ex * ex + ey * ey + ez * ez;
        const ax = x[p1] - x[p3], ay = x[p1 + 1] - x[p3 + 1], az = x[p1 + 2] - x[p3 + 2];
        const bx = x[p2] - x[p3], by = x[p2 + 1] - x[p3 + 1], bz = x[p2 + 2] - x[p3 + 2];
        // normals e x a and b x e
        let n1x = ey * az - ez * ay, n1y = ez * ax - ex * az, n1z = ex * ay - ey * ax;
        let n2x = by * ez - bz * ey, n2y = bz * ex - bx * ez, n2z = bx * ey - by * ex;
        const l1 = Math.sqrt(n1x * n1x + n1y * n1y + n1z * n1z), l2 = Math.sqrt(n2x * n2x + n2y * n2y + n2z * n2z);
        if (l1 < 1e-8 || l2 < 1e-8 || el2 < 1e-8) continue;
        n1x /= l1; n1y /= l1; n1z /= l1; n2x /= l2; n2y /= l2; n2z /= l2;
        const el = Math.sqrt(el2);
        const sin = ((n1y * n2z - n1z * n2y) * ex + (n1z * n2x - n1x * n2z) * ey + (n1x * n2y - n1y * n2x) * ez) / el;
        let a = Math.atan2(sin, n1x * n2x + n1y * n2y + n1z * n2z);
        const diff = a - theta[h];
        if (diff > 5) a -= Math.PI * 2; else if (diff < -5) a += Math.PI * 2;
        theta[h] = a;
        const ratio = hingeData[h * 3 + 2];
        const d = hingeData[h * 3] * (a - hingeData[h * 3 + 1] * (ratio === 1 ? lead : 2 * Math.atan(ratio * half)));
        // heights of the far corners above the hinge line, and where their feet fall along it
        const g1 = (d * el) / l1, g2 = (d * el) / l2;
        const t1 = (ax * ex + ay * ey + az * ez) / el2, t2 = (bx * ex + by * ey + bz * ez) / el2;
        const u = g1 * n1x, w = g1 * n1y, z = g1 * n1z, U = g2 * n2x, W = g2 * n2y, Z = g2 * n2z;
        f[p1] += u; f[p1 + 1] += w; f[p1 + 2] += z;
        f[p2] += U; f[p2 + 1] += W; f[p2 + 2] += Z;
        f[p3] -= (1 - t1) * u + (1 - t2) * U; f[p3 + 1] -= (1 - t1) * w + (1 - t2) * W; f[p3 + 2] -= (1 - t1) * z + (1 - t2) * Z;
        f[p4] -= t1 * u + t2 * U; f[p4 + 1] -= t1 * w + t2 * W; f[p4 + 2] -= t1 * z + t2 * Z;
      }
      if (this.pin >= 0) {
        const p = this.pin * 3;
        for (let c = 0; c < 3; c++) f[p + c] += 60 * (this.target[c] - x[p + c]) - 6 * v[p + c];
      }
      for (let i = 0; i < x.length; i++) {
        v[i] = (v[i] + f[i] * dt) * 0.9995;
        x[i] += v[i] * dt;
      }
    }
    if (!Number.isFinite(x[0])) { x.set(this.rest); v.fill(0); theta.fill(0); this.fold = 0; }
  }

  /**
   * Takes out a share of the rigid drift and spin, so the sheet stays composed on the page.
   * The rotation is found as in Müller et al., "A robust method to extract the rotational part of deformations".
   */
  settle(share: number) {
    const { pos: x, vel: v, rest: r, n, q } = this;
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < n; i++) { cx += x[i * 3] / n; cy += x[i * 3 + 1] / n; cz += x[i * 3 + 2] / n; }
    // columns of A = sum (x - c) rest^T; the rest sheet is flat, so the third column is empty
    let a0 = 0, a1 = 0, a2 = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const px = x[i * 3] - cx, py = x[i * 3 + 1] - cy, pz = x[i * 3 + 2] - cz, rx = r[i * 3], ry = r[i * 3 + 1];
      a0 += px * rx; a1 += py * rx; a2 += pz * rx; b0 += px * ry; b1 += py * ry; b2 += pz * ry;
    }
    for (let it = 0; it < 4; it++) {
      const [qx, qy, qz, qw] = q;
      const r00 = 1 - 2 * (qy * qy + qz * qz), r10 = 2 * (qx * qy + qz * qw), r20 = 2 * (qx * qz - qy * qw);
      const r01 = 2 * (qx * qy - qz * qw), r11 = 1 - 2 * (qx * qx + qz * qz), r21 = 2 * (qy * qz + qx * qw);
      const den = Math.abs(r00 * a0 + r10 * a1 + r20 * a2 + r01 * b0 + r11 * b1 + r21 * b2) + 1e-9;
      const wx = (r10 * a2 - r20 * a1 + r11 * b2 - r21 * b1) / den;
      const wy = (r20 * a0 - r00 * a2 + r21 * b0 - r01 * b2) / den;
      const wz = (r00 * a1 - r10 * a0 + r01 * b1 - r11 * b0) / den;
      const w = Math.hypot(wx, wy, wz);
      if (w < 1e-7) break;
      const s = Math.sin(w / 2) / w, c = Math.cos(w / 2), dx = wx * s, dy = wy * s, dz = wz * s;
      q[0] = c * qx + dx * qw + dy * qz - dz * qy;
      q[1] = c * qy - dx * qz + dy * qw + dz * qx;
      q[2] = c * qz + dx * qy - dy * qx + dz * qw;
      q[3] = c * qw - dx * qx - dy * qy - dz * qz;
    }
    // undo `share` of the rotation q
    const sin = Math.hypot(q[0], q[1], q[2]);
    const angle = 2 * Math.atan2(sin, q[3]), wrapped = angle > Math.PI ? angle - Math.PI * 2 : angle;
    const half = (-wrapped * share) / 2, k = sin > 1e-9 ? Math.sin(half) / sin : 0;
    const dx = q[0] * k, dy = q[1] * k, dz = q[2] * k, dw = Math.cos(half);
    for (let i = 0; i < n * 3; i += 3) {
      for (let pass = 0; pass < 2; pass++) {
        const a = pass ? v : x, px = a[i] - (pass ? 0 : cx), py = a[i + 1] - (pass ? 0 : cy), pz = a[i + 2] - (pass ? 0 : cz);
        const tx = 2 * (dy * pz - dz * py), ty = 2 * (dz * px - dx * pz), tz = 2 * (dx * py - dy * px);
        a[i] = px + dw * tx + dy * tz - dz * ty + (pass ? 0 : cx * (1 - share));
        a[i + 1] = py + dw * ty + dz * tx - dx * tz + (pass ? 0 : cy * (1 - share));
        a[i + 2] = pz + dw * tz + dx * ty - dy * tx + (pass ? 0 : cz * (1 - share));
      }
    }
    // the next fit starts from the rotation that is left
    const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    q[0] = dw * qx + dx * qw + dy * qz - dz * qy;
    q[1] = dw * qy - dx * qz + dy * qw + dz * qx;
    q[2] = dw * qz + dx * qy - dy * qx + dz * qw;
    q[3] = dw * qw - dx * qx - dy * qy - dz * qz;
  }

  /** mean and worst change of bar length, as a share of the length */
  strain() {
    const { pos: x, bars, barData } = this;
    let sum = 0, max = 0;
    const m = barData.length / 3;
    for (let i = 0; i < m; i++) {
      const a = bars[i * 2] * 3, b = bars[i * 2 + 1] * 3;
      const e = Math.abs(Math.hypot(x[b] - x[a], x[b + 1] - x[a + 1], x[b + 2] - x[a + 2]) / barData[i * 3] - 1);
      sum += e; max = Math.max(max, e);
    }
    return { mean: sum / m, max };
  }
}
