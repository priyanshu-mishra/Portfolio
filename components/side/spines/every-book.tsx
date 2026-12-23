const n = (k: number) => Array.from({ length: k }, (_, i) => i);
const r1 = (v: number) => Math.round(v * 10) / 10;
const hex = (r: number) => n(6).map((i) => `${r1(280 + r * Math.cos((i * Math.PI) / 3 + 0.12))},${r1(330 + r * 0.92 * Math.sin((i * Math.PI) / 3 + 0.12))}`).join(' ');

const art = (
  <>
    {n(7).map((i) => { const k = 0.6 ** i; return (
      <g key={i} className="floor" style={{ animationDelay: `${i * 0.05}s` }} opacity={1 - i * 0.12}>
        <polygon points={hex(400 * k)} fill="#1B2A22" stroke="#4A2C17" strokeWidth={100 * k} />
        {['#7A2B1E', '#2F5B46', '#C08A35'].map((c, j) => <polygon key={c} points={hex(406 * k)} fill="none" stroke={c} strokeWidth={62 * k} strokeDasharray={`${r1(9 * k)} ${r1(33 * k)}`} strokeDashoffset={r1(-j * 13 * k)} />)}
        <polygon points={hex(352 * k)} fill="none" stroke="#E2B04A" strokeWidth={r1(7 * k)} />
      </g>); })}
  </>
);
export default art;
