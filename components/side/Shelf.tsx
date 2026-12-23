import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { ROOMS, type RoomSlug } from '@/content/rooms';
import './shelf.css';

/**
 * The way into the side quests: eight spines, each in its room's own paper, type and drawing. The drawings are
 * 560 by 700 and centred, so opening a spine uncovers more of the picture instead of stretching it. They hold
 * still until someone reaches for them.
 */
const n = (k: number) => Array.from({ length: k }, (_, i) => i);
const r1 = (v: number) => Math.round(v * 10) / 10;
const hex = (r: number) => n(6).map((i) => `${r1(280 + r * Math.cos((i * Math.PI) / 3 + 0.12))},${r1(330 + r * 0.92 * Math.sin((i * Math.PI) / 3 + 0.12))}`).join(' ');
const NODES = [[280, 110], [150, 210], [300, 250], [430, 200], [210, 370], [350, 400], [110, 450], [270, 530], [440, 510]], LINKS = [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [2, 5], [3, 5], [4, 6], [4, 7], [5, 7], [5, 8], [1, 2]];
const PADS = new Set([1, 6, 8, 11, 13, 18, 20, 23, 25, 30, 32, 35]);

const ART: Record<RoomSlug, ReactNode> = {
  sympathetic: <>
    {n(14).map((i) => { const x = 28 + i * 39, thick = i % 2 === 0; return (
      <g key={i} transform={`translate(${x} 0)`}>
        <path className="string" style={{ animationDelay: `${-i * 0.037}s`, animationDuration: `${0.16 + i * 0.013}s` }} d={`M0 74 Q${thick ? 15 : 8} 350 0 700`} fill="none" stroke={thick ? '#F3DFC1' : '#D9902F'} strokeWidth={thick ? 2.2 : 1} />
        {thick && <circle cy="52" r="13" fill="#D9902F" />}{thick && <path d="M-7 45 7 59" stroke="#1A0D0A" strokeWidth="3" />}
      </g>); })}
    <rect x="0" y="72" width="560" height="7" rx="3" fill="#F3DFC1" />
  </>,
  offbeat: n(40).map((i) => { const x = 60 + (i % 5) * 90, y = 46 + Math.floor(i / 5) * 78, on = PADS.has(i); return (
    <g key={i} transform={`translate(${x + (on && i % 3 === 0 ? 9 : 0)} ${y})`}><rect width="76" height="64" rx="8" fill={on ? '#FF4B1F' : '#C4C1B4'} /><rect className={on ? 'pad' : undefined} style={{ animationDelay: `${(i % 5) * 0.14 + (i % 3) * 0.05}s` }} width="76" height="64" rx="8" fill="#17181A" opacity={on ? 0 : 0.06} /></g>); }),
  'the-record': <g transform="translate(0 -118)"><g className="disc">
    <circle cx="280" cy="330" r="276" fill="#111" />
    {n(15).map((i) => <circle key={i} cx="280" cy="330" r={118 + i * 10.4} fill="none" stroke="#FBF1DE" strokeOpacity={0.1 + 0.12 * ((i * 7) % 4)} strokeWidth="1.2" strokeDasharray={`${90 + i * 37} ${6 + (i % 3) * 5}`} />)}
    <circle cx="280" cy="330" r="98" fill="#FBF1DE" /><circle cx="280" cy="330" r="88" fill="none" stroke="#C8372D" strokeWidth="2" />
    <path d="M280 262v38M280 360v38" stroke="#C8372D" strokeWidth="14" /><circle cx="280" cy="330" r="8" fill="#C8372D" />
  </g></g>,
  darkroom: <>
    <defs><radialGradient id="safelight" cx=".5" cy="0" r=".9"><stop stopColor="#FF2A12" /><stop offset=".5" stopColor="#6A0D06" /><stop offset="1" stopColor="#120202" /></radialGradient></defs>
    <rect width="560" height="700" fill="url(#safelight)" /><path d="M0 120Q280 176 560 128" fill="none" stroke="#120202" strokeWidth="3" />
    <g className="print"><rect x="176" y="156" width="208" height="272" fill="#FFB4A2" /><g className="dev"><path d="M192 172h176v240H192z" fill="#7A1A10" /><circle cx="318" cy="232" r="24" fill="#FFB4A2" /><path d="M192 412v-84l52-62 44 56 32-34 48 58v66z" fill="#200403" /></g><path d="M272 138h16v34h-16z" fill="#120202" /></g>
  </>,
  position: <>
    {LINKS.map(([a, b]) => <path key={`${a}-${b}`} d={`M${NODES[a]}L${NODES[b]}`} stroke="#14161C" strokeWidth="3" />)}
    {NODES.map(([x, y], i) => (i > 5 ? <path key={i} d={`M${x} ${y - 25}l25 25-25 25-25-25z`} fill="#EFEBE1" stroke="#14161C" strokeWidth="5" /> : <circle key={i} cx={x} cy={y} r="21" fill="#EFEBE1" stroke="#14161C" strokeWidth="5" />))}
    <circle className="move" cx="280" cy="110" r="21" fill="#1F4FD8" />
  </>,
  careful: <>
    <path d={n(7).map((i) => `M${i * 93} 0V700M0 ${40 + i * 93}H560`).join('')} stroke="#1B1B1B" strokeOpacity=".16" strokeWidth="2" />
    <g transform="translate(0 -150)"><g className="hop"><ellipse cx="280" cy="330" rx="86" ry="78" fill="#E8308A" stroke="#1B1B1B" strokeWidth="9" />
      {[246, 314].map((x) => <g key={x}><circle cx={x} cy="312" r="25" fill="#fff" stroke="#1B1B1B" strokeWidth="6" /><circle className="eye" cx={x} cy="312" r="9" fill="#1B1B1B" /></g>)}
      <path className="mouth" d="M256 366h48" stroke="#1B1B1B" strokeWidth="8" strokeLinecap="round" /></g></g>
  </>,
  'small-rules': n(7).map((c) => { const cx = [280, 170, 400, 250, 330, 120, 450][c], cy = [330, 170, 210, 510, 90, 420, 480][c]; return (
    <g key={c} className="cell" style={{ transformOrigin: `${cx}px ${cy}px`, animationDuration: `${7 + c * 1.6}s`, animationDirection: c % 2 ? 'reverse' : 'normal' }}>
      {n(46).map((i) => { const a = i * 2.399963, d = i < 26 ? 5.6 * Math.sqrt(i) : 46 + (i % 5) * 4; return <circle key={i} cx={r1(cx + d * Math.cos(a))} cy={r1(cy + d * Math.sin(a) * (c % 3 ? 1 : 0.78))} r={i < 26 ? 3.6 : 2.4} fill={i < 26 ? ['#5CFFC9', '#FFD166', '#8AB4FF', '#FF7AA8'][c % 4] : '#DDF5EE'} />; })}
    </g>); }),
  'every-book': <>
    {n(7).map((i) => { const k = 0.6 ** i; return (
      <g key={i} className="floor" style={{ animationDelay: `${i * 0.05}s` }} opacity={1 - i * 0.12}>
        <polygon points={hex(400 * k)} fill="#1B2A22" stroke="#4A2C17" strokeWidth={100 * k} />
        {['#7A2B1E', '#2F5B46', '#C08A35'].map((c, j) => <polygon key={c} points={hex(406 * k)} fill="none" stroke={c} strokeWidth={62 * k} strokeDasharray={`${r1(9 * k)} ${r1(33 * k)}`} strokeDashoffset={r1(-j * 13 * k)} />)}
        <polygon points={hex(352 * k)} fill="none" stroke="#E2B04A" strokeWidth={r1(7 * k)} />
      </g>); })}
  </>,
};

export function Shelf() {
  return (
    <ul className="shelf" aria-label="Side quests">
      {ROOMS.map((r) => (
        <li key={r.slug} style={{ background: r.paper, color: r.ink, '--spine': r.paper } as CSSProperties}>
          <Link href={`/side/${r.slug}`} data-spine={r.slug} prefetch={false}>
            <svg viewBox="0 0 560 700" aria-hidden="true">{ART[r.slug]}</svg>
            <span className="spine-text" style={{ background: `linear-gradient(to top, ${r.paper} 22%, ${r.paper}CC 48%, ${r.paper}00 88%)` }}>
              <b>{r.title}</b><span>{r.line}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
