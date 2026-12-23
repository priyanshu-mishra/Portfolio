const n = (k: number) => Array.from({ length: k }, (_, i) => i);
const PADS = new Set([1, 6, 8, 11, 13, 18, 20, 23, 25, 30, 32, 35]);

const art = (
  <>{n(40).map((i) => { const x = 60 + (i % 5) * 90, y = 46 + Math.floor(i / 5) * 78, on = PADS.has(i); return (
    <g key={i} transform={`translate(${x + (on && i % 3 === 0 ? 9 : 0)} ${y})`}><rect width="76" height="64" rx="8" fill={on ? '#FF4B1F' : '#C4C1B4'} /><rect className={on ? 'pad' : undefined} style={{ animationDelay: `${(i % 5) * 0.14 + (i % 3) * 0.05}s` }} width="76" height="64" rx="8" fill="#17181A" opacity={on ? 0 : 0.06} /></g>); })}</>
);
export default art;
