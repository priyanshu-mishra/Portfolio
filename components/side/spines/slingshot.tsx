import './slingshot.css';

// an orrery plate: a brass sun, one planet on its arm, and the long curve that steals its speed
const art = (
  <>
    <g fill="none" stroke="#FFCF5C" strokeOpacity="0.55" strokeWidth="3">
      <circle cx="280" cy="300" r="140" />
      <circle cx="280" cy="300" r="250" strokeDasharray="3 14" />
    </g>
    <circle cx="280" cy="300" r="58" fill="#FFCF5C" />
    <circle cx="280" cy="300" r="40" fill="none" stroke="#FF5470" strokeWidth="12" strokeDasharray="3 13" strokeLinecap="round" />
    <g className="slingshot-arm">
      <path d="M280 300 L280 440" stroke="#FFCF5C" strokeWidth="7" />
      <circle cx="286" cy="446" r="36" fill="#FF5470" />
      <circle cx="280" cy="440" r="36" fill="#F4EBFF" />
      <path d="M280 404 A36 36 0 0 1 280 476 A18 36 0 0 0 280 404 Z" fill="#2B1055" />
    </g>
    <path className="slingshot-slow" d="M120 610 C150 530 220 510 290 505" fill="none" stroke="#A58BFF" strokeWidth="14" strokeLinecap="round" />
    <path d="M290 505 C380 498 425 445 432 365" fill="none" stroke="#FF5470" strokeWidth="14" strokeLinecap="round" />
    <path d="M432 365 C445 230 380 100 220 60" fill="none" stroke="#FFCF5C" strokeWidth="14" strokeLinecap="round" />
    <path d="M192 52 L232 46 L222 76 Z" fill="#F4EBFF" />
  </>
);
export default art;
