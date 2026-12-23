import './loud-letters.css';

// "loud" drawn as plain geometry, stacked and shouting: each row a different width, like one variable axis pushed along
const word = (
  <>
    <rect x="0" y="0" width="34" height="140" />
    <path d="M94 40a50 50 0 1 0 .1 0zm0 32a18 18 0 1 1 -.1 0z" />
    <path d="M156 42h34v60a14 14 0 0 0 28 0v-60h34v60a48 48 0 0 1 -96 0z" />
    <path d="M312 40a50 50 0 1 0 28 92v8h34v-140h-34v48a50 50 0 0 0 -28 -8zm2 32a18 18 0 1 1 -.1 0z" />
  </>
);
const ROWS = [[60, 0.5, '#0A0A0A'], [146, 0.95, '#0038FF'], [266, 1.45, '#0A0A0A'], [438, 0.8, '#0038FF'], [544, 0.38, '#0A0A0A']] as const;

const art = (
  <g className="loud-letters-spine">
    {ROWS.map(([y, tall, fill], i) => (
      <g key={y} transform={`translate(93 ${y}) scale(1 ${tall})`} fill={fill}>
        <g className="loud-letters-row" style={{ animationDelay: `${i * -0.18}s` }}>{word}</g>
      </g>
    ))}
  </g>
);
export default art;
