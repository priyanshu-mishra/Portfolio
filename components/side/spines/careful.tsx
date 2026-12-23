const n = (k: number) => Array.from({ length: k }, (_, i) => i);

const art = (
  <>
    <path d={n(7).map((i) => `M${i * 93} 0V700M0 ${40 + i * 93}H560`).join('')} stroke="#1B1B1B" strokeOpacity=".16" strokeWidth="2" />
    <g transform="translate(0 -150)"><g className="hop"><ellipse cx="280" cy="330" rx="86" ry="78" fill="#E8308A" stroke="#1B1B1B" strokeWidth="9" />
      {[246, 314].map((x) => <g key={x}><circle cx={x} cy="312" r="25" fill="#fff" stroke="#1B1B1B" strokeWidth="6" /><circle className="eye" cx={x} cy="312" r="9" fill="#1B1B1B" /></g>)}
      <path className="mouth" d="M256 366h48" stroke="#1B1B1B" strokeWidth="8" strokeLinecap="round" /></g></g>
  </>
);
export default art;
