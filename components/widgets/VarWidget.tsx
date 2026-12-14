'use client';

import { useId, useState } from 'react';
import { setWorkCtrl, verb } from '@/components/stage/bridge';
import data from '@/content/data/aegis-var-2020.json';

/** Aegis's own published 99% VaR series for 2020 (MIT): next-day portfolio return against each method's limit. */
type Method = 'aci' | 'gaussian';
const METHODS: { id: Method; label: string; key: 'aci_var' | 'gaussian_var'; breach: 'aci_var_breach' | 'gaussian_var_breach' }[] = [
  { id: 'aci', label: 'Adaptive conformal', key: 'aci_var', breach: 'aci_var_breach' },
  { id: 'gaussian', label: 'RiskMetrics', key: 'gaussian_var', breach: 'gaussian_var_breach' },
];

const W = 640, H = 280, L = 44, R = 8, T = 10, B = 26;
const Y0 = -0.24, Y1 = 0.06;
const n = data.dates.length;
const x = (i: number) => L + (i / (n - 1)) * (W - L - R);
const y = (v: number) => T + ((Y1 - v) / (Y1 - Y0)) * (H - T - B);
const TICKS = [0.05, 0, -0.05, -0.1, -0.15, -0.2];
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const monthStart = MONTHS.map((_, m) => data.dates.findIndex((d) => Number(d.slice(5, 7)) === m + 1));

function stepPath(vals: number[]) {
  let d = '';
  vals.forEach((v, i) => {
    const xi = x(i), yi = y(Math.max(Y0, v));
    d += i === 0 ? `M${xi.toFixed(1)},${yi.toFixed(1)}` : `H${xi.toFixed(1)}V${yi.toFixed(1)}`;
  });
  return d;
}

const RETURNS = data.r_next.map((r, i) => `M${x(i).toFixed(1)},${y(0).toFixed(1)}V${y(r).toFixed(1)}`).join('');
const PATHS = Object.fromEntries(METHODS.map((m) => [m.id, stepPath(data[m.key])])) as Record<Method, string>;
const fmtDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function VarWidget() {
  const [method, setMethod] = useState<Method>('aci');
  const id = useId();
  const M = METHODS.find((m) => m.id === method)!;
  const breaches = data[M.breach].flatMap((b, i) => (b ? [i] : []));
  const expected = (n * 0.01).toFixed(1);

  return (
    <div className="widget">
      <div className="threads seg" role="group" aria-label="VaR method">
        {METHODS.map((m) => (
          <button key={m.id} type="button" className="thread" aria-pressed={method === m.id}
            onClick={() => { setMethod(m.id); setWorkCtrl({ varMethod: m.id, varConf: 99 }); verb('splash', { x01: 0.45 }); }}>
            {m.label}
          </button>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{`${M.label} 99% loss limit against daily returns, 2020: ${breaches.length} breaches in ${n} days.`}</title>
        {TICKS.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'axis' : 'grid'} />
            <text x={L - 6} y={y(v) + 3.5} textAnchor="end" className="tick">{`${Math.round(v * 100)}%`}</text>
          </g>
        ))}
        {monthStart.map((i, m) => i >= 0 && (
          <text key={m} x={x(i)} y={H - 8} className="tick">{MONTHS[m]}</text>
        ))}
        <path d={RETURNS} className="ret" />
        <path d={PATHS[method]} className="limit" />
        {breaches.map((i) => (
          <rect key={i} x={x(i) - 3} y={y(data.r_next[i]) - 3} width={6} height={6} className="breach" />
        ))}
      </svg>
      <p className="mono readout" aria-live="polite">
        <b>{M.label}</b>: {breaches.length} breach{breaches.length === 1 ? '' : 'es'} in {n} trading days (a perfect 99% limit expects about {expected}).
        {breaches.length > 0 && <> Breach days: {breaches.map((i) => fmtDate(data.dates[i])).join(', ')}.</>}
      </p>
    </div>
  );
}
