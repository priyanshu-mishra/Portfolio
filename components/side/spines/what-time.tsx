import './what-time.css';

// One big dial among the gears of the cabinet, its hands at ten past ten, the second hand going round on hover.
const TAU = Math.PI * 2;
const r1 = (v: number) => Math.round(v * 10) / 10;
const cog = (cx: number, cy: number, r: number, n: number) => Array.from({ length: n * 4 }, (_, i) => {
  const a = ((i - 0.5) / (n * 4)) * TAU, q = i % 4 < 2 ? r * 1.13 : r * 0.9;
  return `${r1(cx + Math.cos(a) * q)},${r1(cy + Math.sin(a) * q)}`;
}).join(' ');
const hand = (deg: number, len: number) => ({ x2: r1(280 + Math.sin((deg * Math.PI) / 180) * len), y2: r1(300 - Math.cos((deg * Math.PI) / 180) * len) });

const art = (
  <>
    <polygon className="what-time-a" points={cog(430, 130, 104, 16)} fill="#0C2A20" />
    <circle cx="430" cy="130" r="28" fill="#BFE3D0" />
    <polygon className="what-time-b" points={cog(128, 520, 130, 20)} fill="#C93A14" />
    <circle cx="128" cy="520" r="34" fill="#BFE3D0" />
    <circle cx="280" cy="300" r="178" fill="#FBF7EE" stroke="#0C2A20" strokeWidth="26" />
    {Array.from({ length: 12 }, (_, i) => <line key={i} x1="280" y1="158" x2="280" y2={i % 3 ? 176 : 198} stroke="#0C2A20" strokeWidth={i % 3 ? 8 : 16} transform={`rotate(${i * 30} 280 300)`} />)}
    <line x1="280" y1="300" {...hand(304, 92)} stroke="#0C2A20" strokeWidth="26" strokeLinecap="round" />
    <line x1="280" y1="300" {...hand(60, 130)} stroke="#0C2A20" strokeWidth="18" strokeLinecap="round" />
    <g className="what-time-sec"><line x1="280" y1="336" x2="280" y2="164" stroke="#C93A14" strokeWidth="9" /></g>
    <circle cx="280" cy="300" r="17" fill="#C93A14" />
  </>
);
export default art;
