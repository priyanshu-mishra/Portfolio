/** A slowly turning ring of text around a down arrow; the whole badge is a link to the Path. */
export function ScrollBadge() {
  return (
    <a href="#path" className="scrollbadge" aria-label="Scroll to the path">
      <svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true" focusable="false">
        <defs>
          <path id="badge-ring" d="M48,48 m-36,0 a36,36 0 1,1 72,0 a36,36 0 1,1 -72,0" />
        </defs>
        <g className="scrollbadge-ring">
          <text>
            <textPath href="#badge-ring" textLength="224" lengthAdjust="spacing">Scroll · to explore · the path ·</textPath>
          </text>
        </g>
        <circle cx="48" cy="48" r="20" fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d="M48 39v17M41.5 50 48 56.5 54.5 50" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
      </svg>
    </a>
  );
}
