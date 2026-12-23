const n = (k: number) => Array.from({ length: k }, (_, i) => i);
const r1 = (v: number) => Math.round(v * 10) / 10;

const art = (
  <>{n(7).map((c) => { const cx = [280, 170, 400, 250, 330, 120, 450][c], cy = [330, 170, 210, 510, 90, 420, 480][c]; return (
    <g key={c} className="cell" style={{ transformOrigin: `${cx}px ${cy}px`, animationDuration: `${7 + c * 1.6}s`, animationDirection: c % 2 ? 'reverse' : 'normal' }}>
      {n(46).map((i) => { const a = i * 2.399963, d = i < 26 ? 5.6 * Math.sqrt(i) : 46 + (i % 5) * 4; return <circle key={i} cx={r1(cx + d * Math.cos(a))} cy={r1(cy + d * Math.sin(a) * (c % 3 ? 1 : 0.78))} r={i < 26 ? 3.6 : 2.4} fill={i < 26 ? ['#5CFFC9', '#FFD166', '#8AB4FF', '#FF7AA8'][c % 4] : '#DDF5EE'} />; })}
    </g>); })}</>
);
export default art;
