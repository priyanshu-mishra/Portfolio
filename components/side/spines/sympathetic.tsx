const n = (k: number) => Array.from({ length: k }, (_, i) => i);

const art = (
  <>
    {n(14).map((i) => { const x = 28 + i * 39, thick = i % 2 === 0; return (
      <g key={i} transform={`translate(${x} 0)`}>
        <path className="string" style={{ animationDelay: `${-i * 0.037}s`, animationDuration: `${0.16 + i * 0.013}s` }} d={`M0 74 Q${thick ? 15 : 8} 350 0 700`} fill="none" stroke={thick ? '#F3DFC1' : '#D9902F'} strokeWidth={thick ? 2.2 : 1} />
        {thick && <circle cy="52" r="13" fill="#D9902F" />}{thick && <path d="M-7 45 7 59" stroke="#1A0D0A" strokeWidth="3" />}
      </g>); })}
    <rect x="0" y="72" width="560" height="7" rx="3" fill="#F3DFC1" />
  </>
);
export default art;
