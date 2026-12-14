'use client';

import { useId, useState } from 'react';
import { setWorkCtrl } from '@/components/stage/bridge';

/**
 * Illustrative only, not the study's data: one interest-only loan under a parallel rate shock.
 * NOI 75, debt 1,000, base rate 5.0%; DSCR = NOI / interest; covenant 1.20x.
 */
const NOI = 75, DEBT = 1000, BASE = 0.05, COVENANT = 1.2;
const dscr = (bp: number) => NOI / (DEBT * (BASE + bp / 10000));
/** The shock at which DSCR meets the covenant exactly. */
const BREAK_BP = (NOI / COVENANT / DEBT - BASE) * 10000;

const W = 640, H = 220, L = 44, R = 10, T = 12, B = 28;
const Y0 = 0.9, Y1 = 1.6;
const x = (bp: number) => L + (bp / 200) * (W - L - R);
const y = (v: number) => T + ((Y1 - v) / (Y1 - Y0)) * (H - T - B);
const CURVE = Array.from({ length: 41 }, (_, i) => i * 5).map((bp, i) => `${i ? 'L' : 'M'}${x(bp).toFixed(1)},${y(dscr(bp)).toFixed(1)}`).join('');

export function DscrWidget() {
  const [bp, setBp] = useState(0);
  const id = useId();
  const v = dscr(bp);
  const rate = (BASE + bp / 10000) * 100;
  const below = v < COVENANT;

  return (
    <div className="widget">
      <p className="mono flag">Illustrative numbers, not the study’s data.</p>
      <label className="mono slider" htmlFor={`${id}-r`}>
        Rate shock <b>+{bp}bp</b>
        <input id={`${id}-r`} type="range" min={0} max={200} step={5} value={bp}
          onChange={(e) => { const next = Number(e.target.value); setBp(next); setWorkCtrl({ dcShockBp: next }); }}
          aria-valuetext={`plus ${bp} basis points, DSCR ${v.toFixed(2)}`} />
      </label>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{`DSCR falls from ${dscr(0).toFixed(2)}x at +0bp to ${dscr(200).toFixed(2)}x at +200bp; it crosses the 1.20x covenant at about +${Math.round(BREAK_BP)}bp.`}</title>
        {[1.0, 1.2, 1.4, 1.6].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className={t === COVENANT ? 'covenant' : 'grid'} />
            <text x={L - 6} y={y(t) + 3.5} textAnchor="end" className="tick">{`${t.toFixed(2)}x`}</text>
          </g>
        ))}
        {[0, 50, 100, 150, 200].map((t) => <text key={t} x={x(t)} y={H - 8} textAnchor="middle" className="tick">{`+${t}`}</text>)}
        <text x={W - R} y={y(COVENANT) - 6} textAnchor="end" className="tick">covenant 1.20x</text>
        <line x1={x(BREAK_BP)} x2={x(BREAK_BP)} y1={T} y2={H - B} className="grid" />
        <path d={CURVE} className="limit" />
        <line x1={x(bp)} x2={x(bp)} y1={T} y2={H - B} className="axis" />
        <rect x={x(bp) - 4} y={y(v) - 4} width={8} height={8} className={below ? 'breach' : 'dot'} />
      </svg>
      <p className="mono readout" aria-live="polite">
        Rate {rate.toFixed(2)}% · interest {(DEBT * rate / 100).toFixed(1)} · DSCR <b>{v.toFixed(2)}x</b> · {below ? 'covenant breached' : 'above covenant'}.
        {' '}The covenant is crossed beyond +{Math.round(BREAK_BP)}bp.
      </p>
    </div>
  );
}
