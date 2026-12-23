import './one-line.css';

const LINE = 'M-20 470 C70 470 90 330 160 330 S215 430 262 400 S300 150 352 150 S420 330 470 320 S540 250 600 250';
const BEADS = [[160, 330], [215, 392], [262, 400], [300, 262], [352, 150], [404, 262], [470, 320]];
const ROAD = [['#5E57B5', 0], ['#8A6FC4', 1], ['#C77BB0', 2], ['#5E57B5', 3], ['#8A6FC4', 4], ['#5E57B5', 5]] as const;

const art = (
  <>
    <rect width="560" height="700" fill="#0B1038" />
    {[[90, 60], [210, 36], [318, 88], [420, 50], [250, 120], [500, 110], [170, 150], [340, 28]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.4" fill="#F5EFE0" />)}
    <circle cx="244" cy="206" r="46" fill="#FFD9E8" /><circle cx="224" cy="198" r="45" fill="#0B1038" />
    <path d="M0 330 C80 300 120 250 190 300 S300 270 360 240 S480 320 560 280 V700 H0Z" fill="#2B2A6B" />
    <path d="M0 420 C90 380 180 440 260 380 S420 420 560 370 V700 H0Z" fill="#35347F" />
    {ROAD.map(([c, i]) => <path key={i} d={`M${-60 + i * 112} 700 L${40 + i * 92} 500 H${130 + i * 92} L${48 + i * 112} 700Z`} fill={c} />)}
    <path d={LINE} transform="translate(9 16)" fill="none" stroke="#0B1038" strokeOpacity=".5" strokeWidth="26" strokeLinecap="round" />
    <path className="one-line-run" d={LINE} fill="none" stroke="#F5EFE0" strokeWidth="24" strokeLinecap="round" />
    {BEADS.map(([x, y], i) => <circle key={x} className="one-line-bead" style={{ animationDelay: `${0.32 + i * 0.2}s` }} cx={x} cy={y} r="17" fill="#FF9EC7" stroke="#0B1038" strokeWidth="5" />)}
  </>
);
export default art;
