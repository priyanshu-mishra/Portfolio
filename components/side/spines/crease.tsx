import './crease.css';

/** A Miura fold seen from above: one sheet, two shades and the pale back showing where it turns over. */
const COLS = 4, ROWS = 5;
const at = (i: number, j: number) => `${70 + i * 105 + (j % 2) * 42},${60 + j * 112 - (i % 2) * 46}`;
const face = (i: number, j: number) => `${at(i, j)} ${at(i + 1, j)} ${at(i + 1, j + 1)} ${at(i, j + 1)}`;
const FILL = ['#1F3FC4', '#4263E8', '#FBF1EA', '#14288A'];

const art = (
  <g className="crease-sheet">
    <path d="M110 90L520 110L540 640L120 650Z" fill="#3A0F1E" opacity="0.18" />
    {Array.from({ length: COLS * ROWS }, (_, k) => {
      const i = k % COLS, j = Math.floor(k / COLS);
      return <polygon key={k} points={face(i, j)} fill={FILL[(i % 2) + 2 * (j % 2)]} stroke="#3A0F1E" strokeWidth="3" strokeLinejoin="round" />;
    })}
  </g>
);
export default art;
