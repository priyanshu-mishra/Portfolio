'use client';

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { METHOD_LABEL, fmtDay, useVarSeries, windowRange, type Level, type Method, type VarSeries } from './series';
import { useVarChoice, windowLabel, type VarWindow } from './store';
import { BASEL_WINDOW, baselExceptions, baselSummary, multiplier, zoneOf } from './stats';
import { VarControls, VarFrame, Widget, timeTicks } from './BacktestChart';
import './var.css';

const W = 640, H = 240, L = 30, R = 82, T = 12, B = 26;
const YMAX = 13;
const ROWS: { label: string; ks: number[] }[] = [
  { label: '0–4', ks: [0, 1, 2, 3, 4] }, { label: '5', ks: [5] }, { label: '6', ks: [6] }, { label: '7', ks: [7] },
  { label: '8', ks: [8] }, { label: '9', ks: [9] }, { label: '10+', ks: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] },
];
const ZONE_NAME = { green: 'Green', yellow: 'Yellow', red: 'Red' } as const;
const share = (a: number, n: number) => (n ? `${((100 * a) / n).toFixed(1)}%` : '–');

function Body({ d, method, level, win }: { d: VarSeries; method: Method; level: Level; win: VarWindow }) {
  const id = useId();
  const off = level !== 99;
  const [s, e] = windowRange(d.dates, win);
  const n = e - s;
  const ex = useMemo(() => baselExceptions(d.levels[99].breach[method]), [d, method]);
  const sum = useMemo(() => baselSummary(ex, s, e), [ex, s, e]);
  const x = (i: number) => L + ((i - s) / Math.max(1, n - 1)) * (W - L - R);
  const y = (k: number) => T + ((YMAX - Math.min(YMAX, k)) / YMAX) * (H - T - B);
  const first = Math.max(s, BASEL_WINDOW);

  let line = '';
  for (let t = first; t < e; t++) {
    const xt = x(t).toFixed(1), yt = y(ex[t]).toFixed(1);
    line += t === first ? `M${xt},${yt}` : `H${xt}V${yt}`;
  }
  if (line) line += `H${(W - R).toFixed(1)}`;

  const [cursor, setCursor] = useState(-1);
  const cur = cursor >= first && cursor < e ? cursor : sum.maxAt;
  const move = (t: number) => setCursor(Math.max(first, Math.min(e - 1, t)));
  const onKey = (ev: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 21, PageDown: -21 };
    if (ev.key in step) move(cur + step[ev.key]);
    else if (ev.key === 'Home') move(first);
    else if (ev.key === 'End') move(e - 1);
    else return;
    ev.preventDefault();
  };
  const onPointer = (ev: PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const vx = ((ev.clientX - r.left) / r.width) * W;
    move(Math.round(s + ((vx - L) / (W - L - R)) * (n - 1)));
  };

  const k = cur >= 0 ? ex[cur] : -1;
  const z = k >= 0 ? zoneOf(k) : null;
  const curText = k >= 0 ? `${fmtDay(d.dates[cur])}: ${k} exception${k === 1 ? '' : 's'} in the previous 250 days, ${ZONE_NAME[z!].toLowerCase()} zone, multiplier ${multiplier(k).toFixed(2)}` : 'No day in this window has 250 days of history.';
  const hasDays = sum.days > 0;

  return (
    <div className={off ? 'vw-off' : undefined}>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart vw-basel" aria-labelledby={`${id}-t`}
        role={off || !hasDays ? 'img' : 'slider'} tabIndex={off || !hasDays ? undefined : 0}
        aria-valuemin={off || !hasDays ? undefined : first} aria-valuemax={off || !hasDays ? undefined : e - 1} aria-valuenow={off || !hasDays ? undefined : cur}
        aria-valuetext={off || !hasDays ? undefined : curText}
        onKeyDown={off ? undefined : onKey} onPointerMove={off ? undefined : onPointer} onPointerDown={off ? undefined : onPointer}>
        <title id={`${id}-t`}>{off ? 'Basel traffic light: defined only for 99% VaR.' : `Basel traffic light for ${METHOD_LABEL[method]}, ${windowLabel(win)}: trailing 250-day exceptions; at most ${Math.max(0, sum.max)}.`}</title>
        <g aria-hidden="true">
          <rect x={L} y={y(4.5)} width={W - L - R} height={y(0) - y(4.5)} className="vw-z vw-zg" />
          <rect x={L} y={y(9.5)} width={W - L - R} height={y(4.5) - y(9.5)} className="vw-z vw-zy" />
          <rect x={L} y={T} width={W - L - R} height={y(9.5) - T} className="vw-z vw-zr" />
          <text x={W - R + 8} y={(y(0) + y(4.5)) / 2 + 3.5} className="tick">green</text>
          <text x={W - R + 8} y={(y(4.5) + y(9.5)) / 2 + 3.5} className="tick">yellow</text>
          <text x={W - R + 8} y={(y(9.5) + T) / 2 + 3.5} className="tick">red</text>
          {[0, 5, 10].map((t) => <text key={t} x={L - 6} y={y(t) + 3.5} textAnchor="end" className="tick">{t}</text>)}
          <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} className="axis" />
          {timeTicks(d, s, e).map(({ i, label }) => <text key={i} x={x(i)} y={H - 8} className="tick">{label}</text>)}
          {first > s && first < e && <rect x={L} y={T} width={x(first) - L} height={y(0) - T} className="vw-pre" />}
          {first > s && (
            <text x={first < e ? L + 6 : (L + W - R) / 2} y={T + 16} textAnchor={first < e ? 'start' : 'middle'} className="tick vw-pretext">
              {first < e ? 'no full year yet' : 'first 250 days: no full year of history'}
            </text>
          )}
          {!off && line && <path d={line} className="limit vw-step" key={`${method}${win}`} />}
          {!off && k >= 0 && (
            <g className="vw-cross">
              <line x1={x(cur)} x2={x(cur)} y1={T} y2={y(0)} />
              <circle cx={x(cur)} cy={y(k)} r={4} className={`vw-dot vw-dot-${z}`} />
            </g>
          )}
          {off && <text x={(L + W - R) / 2} y={(T + H - B) / 2} textAnchor="middle" className="tick vw-offtext">Defined only for 99% VaR over 250 days</text>}
        </g>
      </svg>
      {off ? (
        <p className="mono readout vw-readout" aria-live="polite">The Basel traffic light is defined only for 99% VaR over 250 trading days. Switch the level to 99% to see it.</p>
      ) : (
        <>
          <p className="mono readout vw-readout" aria-live="polite">
            {k >= 0 ? <><b>{fmtDay(d.dates[cur])}</b>: <b>{k}</b> exception{k === 1 ? '' : 's'} in the previous 250 trading days, <span className={`vw-zt vw-zt-${z}`}>{ZONE_NAME[z!].toLowerCase()} zone</span>, capital multiplier <b>{multiplier(k).toFixed(2)}</b>. Drag across the chart, or focus it and use the arrow keys.</> : curText}
          </p>
          {hasDays && (
            <div className="vw-shares" aria-label={`Share of days by zone: green ${share(sum.green, sum.days)}, yellow ${share(sum.yellow, sum.days)}, red ${share(sum.red, sum.days)}`} role="img">
              <div className="vw-sbar" aria-hidden="true">
                <span className="vw-zg" style={{ flexGrow: sum.green }} /><span className="vw-zy" style={{ flexGrow: sum.yellow }} /><span className="vw-zr" style={{ flexGrow: sum.red }} />
              </div>
              <p className="mono" aria-hidden="true">
                <span>green <b>{share(sum.green, sum.days)}</b></span> <span>yellow <b>{share(sum.yellow, sum.days)}</b></span> <span>red <b>{share(sum.red, sum.days)}</b></span>
                {' '}<span>of {sum.days.toLocaleString('en-GB')} days · max <b>{sum.max}</b> exceptions, first on {fmtDay(d.dates[sum.maxAt])}</span>
              </p>
            </div>
          )}
        </>
      )}
      <table className="vw-mult">
        <caption className="mono">Exceptions in 250 days, zone and capital multiplier{off ? '' : `; days of ${windowLabel(win)} at each count for ${METHOD_LABEL[method]}`}</caption>
        <thead><tr><th scope="col" className="mono">exceptions</th><th scope="col" className="mono">zone</th><th scope="col" className="mono">multiplier</th>{!off && <th scope="col" className="mono">days</th>}</tr></thead>
        <tbody>
          {ROWS.map((r) => {
            const days = r.ks.reduce((a, kk) => a + (sum.hist[kk] ?? 0), 0);
            const here = !off && k >= 0 && r.ks.includes(Math.min(k, 20));
            const zz = zoneOf(r.ks[0]);
            return (
              <tr key={r.label} className={here ? 'vw-here' : undefined} aria-current={here ? 'true' : undefined}>
                <th scope="row">{r.label}</th>
                <td><span className={`vw-zt vw-zt-${zz}`}>{zz}</span></td>
                <td>{multiplier(r.ks[0]).toFixed(2)}</td>
                {!off && <td>{days ? days.toLocaleString('en-GB') : '·'}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** The Basel traffic light: trailing 250-day exception count, zones and the capital multiplier. */
export function BaselWidget() {
  const st = useVarSeries();
  const c = useVarChoice();
  return (
    <Widget label="Basel traffic light">
      <VarControls />
      {st.status === 'ready'
        ? <Body d={st.data} method={c.method} level={c.level} win={c.window} />
        : <VarFrame w={W} h={H} failed={st.status === 'error'} lines={4} />}
    </Widget>
  );
}
