import { drop, forward, tines, type Op, type Pt } from '../../rooms/marbling/logic';

/** A real nonpareil, worked out by the room's own mathematics: each patch is a drop carried through every later step. */
const INK = ['#22396E', '#A62F2A', '#F1ECDD', '#CC922C', '#2F7D6B', '#15171C'];
const drops = Array.from({ length: 34 }, (_, i) => drop((((i * 0.7548776662) % 1) - 0.5) * 1.15, (((i * 0.5698402909) % 1) - 0.5) * 1.45, 0.12 + ((i * 7) % 5) * 0.018, i % 6));
const combs: Op[] = [
  tines(0, 0, 0, 0.26, 0.34, 9, 0.06),
  tines(0, 0.17, Math.PI, 0.26, 0.34, 9, 0.06),
  tines(0, 0, -Math.PI / 2, 0.24, 0.17, 13, 0.035),
];
const ops = [...drops, ...combs];
const paths = drops.map((d, i) => {
  const at = (t: number) => ops.slice(i + 1).reduce<Pt>((p, op) => forward(op, p[0], p[1]), [d[1] + d[3] * Math.cos(t), d[2] + d[3] * Math.sin(t)]);
  let path = '';
  // cut the outline finer only where the combs have stretched it
  const walk = (a: number, A: Pt, b: number, B: Pt, depth: number) => {
    const m = (a + b) / 2, M = at(m);
    if (depth < 7 && Math.hypot(M[0] - (A[0] + B[0]) / 2, M[1] - (A[1] + B[1]) / 2) > 0.005) { walk(a, A, m, M, depth + 1); walk(m, M, b, B, depth + 1); }
    else path += ` ${Math.round(280 + B[0] * 500)} ${Math.round(330 + B[1] * 500)}`;
  };
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI, b = ((k + 1) / 24) * 2 * Math.PI; walk(a, at(a), b, at(b), 0); }
  return `M${path}Z`;
});

const art = (
  <>
    <rect width="560" height="700" fill="#D3E6EA" />
    {paths.map((d, i) => <path key={i} d={d} fill={INK[drops[i][4]]} />)}
  </>
);
export default art;
