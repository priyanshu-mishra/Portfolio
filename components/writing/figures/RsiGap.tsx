'use client';

import { useState } from 'react';
import { SPAN, gap, progress } from './rsi';

const LOW = -12;
const num = (v: number) => (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(0));
const slider = { display: 'block', width: '100%', height: 44, margin: 0, accentColor: 'var(--acc2)' } as const;

export function RsiGap() {
  const [delay, setDelay] = useState(3);
  const [g, setG] = useState(2);
  const top = progress(SPAN, g);
  const x = (m: number) => 14 + (m / SPAN) * 300;
  // Rounded: Node and the browser disagree on the last digit of a power, which breaks hydration.
  const y = (v: number) => Math.round((186 - ((v - LOW) / (top - LOW)) * 172) * 10) / 10;
  const line = (d: number) => Array.from({ length: SPAN * 2 + 1 }, (_, i) => `${i ? 'L' : 'M'}${x(i / 2).toFixed(1)} ${y(progress(i / 2 - d, g))}`).join('');
  const months = (v: number) => `${num(v)} month${num(v) === '1' ? '' : 's'}`;
  const pace = g === 1 ? 'stays the same' : `multiplies by ${g} each year`;
  const result = `After two years the pace is ${num(g ** 2)} times today’s. A delay of ${months(delay)} then hides ${months(gap(delay, g))} of progress at today’s pace.`;
  return (
    <figure className="plate">
      <svg viewBox="0 0 360 228" role="img" aria-label={`Two curves over ${SPAN} months, for the newest internal model and a public model ${months(delay)} behind it, when the pace of progress ${pace}. ${result}`}>
        <path d={`M14 ${y(0)}H314`} stroke="var(--line)" />
        <path d={line(0)} fill="none" stroke="var(--fg)" strokeWidth={1.8} />
        <path d={line(delay)} fill="none" stroke="var(--fg)" strokeWidth={1.8} strokeDasharray="5 4" />
        <path d={`M${x(SPAN)} ${y(top)}V${y(progress(SPAN - delay, g))}`} stroke="var(--acc2)" strokeWidth={3} />
        <text x={x(SPAN) + 7} y={(y(top) + y(progress(SPAN - delay, g))) / 2 + 4}>gap</text>
        <text x={14} y={14}>solid: newest internal model</text>
        <text x={14} y={32}>dashed: public model</text>
        {[0, 6, 12, 18, 24].map((m) => <text key={m} x={x(m)} y={204} textAnchor="middle">{m}</text>)}
        <text x={164} y={224} textAnchor="middle">months from now (height: progress)</text>
      </svg>
      <label style={{ display: 'block', marginTop: 12 }}>
        Delay before the public gets it: <b>{months(delay)}</b>
        <input type="range" min={0} max={12} step={1} value={delay} aria-valuetext={months(delay)} onChange={(e) => setDelay(+e.target.value)} style={slider} />
      </label>
      <label style={{ display: 'block' }}>
        The pace of progress <b>{pace}</b>
        <input type="range" min={1} max={8} step={0.5} value={g} aria-valuetext={pace} onChange={(e) => setG(+e.target.value)} style={slider} />
      </label>
      <p aria-live="polite" style={{ margin: '8px 0 0' }}>{result}</p>
      <figcaption>A drawing of the arithmetic, not a forecast. Both sliders are free assumptions. The public model is taken to be the internal one, a fixed time later. The vertical scale stretches to fit, so compare the gap with the height of the curves. With the delay held still, a faster pace makes the gap larger.</figcaption>
    </figure>
  );
}
