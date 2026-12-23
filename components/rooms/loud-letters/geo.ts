/** Outline geometry. A contour is a flat array of x, y pairs. */
export type Poly = Float32Array;

/** Marching squares over an alpha grid with a sub-pixel crossing on every edge; returns closed loops in grid units. */
export function contours(a: Uint8Array | Uint8ClampedArray, w: number, h: number): Poly[] {
  const next = new Map<number, number>(), at = new Map<number, [number, number]>();
  const cross = (i: number, j: number) => (127.5 - a[i]) / (a[j] - a[i]);
  // edge ids: 2k is the edge to the right of grid point k, 2k+1 the edge below it
  const point = (id: number) => {
    if (at.has(id)) return;
    const k = id >> 1, x = k % w, y = (k / w) | 0;
    at.set(id, id & 1 ? [x, y + cross(k, k + w)] : [x + cross(k, k + 1), y]);
  };
  const seg = (p: number, q: number) => { point(p); point(q); next.set(p, q); };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const k = y * w + x;
    const c = (a[k] > 127 ? 1 : 0) | (a[k + 1] > 127 ? 2 : 0) | (a[k + w + 1] > 127 ? 4 : 0) | (a[k + w] > 127 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = 2 * k, B = 2 * (k + w), L = 2 * k + 1, R = 2 * (k + 1) + 1;
    switch (c) {
      case 1: seg(L, T); break; case 2: seg(T, R); break; case 3: seg(L, R); break; case 4: seg(R, B); break;
      case 5: seg(L, T); seg(R, B); break; case 6: seg(T, B); break; case 7: seg(L, B); break; case 8: seg(B, L); break;
      case 9: seg(B, T); break; case 10: seg(T, R); seg(B, L); break; case 11: seg(B, R); break; case 12: seg(R, L); break;
      case 13: seg(R, T); break; case 14: seg(T, L); break;
    }
  }
  const loops: Poly[] = [];
  for (const start of next.keys()) {
    const pts: number[] = [];
    let id: number | undefined = start;
    while (id !== undefined && next.has(id)) { const n: number = next.get(id)!; next.delete(id); pts.push(...at.get(id)!); id = n; }
    if (pts.length >= 6) loops.push(Float32Array.from(pts));
  }
  return loops;
}

/** Douglas-Peucker, then long edges split again so that bending a letter bends its straight sides too. */
export function tidy(p: Poly, eps: number, max: number): Poly {
  const n = p.length / 2, keep = new Uint8Array(n);
  let far = 0, fd = 0;
  for (let i = 1; i < n; i++) { const d = (p[2 * i] - p[0]) ** 2 + (p[2 * i + 1] - p[1]) ** 2; if (d > fd) { fd = d; far = i; } }
  keep[0] = keep[far] = 1;
  const stack = [0, far, far, n];
  while (stack.length) {
    const j = stack.pop()!, i = stack.pop()!;
    const ax = p[2 * i], ay = p[2 * i + 1], dx = p[2 * (j % n)] - ax, dy = p[2 * (j % n) + 1] - ay, len = Math.max(Math.hypot(dx, dy), 1e-4);
    let worst = 0, w = -1;
    for (let k = i + 1; k < j; k++) { const d = Math.abs((p[2 * k] - ax) * dy - (p[2 * k + 1] - ay) * dx) / len; if (d > worst) { worst = d; w = k; } }
    if (w >= 0 && worst > eps) { keep[w] = 1; stack.push(i, w, w, j); }
  }
  const idx: number[] = [];
  keep.forEach((v, i) => { if (v) idx.push(i); });
  const out: number[] = [];
  idx.forEach((i, k) => {
    const j = idx[(k + 1) % idx.length], ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * j], by = p[2 * j + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / max));
    for (let s = 0; s < steps; s++) out.push(ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps);
  });
  return Float32Array.from(out);
}

/** Keeps the part of a polygon where a*x + b*y <= c. */
export function clip(p: ArrayLike<number>, a: number, b: number, c: number): number[] {
  const out: number[] = [], n = p.length;
  for (let i = 0; i < n; i += 2) {
    const x = p[i], y = p[i + 1], u = p[(i + 2) % n], v = p[(i + 3) % n], d = a * x + b * y - c, e = a * u + b * v - c;
    if (d <= 0) out.push(x, y);
    if (d <= 0 !== e <= 0) { const t = d / (d - e); out.push(x + (u - x) * t, y + (v - y) * t); }
  }
  return out;
}

export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Cuts contours into Voronoi pieces around jittered seeds. Each piece: its loops and centre. */
export function shards(loops: Poly[], box: [number, number, number, number], seed: number): { loops: Poly[]; x: number; y: number }[] {
  const [x0, y0, x1, y1] = box, cols = 3, rows = 5;
  const s: [number, number][] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++)
    s.push([x0 + ((i + 0.15 + 0.7 * hash(seed + j * cols + i)) / cols) * (x1 - x0), y0 + ((j + 0.15 + 0.7 * hash(seed + 50 + j * cols + i)) / rows) * (y1 - y0)]);
  const out: { loops: Poly[]; x: number; y: number }[] = [];
  for (const [px, py] of s) {
    const planes: [number, number, number][] = [];
    for (const [qx, qy] of s) if (qx !== px || qy !== py) planes.push([qx - px, qy - py, (qx * qx + qy * qy - px * px - py * py) / 2]);
    const kept: Poly[] = [];
    let sx = 0, sy = 0, n = 0;
    for (const loop of loops) {
      let q: ArrayLike<number> = loop;
      for (const [a, b, c] of planes) { q = clip(q, a, b, c); if (!q.length) break; }
      if (q.length < 6) continue;
      for (let i = 0; i < q.length; i += 2) { sx += q[i]; sy += q[i + 1]; n++; }
      kept.push(Float32Array.from(q));
    }
    if (n) out.push({ loops: kept, x: sx / n, y: sy / n });
  }
  return out;
}
