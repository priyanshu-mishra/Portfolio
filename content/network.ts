/**
 * The hero's network: everything on the site, joined only where the site's own data joins it (a shared
 * thread, a parent place, the interest a side quest grew from, the project whose data it uses).
 * Project titles and threads repeat content/projects/*.mdx because the stage cannot import MDX;
 * `npm run check:network` fails when they drift apart.
 */
import { PLACES, placeThreads } from './path';
import { ROOMS } from './rooms';
import { TOYS } from './side';
import { THREADS, type ThreadId } from '@/lib/threads';

export type NodeKind = 'me' | 'thread' | 'toy' | 'project' | 'place' | 'trip' | 'room';
export interface NetNode { id: string; label: string; kind: NodeKind; href?: string }

export const NET_PROJECTS: { slug: string; title: string; threads: ThreadId[] }[] = [
  { slug: 'aegis', title: 'Aegis: risk', threads: ['risk', 'interfaces'] },
  { slug: 'aegis-credit', title: 'Aegis: credit', threads: ['risk', 'realtime', 'interfaces'] },
  { slug: 'apex-arena', title: 'Apex Arena', threads: ['realtime', 'risk', 'interfaces'] },
  { slug: 'naval-telemetry', title: 'Naval telemetry', threads: ['realtime', 'interfaces'] },
  { slug: 'data-centre-finance', title: 'Data-centre finance', threads: ['risk', 'networks'] },
  { slug: 'kodu', title: 'Kodu', threads: ['realtime', 'interfaces'] },
  { slug: 'veritas', title: 'Veritas', threads: ['interfaces'] },
  { slug: 'better-with-less', title: 'Better with Less', threads: ['realtime', 'interfaces'] },
];

const SHORT: Partial<Record<string, string>> = { risk: 'Risk', networks: 'Networks', realtime: 'Real-time', interfaces: 'Interfaces', teaching: 'AI safety' };
export const NODES: NetNode[] = [
  { id: 'me', label: 'Priyanshu Mishra', kind: 'me' },
  ...THREADS.filter((t) => t.id !== 'all').map((t) => ({ id: t.id, label: SHORT[t.id] ?? t.label, kind: 'thread' as const })),
  ...TOYS.filter((t) => t.id !== 'interfaces').map((t) => ({ id: `toy-${t.id}`, label: SHORT[t.id] ?? t.title, kind: 'toy' as const, href: `/side#${t.id}` })),
  ...NET_PROJECTS.map((p) => ({ id: `work-${p.slug}`, label: p.title, kind: 'project' as const, href: `/work/${p.slug}` })),
  ...PLACES.map((p) => ({ id: `place-${p.id}`, label: p.name, kind: p.tier === 'orbit' ? 'trip' as const : 'place' as const, href: `/#place-${p.id}` })),
  ...ROOMS.map((r) => ({ id: `room-${r.slug}`, label: r.title, kind: 'room' as const, href: `/side/${r.slug}` })),
];
const at = new Map(NODES.map((n, i) => [n.id, i]));
const toyNode = (id: string) => (id === 'interfaces' ? 'interfaces' : `toy-${id}`);

/** Pairs of indices into NODES. */
export const EDGES: [number, number][] = [
  ...['risk', 'networks', 'realtime', 'interfaces'].map((t) => ['me', t]),
  ...TOYS.filter((t) => t.id !== 'interfaces').flatMap((t) => (t.threads.length ? t.threads.map((h) => [h, `toy-${t.id}`]) : [['me', `toy-${t.id}`]])),
  ...NET_PROJECTS.flatMap((p) => p.threads.map((t) => [t, `work-${p.slug}`])),
  ...PLACES.flatMap((p) => (p.tier === 'orbit' ? [[`place-${p.parent}`, `place-${p.id}`]] : placeThreads(p).length ? placeThreads(p).map((t) => [t, `place-${p.id}`]) : [['me', `place-${p.id}`]])),
  ...ROOMS.map((r) => ['thread' in r ? r.thread : toyNode(r.toy), `room-${r.slug}`]),
  ['work-aegis', 'room-the-record'], // the record is pressed from Aegis's data
].map(([a, b]) => {
  const i = at.get(a), j = at.get(b);
  if (i === undefined || j === undefined) throw new Error(`network: ${a} to ${b}`);
  return [i, j] as [number, number];
});

/** Radius of each kind of node, in the stage's units. */
export const NODE_R: Record<NodeKind, number> = { me: 0.1, thread: 0.075, project: 0.06, toy: 0.048, place: 0.048, room: 0.042, trip: 0.028 };
const REST: Record<NodeKind, number> = { me: 0.5, thread: 0.85, project: 0.8, toy: 0.75, place: 0.8, room: 0.5, trip: 0.38 };

let cached: Float32Array | null = null;
/** xyz per node. Springs along the links, everything else pushes apart; no randomness, so the dots (built in a worker) and the lines agree. */
export function netLayout(): Float32Array {
  if (cached) return cached;
  const n = NODES.length, p = new Float64Array(n * 3), f = new Float64Array(n * 3);
  for (let i = 1; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y), r = NODES[i].kind === 'thread' ? 0.6 : 1.5; p.set([r * s * Math.cos(a), r * y, r * s * Math.sin(a)], i * 3); }
  for (let it = 0; it < 500; it++) {
    const step = 0.05 * (1 - it / 560);
    f.fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const x = p[i * 3] - p[j * 3], y = p[i * 3 + 1] - p[j * 3 + 1], z = p[i * 3 + 2] - p[j * 3 + 2], d2 = x * x + y * y + z * z + 0.02, k = 0.24 / (d2 * Math.sqrt(d2)) + 0.05 / d2;
      f[i * 3] += x * k; f[i * 3 + 1] += y * k; f[i * 3 + 2] += z * k; f[j * 3] -= x * k; f[j * 3 + 1] -= y * k; f[j * 3 + 2] -= z * k;
    }
    for (const [i, j] of EDGES) {
      const x = p[j * 3] - p[i * 3], y = p[j * 3 + 1] - p[i * 3 + 1], z = p[j * 3 + 2] - p[i * 3 + 2], d = Math.sqrt(x * x + y * y + z * z) + 1e-4, k = (2.4 * (d - REST[NODES[j].kind])) / d;
      f[i * 3] += x * k; f[i * 3 + 1] += y * k; f[i * 3 + 2] += z * k; f[j * 3] -= x * k; f[j * 3 + 1] -= y * k; f[j * 3 + 2] -= z * k;
    }
    for (let i = 3; i < n * 3; i++) { p[i] += Math.max(-0.2, Math.min(0.2, (f[i] - p[i] * (i % 3 === 2 ? 0.9 : 0.35)) * step)); }
  }
  // fit a box a little wider than tall, and shallow enough that far labels stay readable
  const box = [1.72, 1.5, 1.15], out = new Float32Array(n * 3);
  for (let a = 0; a < 3; a++) { let m = 1e-6; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(p[i * 3 + a])); for (let i = 0; i < n; i++) out[i * 3 + a] = (p[i * 3 + a] / m) * box[a]; }
  return (cached = out);
}
/** A wider, unnamed web behind the graph: scenery, not data. Points on a shell, each tied to its nearest neighbours. */
export const WEB = (() => {
  const n = 190, pts: [number, number, number][] = [], links: [number, number][] = [];
  for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996 + Math.sin(i * 12.9) * 0.5, s = Math.sqrt(1 - y * y), r = 1 + 0.34 * Math.sin(i * 7.13) * Math.sin(i * 3.7); pts.push([0.2 + 2.0 * r * s * Math.cos(a), 1.75 * r * y, 1.7 * r * s * Math.sin(a) - 0.3]); }
  const d = (i: number, j: number) => Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]);
  const seen = new Set<number>();
  for (let i = 0; i < n; i++) for (const j of pts.map((_, k) => k).filter((k) => k !== i).sort((a, b) => d(i, a) - d(i, b)).slice(0, 2 + (i % 3 === 0 ? 1 : 0))) { const k = Math.min(i, j) * n + Math.max(i, j); if (!seen.has(k)) { seen.add(k); links.push([i, j]); } }
  return { pts, links };
})();
/** A point along link e; links bow slightly away from the centre. */
export function edgePoint(e: number, u: number, L = netLayout()): [number, number, number] {
  const [i, j] = EDGES[e], v = 1 - u, q = (k: number) => { const a = L[i * 3 + k], b = L[j * 3 + k]; return v * v * a + 2 * v * u * (a + b) * 0.56 + u * u * b; };
  return [q(0), q(1), q(2)];
}
