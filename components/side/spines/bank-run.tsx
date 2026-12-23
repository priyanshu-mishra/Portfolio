import './bank-run.css';

const n = (k: number) => Array.from({ length: k }, (_, i) => i);
/** A guilloche ring: one closed line woven about a radius. */
const ring = (r: number, depth: number, petals: number, phase: number) =>
  n(241).map((i) => {
    const t = (i / 240) * Math.PI * 2, q = r + depth * Math.sin(petals * t + phase);
    return `${i ? 'L' : 'M'}${(280 + q * Math.cos(t)).toFixed(1)},${(330 + q * Math.sin(t)).toFixed(1)}`;
  }).join('') + 'Z';
const band = (r: number, depth: number, petals: number) => n(4).map((i) => ring(r, depth, petals, (i * Math.PI) / 2)).join('');

/** The rosette mid-unravel: its bands turn while two threads whip away to the lenders. */
const art = (
  <g fill="none">
    <path className="bank-run-thread" d="M280,330 C430,300 300,120 500,96 S560,40 640,20" stroke="#B3124F" strokeWidth="9" />
    <path className="bank-run-thread" d="M280,330 C130,380 260,560 60,590 S0,660 -60,690" stroke="#B3124F" strokeWidth="9" />
    <g className="bank-run-turn">
      <path d={band(205, 30, 11)} stroke="#8F5E0E" strokeWidth="3" />
      <path d={band(140, 24, 9)} stroke="#1D6650" strokeWidth="3" />
      <path d={n(6).map((i) => ring(62, 24, 7, i * 1.05)).join('')} stroke="#2A1240" strokeWidth="2.5" />
      <path d={ring(248, 7, 44, 0)} stroke="#2A1240" strokeWidth="5" />
    </g>
    <path d={ring(318, 10, 30, 0)} stroke="#2A1240" strokeWidth="3" />
  </g>
);
export default art;
