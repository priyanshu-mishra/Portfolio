import { drop, forward, tines, type Op, type Pt } from '../../rooms/marbling/logic';

/** A real nonpareil, worked out by the room's own mathematics: each patch is a drop carried through every later step. */
const INK = ['#22396E', '#A62F2A', '#F1ECDD', '#CC922C', '#2F7D6B', '#15171C'];
const drops = Array.from({ length: 34 }, (_, i) => drop((((i * 0.7548776662) % 1) - 0.5) * 1.05, (((i * 0.5698402909) % 1) - 0.5) * 1.35, 0.11 + ((i * 7) % 5) * 0.018, i % 6));
const combs: Op[] = [
  tines(0, 0, Math.PI / 2, 0.34, 0.26, 9, 0.045),
  tines(0.13, 0, -Math.PI / 2, 0.34, 0.26, 9, 0.045),
  tines(0, 0, 0, 0.3, 0.1, 23, 0.018),
];
const ops = [...drops, ...combs];
const paths = drops.map((d, i) => {
  let pts: Pt[] = Array.from({ length: 150 }, (_, k) => [d[1] + d[3] * Math.cos((k / 150) * 2 * Math.PI), d[2] + d[3] * Math.sin((k / 150) * 2 * Math.PI)]);
  for (const op of ops.slice(i + 1)) pts = pts.map((p) => forward(op, ...p));
  return 'M' + pts.map(([x, y]) => `${Math.round(280 + x * 500)} ${Math.round(330 + y * 500)}`).join('L') + 'Z';
});

const art = (
  <>
    <rect width="560" height="700" fill="#D3E6EA" />
    {paths.map((d, i) => <path key={i} d={d} fill={INK[drops[i][4]]} />)}
  </>
);
export default art;
