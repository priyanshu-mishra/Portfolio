import './window-seat.css';

/** A train window: dusk outside, the line going by, and a sun drawn with a finger on the fogged glass. */
const art = (
  <>
    <rect width="560" height="700" fill="#22303C" />
    <clipPath id="window-seat-pane"><rect x="112" y="92" width="336" height="476" rx="84" /></clipPath>
    <g clipPath="url(#window-seat-pane)">
      <rect x="112" y="92" width="336" height="476" fill="#4F5E96" />
      <rect x="112" y="210" width="336" height="200" fill="#B06A7E" />
      <rect x="112" y="272" width="336" height="140" fill="#F27E5A" />
      <circle cx="236" cy="300" r="58" fill="#FFD9A0" />
      <path d="M90 388 L176 292 L232 352 L312 262 L470 392 Z" fill="#4E4678" />
      <path d="M312 262 L344 289 L326 286 L312 300 L298 284 L283 292 Z" fill="#F3E9D8" />
      <rect x="112" y="380" width="336" height="200" fill="#8C9446" />
      <path d="M112 404 H448 V426 H112 Z M112 470 H448 V506 H112 Z" fill="#E09F45" />
      <path d="M112 532 H448 V568 H112 Z" fill="#5B3F33" />
      <g className="window-seat-far">
        <path d="M150 392 v-22 l16 -14 16 14 v22 Z M392 392 v-22 l16 -14 16 14 v22 Z M672 392 v-22 l16 -14 16 14 v22 Z" fill="#24213F" />
        <path d="M161 374 h10 v9 h-10 Z M403 374 h10 v9 h-10 Z" fill="#F2A65A" />
      </g>
      <g className="window-seat-near" stroke="#141526" fill="none">
        <path d="M112 156 Q280 214 448 156 Q616 214 784 156 M112 138 H784" strokeWidth="4" />
        <path d="M150 92 V568 M486 92 V568 M822 92 V568" strokeWidth="17" />
      </g>
      <ellipse cx="308" cy="364" rx="104" ry="92" fill="#DCE3EA" opacity="0.62" />
      <g fill="none" stroke="#7A3B4E" strokeWidth="15" strokeLinecap="round">
        <circle cx="308" cy="364" r="28" />
        <path d="M308 314 v-22 M355 349 l21 -7 M337 405 l13 18 M279 405 l-13 18 M261 349 l-21 -7" />
      </g>
    </g>
    <rect x="112" y="92" width="336" height="476" rx="84" fill="none" stroke="#0E141B" strokeWidth="16" />
    <rect x="102" y="82" width="356" height="496" rx="92" fill="none" stroke="#C99A5B" strokeWidth="5" />
    <path d="M250 92 h60 v30 q0 14 -30 14 t-30 -14 Z" fill="#2B1A14" />
  </>
);
export default art;
