/** Five stave lines bent round into the five rows of an orchestra, the players in red where they sound. */
const RADII = [60, 115, 170, 225, 280];
const SEATS = [[0, 90], [1, 128], [1, 52], [2, 108], [2, 70], [3, 122], [3, 92], [3, 58], [4, 104], [4, 76], [2, 150], [3, 30]];

const art = (
  <>
    <rect width="560" height="700" fill="#F4F6F5" />
    {RADII.map((r) => <path key={r} d={`M${280 - r} 720V420A${r} ${r} 0 0 1 ${280 + r} 420V720`} fill="none" stroke="#101114" strokeWidth="2.5" />)}
    {SEATS.map(([row, deg], i) => {
      const x = 280 + RADII[row] * Math.cos((deg * Math.PI) / 180), y = 420 - RADII[row] * Math.sin((deg * Math.PI) / 180);
      return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} fill={i % 3 ? '#101114' : '#D00F3C'}><circle cy="-12" r="10" /><path d="M-15 0H15L9 25H-9Z" /></g>;
    })}
    <g className="pad"><circle cx="280" cy="420" r="18" fill="#D00F3C" /></g>
    <g className="hop" fill="#101114"><circle cx="280" cy="466" r="15" /><path d="M256 484H304L292 530H268Z" /><path d="M300 492 336 454" stroke="#101114" strokeWidth="7" /></g>
  </>
);
export default art;
