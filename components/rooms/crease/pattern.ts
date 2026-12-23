/** Crease patterns as triangulated meshes, the two flat-folding checks, and the URL hash. Pure logic. */
export type P = [number, number];
export type Kind = 'M' | 'V' | 'F' | 'B';
export interface Edge {
  a: number; b: number; kind: Kind; f1: number; f2: number; o1: number; o2: number;
  /** tan of half this crease's angle over tan of half the driven angle; 1 unless the pattern's geometry says otherwise */
  ratio?: number;
}
export interface Model {
  nodes: P[];
  /** counter-clockwise, so the front of the paper is +z */
  tris: [number, number, number][];
  edges: Edge[];
  /** indices into edges of every mountain and valley: the numbering used by flips and the hash */
  creases: number[];
  /** how far a crease turns at 100%, radians */
  max: number;
  /** a small starting bulge so that curved sheets know which way to buckle */
  seed?: (x: number, y: number) => number;
}
type Seg = [P, P, 'M' | 'V', number?];
interface Spec { faces: P[][]; segs: Seg[]; max: number; seed?: (x: number, y: number) => number }

const cross = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const onSeg = (p: P, [a, b]: Seg) => Math.abs(cross(a, b, p)) < 1e-6 && dist(a, p) + dist(p, b) - dist(a, b) < 1e-6;

/** Ear clipping for the convex faces used here; takes the shortest diagonal first and skips flat corners. */
function triangulate(ids: number[], nodes: P[], out: [number, number, number][]) {
  const poly = [...ids];
  while (poly.length >= 3) {
    let best = -1, len = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = nodes[poly[(i + poly.length - 1) % poly.length]], b = nodes[poly[i]], c = nodes[poly[(i + 1) % poly.length]];
      if (cross(a, b, c) > 1e-7 && dist(a, c) < len) { best = i; len = dist(a, c); }
    }
    if (best < 0) return;
    out.push([poly[(best + poly.length - 1) % poly.length], poly[best], poly[(best + 1) % poly.length]]);
    poly.splice(best, 1);
  }
}

function mesh({ faces, segs, max, seed }: Spec): Model {
  const nodes: P[] = [], tris: [number, number, number][] = [];
  const id = (p: P) => {
    const i = nodes.findIndex((q) => dist(p, q) < 1e-5);
    return i >= 0 ? i : nodes.push(p) - 1;
  };
  for (const f of faces) {
    const ids = f.map(id);
    const area = f.reduce((s, p, i) => s + cross([0, 0], p, f[(i + 1) % f.length]), 0);
    triangulate(area < 0 ? ids.reverse() : ids, nodes, tris);
  }
  const map = new Map<string, Edge>();
  tris.forEach((t, f) => {
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], o = t[(k + 2) % 3], key = a < b ? `${a} ${b}` : `${b} ${a}`;
      const e = map.get(key);
      if (e) { e.f2 = f; e.o2 = o; } else map.set(key, { a, b, kind: 'B', f1: f, f2: -1, o1: o, o2: -1 });
    }
  });
  const edges = [...map.values()], creases: number[] = [];
  edges.forEach((e, i) => {
    if (e.f2 < 0) return;
    const s = segs.find((g) => onSeg(nodes[e.a], g) && onSeg(nodes[e.b], g));
    e.kind = s ? s[2] : 'F';
    if (s) { e.ratio = s[3]; creases.push(i); }
  });
  return { nodes, tris, edges, creases, max, seed };
}

/** each face cut from its middle, to give it somewhere to bend */
const fan = (faces: P[][]) => faces.flatMap((f) => {
  const o: P = [f.reduce((t, p) => t + p[0], 0) / f.length, f.reduce((t, p) => t + p[1], 0) / f.length];
  return f.map((p, i): P[] => [o, p, f[(i + 1) % f.length]]);
});

const flip = (t: 'M' | 'V') => (t === 'M' ? 'V' : 'M');
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function miura(): Spec {
  const n = 6, m = 6, s = 0.15, w = (2 - s) / n, h = 2 / m, faces: P[][] = [], segs: Seg[] = [];
  const at = (i: number, j: number): P => [-1 + i * w + (j % 2) * s, -1 + j * h];
  // A flat-foldable vertex with sectors g, g, 180-g, 180-g moves with tan(straight / 2) = cos(g) tan(zigzag / 2),
  // where g is the angle between the zigzag and the straight creases. The zigzags lead.
  const cosg = s / Math.hypot(s, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) faces.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    if (j) segs.push([at(i, j), at(i + 1, j), (i + j) % 2 ? 'M' : 'V', cosg]);
    if (i) segs.push([at(i, j), at(i, j + 1), i % 2 ? 'V' : 'M']);
  }
  return { faces, segs, max: Math.PI * 0.95 };
}

function waterbomb(): Spec {
  const n = 6, d = 2 / n, faces: P[][] = [], segs: Seg[] = [];
  const at = (i: number, j: number): P => [-1 + i * d, -1 + j * d];
  for (let i = 0; i < n; i += 2) for (let j = 0; j < n; j += 2) {
    const c = at(i + 1, j + 1);
    faces.push(
      [at(i, j), at(i + 1, j), at(i + 2, j), c], [at(i + 2, j + 2), at(i + 1, j + 2), at(i, j + 2), c],
      [at(i, j), c, at(i, j + 1)], [at(i, j + 1), c, at(i, j + 2)], [at(i + 2, j), at(i + 2, j + 1), c], [c, at(i + 2, j + 1), at(i + 2, j + 2)],
    );
    segs.push([at(i, j), at(i + 2, j + 2), 'M'], [at(i + 2, j), at(i, j + 2), 'M']);
  }
  for (let j = 1; j < n; j++) segs.push([at(0, j), at(n, j), 'V']);
  return { faces, segs, max: Math.PI * 0.62 };
}

function yoshimura(): Spec {
  const n = 5, m = 8, w = 2 / n, h = 2 / m, faces: P[][] = [], segs: Seg[] = [];
  const xs = (j: number) => (j % 2 ? [-1, ...range(n).map((i) => -1 + (i + 0.5) * w), 1] : range(n + 1).map((i) => -1 + i * w));
  for (let j = 0; j < m; j++) {
    const y = -1 + j * h, lo = xs(j), hi = xs(j + 1);
    let a = 0, b = 0;
    // zip the two rows into triangles
    while (a < lo.length - 1 || b < hi.length - 1) {
      const low = b >= hi.length - 1 || (a < lo.length - 1 && lo[a + 1] < hi[b + 1] || (lo[a + 1] === hi[b + 1] && lo[a] < hi[b]));
      const tri: P[] = low ? [[lo[a], y], [lo[a + 1], y], [hi[b], y + h]] : [[lo[a], y], [hi[b + 1], y + h], [hi[b], y + h]];
      faces.push(tri);
      for (let k = 0; k < 3; k++) {
        const p = tri[k], q = tri[(k + 1) % 3];
        if (p[1] !== q[1] && !(Math.abs(p[0]) === 1 && Math.abs(q[0]) === 1)) segs.push([p, q, 'M']);
      }
      if (low) a++; else b++;
    }
    if (j) segs.push([[-1, y], [1, y], 'V']);
  }
  return { faces, segs, max: Math.PI * 0.34 };
}

function twist(): Spec {
  const s = 0.34, tilt = Math.PI / 6;
  const turn = ([x, y]: P, k: number): P => (k === 0 ? [x, y] : k === 1 ? [-y, x] : k === 2 ? [-x, -y] : [y, -x]);
  const c = range(4).map((k) => turn([s, s], k));
  const hit = (k: number, angle: number): P => {
    const dx = Math.cos(angle), dy = Math.sin(angle), p = c[k];
    const t = Math.min(Math.abs(dx) > 1e-9 ? (Math.sign(dx) - p[0]) / dx : 9, Math.abs(dy) > 1e-9 ? (Math.sign(dy) - p[1]) / dy : 9);
    return [p[0] + t * dx, p[1] + t * dy];
  };
  const hitA = range(4).map((k) => hit(k, tilt + (k * Math.PI) / 2)), hitB = range(4).map((k) => hit(k, tilt + ((k + 1) * Math.PI) / 2));
  /** the paper's corners passed going anticlockwise from p to q */
  const between = (p: P, q: P) => {
    const a = Math.atan2(p[1], p[0]), span = (Math.atan2(q[1], q[0]) - a + Math.PI * 4) % (Math.PI * 2);
    return ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as P[]).map((v) => [v, (Math.atan2(v[1], v[0]) - a + Math.PI * 4) % (Math.PI * 2)] as const)
      .filter(([, d]) => d < span).sort((u, v) => u[1] - v[1]).map(([v]) => v);
  };
  const faces: P[][] = [c], segs: Seg[] = [];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    faces.push([c[k], hitA[k], ...between(hitA[k], hitB[k]), hitB[k]], [c[k], hitB[k], ...between(hitB[k], hitA[j]), hitA[j], c[j]]);
    segs.push([c[k], c[j], 'M'], [c[k], hitA[k], 'M'], [c[k], hitB[k], 'V']);
  }
  // this one cannot fold with stiff panels, so each panel may bend
  return { faces: fan(faces), segs, max: Math.PI * 0.84 };
}

function bird(): Spec {
  const q = 2 - Math.SQRT2, faces: P[][] = [], segs: Seg[] = [];
  const turn = (k: number) => ([x, y]: P): P => (k === 0 ? [x, y] : k === 1 ? [-y, x] : k === 2 ? [-x, -y] : [y, -x]);
  for (let k = 0; k < 4; k++) {
    const r = turn(k), C = r([-1, -1]), E1 = r([0, -1]), P1 = r([0, -q]), O: P = [0, 0], P2 = r([-q, 0]), E2 = r([-1, 0]), D = r([-q / 2, -q / 2]);
    const petal = k % 2 === 0;
    faces.push([C, E1, P1], [C, P1, D], [C, D, P2], [C, P2, E2], [P1, O, D], [O, P2, D]);
    segs.push([C, P1, 'M'], [C, P2, 'M'], [P1, P2, 'V'], [P1, O, 'M'], [P1, E1, 'M']);
    if (!petal) segs.push([C, D, 'M'], [D, O, 'V']);
  }
  return { faces: fan(faces), segs, max: Math.PI * 0.52 };
}

function circles(): Spec {
  const n = 36, radii = [0.34, 0.45, 0.56, 0.67, 0.78, 0.89, 1], faces: P[][] = [], segs: Seg[] = [];
  const at = (i: number, k: number): P => [radii[k] * Math.cos((i / n) * Math.PI * 2), radii[k] * Math.sin((i / n) * Math.PI * 2)];
  for (let k = 0; k < radii.length - 1; k++) for (let i = 0; i < n; i++) {
    faces.push([at(i, k), at(i, k + 1), at((i + 1) % n, k + 1), at((i + 1) % n, k)]);
    if (k) segs.push([at(i, k), at((i + 1) % n, k), k % 2 ? 'M' : 'V']);
  }
  return { faces, segs, max: Math.PI * 0.36, seed: (x, y) => (x * x - y * y) * 0.12 };
}

function hypar(): Spec {
  const n = 6, faces: P[][] = [], segs: Seg[] = [];
  const sq = (r: number): P[] => [[r, r], [-r, r], [-r, -r], [r, -r]];
  for (let k = 0; k < n; k++) {
    const a = sq(k / n), b = sq((k + 1) / n);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      faces.push(k ? [a[i], b[i], b[j], a[j]] : [a[i], b[i], b[j]]);
      segs.push([a[i], b[i], k % 2 ? 'M' : 'V']);
      if (k < n - 1) segs.push([b[i], b[j], k % 2 ? 'V' : 'M']);
    }
  }
  return { faces: fan(faces), segs, max: Math.PI * 0.4, seed: (x, y) => (x * x - y * y) * 0.16 };
}

/** The drawing grid: GRID by GRID cells, each cut by both diagonals, so creases run level, upright or at 45 degrees. */
export const GRID = 8;
export const gridPoint = (i: number, j: number): P => [-1 + (i * 2) / GRID, -1 + (j * 2) / GRID];
function grid(): Spec {
  const faces: P[][] = [];
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
    const a = gridPoint(i, j), b = gridPoint(i + 1, j), c = gridPoint(i + 1, j + 1), d = gridPoint(i, j + 1), o = gridPoint(i + 0.5, j + 0.5);
    faces.push([a, b, o], [b, c, o], [c, d, o], [d, a, o]);
  }
  return { faces, segs: [], max: Math.PI * 0.86 };
}

/** Unit edges of the drawing grid that the reader has creased: edge index to mountain or valley. */
export type Drawing = Map<number, 'M' | 'V'>;

const SPECS = { miura, waterbomb, yoshimura, twist, bird, circles, hypar };
export type Id = keyof typeof SPECS | 'own';
export const IDS = [...Object.keys(SPECS), 'own'] as Id[];
/** the patterns that are meant to fold flat, so both theorems must hold inside them */
export const FLAT: Id[] = ['miura', 'waterbomb', 'yoshimura', 'twist', 'bird'];

export function build(id: Id, flips: ReadonlySet<number> = new Set(), drawing: Drawing = new Map()): Model {
  const m = mesh(id === 'own' ? grid() : SPECS[id]());
  if (id === 'own') {
    for (const [i, t] of [...drawing].sort((a, b) => a[0] - b[0])) {
      const e = m.edges[i];
      if (e && e.f2 >= 0) { e.kind = t; m.creases.push(i); }
    }
  } else for (const n of flips) {
    const e = m.edges[m.creases[n]];
    if (e) e.kind = flip(e.kind as 'M' | 'V');
  }
  return m;
}

/** Unit grid edges along the line between two grid points, or none if it is not level, upright or diagonal. */
export function lineEdges(m: Model, from: P, to: P): number[] {
  const dx = Math.abs(to[0] - from[0]), dy = Math.abs(to[1] - from[1]);
  if (dist(from, to) < 1e-6 || (dx > 1e-6 && dy > 1e-6 && Math.abs(dx - dy) > 1e-6)) return [];
  const g: Seg = [from, to, 'M'];
  return m.edges.flatMap((e, i) => (e.f2 >= 0 && onSeg(m.nodes[e.a], g) && onSeg(m.nodes[e.b], g) ? [i] : []));
}

export interface Check { node: number; maekawa: boolean; kawasaki: boolean }
/** Maekawa (mountains and valleys differ by two) and Kawasaki (alternate angles make 180) at each creased inner vertex. */
export function checks(m: Model): Check[] {
  const at = m.nodes.map(() => [] as { angle: number; kind: Kind }[]), border = new Set<number>();
  for (const e of m.edges) {
    if (e.kind === 'B') { border.add(e.a); border.add(e.b); }
    if (e.kind !== 'M' && e.kind !== 'V') continue;
    for (const [u, v] of [[e.a, e.b], [e.b, e.a]]) at[u].push({ angle: Math.atan2(m.nodes[v][1] - m.nodes[u][1], m.nodes[v][0] - m.nodes[u][0]), kind: e.kind });
  }
  return at.flatMap((c, node) => {
    if (!c.length || border.has(node)) return [];
    c.sort((a, b) => a.angle - b.angle);
    // a crease simply passing through is not a vertex of the pattern
    if (c.length === 2 && c[0].kind === c[1].kind && Math.abs(c[1].angle - c[0].angle - Math.PI) < 1e-4) return [];
    const mv = c.reduce((s, x) => s + (x.kind === 'M' ? 1 : -1), 0);
    let alt = 0;
    for (let i = 0; i < c.length; i++) alt += (i % 2 ? -1 : 1) * (((c[(i + 1) % c.length].angle - c[i].angle + Math.PI * 4) % (Math.PI * 2)) || Math.PI * 2);
    return [{ node, maekawa: Math.abs(mv) === 2, kawasaki: c.length % 2 === 0 && Math.abs(alt) < 1e-4 }];
  });
}

export interface State { id: Id; fold: number; flips: Set<number>; drawing: Drawing }
export function encode({ id, fold, flips, drawing }: State): string {
  const list = (t: 'M' | 'V') => [...drawing].filter(([, k]) => k === t).map(([i]) => i).sort((a, b) => a - b).join('.');
  let s = `#p=${id}&f=${Math.round(fold * 100)}`;
  if (id === 'own') s += `&m=${list('M')}&v=${list('V')}`;
  else if (flips.size) s += `&x=${[...flips].sort((a, b) => a - b).join('.')}`;
  return s;
}
export function decode(hash: string): State | null {
  const q = new URLSearchParams(hash.replace(/^#/, '')), id = q.get('p') as Id;
  if (!IDS.includes(id)) return null;
  const nums = (k: string) => (q.get(k) ?? '').split('.').filter((v) => /^\d{1,4}$/.test(v)).map(Number).slice(0, 1200);
  const f = Number(q.get('f') ?? 60);
  return {
    id, fold: Number.isFinite(f) ? Math.min(1, Math.max(0, f / 100)) : 0.6,
    flips: new Set(id === 'own' ? [] : nums('x')),
    drawing: new Map(id === 'own' ? [...nums('m').map((i) => [i, 'M'] as const), ...nums('v').map((i) => [i, 'V'] as const)] : []),
  };
}
