const n = (k: number) => Array.from({ length: k }, (_, i) => i);

const art = (
  <g transform="translate(0 -118)"><g className="disc">
    <circle cx="280" cy="330" r="276" fill="#111" />
    {n(15).map((i) => <circle key={i} cx="280" cy="330" r={118 + i * 10.4} fill="none" stroke="#FBF1DE" strokeOpacity={0.1 + 0.12 * ((i * 7) % 4)} strokeWidth="1.2" strokeDasharray={`${90 + i * 37} ${6 + (i % 3) * 5}`} />)}
    <circle cx="280" cy="330" r="98" fill="#FBF1DE" /><circle cx="280" cy="330" r="88" fill="none" stroke="#C8372D" strokeWidth="2" />
    <path d="M280 262v38M280 360v38" stroke="#C8372D" strokeWidth="14" /><circle cx="280" cy="330" r="8" fill="#C8372D" />
  </g></g>
);
export default art;
