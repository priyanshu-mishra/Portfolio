const art = (
  <>
    <defs><radialGradient id="safelight" cx=".5" cy="0" r=".9"><stop stopColor="#FF2A12" /><stop offset=".5" stopColor="#6A0D06" /><stop offset="1" stopColor="#120202" /></radialGradient></defs>
    <rect width="560" height="700" fill="url(#safelight)" /><path d="M0 120Q280 176 560 128" fill="none" stroke="#120202" strokeWidth="3" />
    <g className="print"><rect x="176" y="156" width="208" height="272" fill="#FFB4A2" /><g className="dev"><path d="M192 172h176v240H192z" fill="#7A1A10" /><circle cx="318" cy="232" r="24" fill="#FFB4A2" /><path d="M192 412v-84l52-62 44 56 32-34 48 58v66z" fill="#200403" /></g><path d="M272 138h16v34h-16z" fill="#120202" /></g>
  </>
);
export default art;
