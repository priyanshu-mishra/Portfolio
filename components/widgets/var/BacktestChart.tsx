'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { METHOD_LABEL, METHODS, fmtDay, fmtDayShort, fmtInt, pct, splash, useVarSeries, windowRange, type Level, type Method, type VarSeries } from './series';
import { setChoice, useVarChoice, WINDOWS, windowLabel, type VarWindow } from './store';
import './var.css';

/* ── shared by the four VaR widgets ─────────────────────────────────────────── */

const SHORT: Record<Method, string> = {
  split: 'Split', rolling: 'Rolling', aci: 'ACI', dtaci: 'DtACI',
  gaussian: 'RiskMetrics', hist: 'Historical sim.', garch: 'GARCH(1,1)-t', gjr: 'GJR-GARCH-t', fhs: 'FHS',
};
const FAMILIES: { name: string; methods: Method[] }[] = [
  { name: 'Conformal', methods: METHODS.slice(0, 4) as Method[] },
  { name: 'Classical', methods: METHODS.slice(4) as Method[] },
];

function Seg<T extends string | number>({ label, options, value, onPick, text }: {
  label: string; options: readonly T[]; value: T; onPick: (v: T) => void; text: (v: T) => string;
}) {
  return (
    <div className="threads seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" className="thread" aria-pressed={value === o} onClick={() => onPick(o)}>{text(o)}</button>
      ))}
    </div>
  );
}

/** Method, level and window, bound to the shared store. */
export function VarControls({ method = true, level = true, window = true }: { method?: boolean; level?: boolean; window?: boolean }) {
  const c = useVarChoice();
  return (
    <div className="vw-ctl">
      {method && (
        <div className="vw-row">
          <span className="mono vw-k" aria-hidden="true">Method</span>
          <div className="vw-fams">
            {FAMILIES.map((f) => (
              <div key={f.name} className="vw-fam">
                <span className="mono vw-f" aria-hidden="true">{f.name}</span>
                <div className="threads seg" role="group" aria-label={`${f.name} VaR methods`}>
                  {f.methods.map((m) => (
                    <button key={m} type="button" className="thread" title={METHOD_LABEL[m]} aria-pressed={c.method === m} onClick={() => setChoice({ method: m })}>
                      {SHORT[m]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {(level || window) && (
        <div className="vw-row vw-row2">
          {level && (
            <div className="vw-pair">
              <span className="mono vw-k" aria-hidden="true">Level</span>
              <Seg<Level> label="Confidence level" options={[99, 95]} value={c.level} onPick={(v) => setChoice({ level: v })} text={(v) => `${v}%`} />
            </div>
          )}
          {window && (
            <div className="vw-pair">
              <span className="mono vw-k" aria-hidden="true">Window</span>
              <Seg<VarWindow> label="Test window" options={WINDOWS} value={c.window} onPick={(v) => setChoice({ window: v })} text={(v) => (v === 'all' ? 'All' : v)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Loading and error state: an empty frame with the chart's own aspect ratio, so nothing moves when data lands. */
export function VarFrame({ w, h, failed, lines = 2 }: { w: number; h: number; failed?: boolean; lines?: number }) {
  return (
    <>
      <svg viewBox={`0 0 ${w} ${h}`} className="chart vw-empty" aria-hidden="true">
        <line x1={0} x2={w} y1={h - 26} y2={h - 26} className="grid" />
        <text x={w / 2} y={h / 2} textAnchor="middle" className="tick">{failed ? 'The series could not be loaded.' : 'Loading the Aegis series…'}</text>
      </svg>
      <p className="mono readout vw-readout" style={{ minHeight: `${lines * 1.55}em` }} role={failed ? 'alert' : undefined}>
        {failed ? 'The published series could not be fetched. Reload the page to try again.' : ' '}
      </p>
    </>
  );
}

/** Roving tabindex: the index an arrow, Home or End key moves to, or null for other keys. */
export function rovingKey(e: KeyboardEvent, i: number, count: number): number | null {
  const k = e.key;
  let j: number | null = null;
  if (k === 'ArrowRight' || k === 'ArrowDown') j = Math.min(count - 1, i + 1);
  else if (k === 'ArrowLeft' || k === 'ArrowUp') j = Math.max(0, i - 1);
  else if (k === 'Home') j = 0;
  else if (k === 'End') j = count - 1;
  if (j !== null) e.preventDefault();
  return j;
}

/** Axis labels along the window: years for the full period, month initials for one year. */
export function timeTicks(d: VarSeries, s: number, e: number): { i: number; label: string }[] {
  const out: { i: number; label: string }[] = [];
  const all = e - s > 300;
  const M = 'JFMAMJJASOND';
  for (let i = s; i < e; i++) {
    const prev = i > s ? d.dates[i - 1] : '';
    if (all) { if (d.dates[i].slice(0, 4) !== prev.slice(0, 4)) out.push({ i, label: d.dates[i].slice(0, 4) }); }
    else if (d.dates[i].slice(5, 7) !== prev.slice(5, 7)) out.push({ i, label: M[Number(d.dates[i].slice(5, 7)) - 1] });
  }
  return out;
}

/** The trading day a row's return falls on (the row is the forecast date). */
export const returnDay = (d: VarSeries, i: number) => (i + 1 < d.dates.length ? fmtDay(d.dates[i + 1]) : `the trading day after ${fmtDay(d.dates[i])}`);

export function Widget({ children, label }: { children: ReactNode; label: string }) {
  return <div className="widget vw" role="group" aria-label={label}>{children}</div>;
}

/* ── BacktestChart ──────────────────────────────────────────────────────────── */

const W = 640, H = 300, L = 46, R = 10, T = 22, B = 26;

function niceRange(lo: number, hi: number) {
  const span = hi - lo;
  const step = span > 0.15 ? 0.05 : span > 0.07 ? 0.02 : 0.01;
  return { y0: Math.floor(lo / step) * step, y1: Math.max(step, Math.ceil(hi / step) * step), step };
}

function Chart({ d, method, level, win }: { d: VarSeries; method: Method; level: Level; win: VarWindow }) {
  const id = useId();
  const [s, e] = windowRange(d.dates, win);
  const n = e - s;
  const v = d.levels[level].var[method];
  const b = d.levels[level].breach[method];

  const geo = useMemo(() => {
    let lo = 0, hi = 0;
    for (let i = s; i < e; i++) { lo = Math.min(lo, d.r[i], v[i]); hi = Math.max(hi, d.r[i]); }
    const { y0, y1, step } = niceRange(lo, hi);
    const x = (i: number) => L + ((i - s) / Math.max(1, n - 1)) * (W - L - R);
    const y = (val: number) => T + ((y1 - Math.max(y0, Math.min(y1, val))) / (y1 - y0)) * (H - T - B);
    let ret = '', lim = '';
    for (let i = s; i < e; i++) {
      const xi = x(i).toFixed(1);
      ret += `M${xi},${y(0).toFixed(1)}V${y(d.r[i]).toFixed(1)}`;
      lim += i === s ? `M${xi},${y(v[i]).toFixed(1)}` : `H${xi}V${y(v[i]).toFixed(1)}`;
    }
    const ticks: number[] = [];
    for (let t = y0; t <= y1 + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
    const br: number[] = [];
    for (let i = s; i < e; i++) if (b[i]) br.push(i);
    return { x, y, ret, lim, ticks, br };
  }, [d, v, b, s, e, n]);

  const [active, setActive] = useState(-1);
  const refs = useRef(new Map<number, SVGGElement>());
  const at = geo.br.indexOf(active);
  const tab = at >= 0 ? active : geo.br[0];

  const pick = (i: number) => {
    if (i === active) return;
    setActive(i);
    splash((i - s) / Math.max(1, n - 1));
  };
  const onKey = (ev: KeyboardEvent, k: number) => {
    const j = rovingKey(ev, k, geo.br.length);
    if (j === null || j === k) return;
    const i = geo.br[j];
    refs.current.get(i)?.focus();
  };

  const p = level === 99 ? 0.01 : 0.05;
  const label = METHOD_LABEL[method];
  const sel = at >= 0 ? active : -1;
  const ax = sel >= 0 ? geo.x(sel) : 0;

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart vw-chart" role="group" aria-labelledby={`${id}-t`} aria-describedby={`${id}-h`}>
        <title id={`${id}-t`}>{`${label}, ${level}% one-day VaR against next-day returns, ${windowLabel(win)}: ${geo.br.length} breaches in ${fmtInt(n)} trading days.`}</title>
        <desc id={`${id}-h`}>Breach squares are focusable; arrow keys move between them.</desc>
        <g aria-hidden="true">
          {geo.ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={geo.y(t)} y2={geo.y(t)} className={t === 0 ? 'axis' : 'grid'} />
              <text x={L - 6} y={geo.y(t) + 3.5} textAnchor="end" className="tick">{t === 0 ? '0%' : pct(t, 0)}</text>
            </g>
          ))}
          {timeTicks(d, s, e).map(({ i, label: l }) => <text key={i} x={geo.x(i)} y={H - 8} className="tick">{l}</text>)}
          <path d={geo.ret} className="ret" />
          <path d={geo.lim} className="limit vw-limit" />
          {sel >= 0 && (
            <g className="vw-cross">
              <line x1={ax} x2={ax} y1={T - 8} y2={H - B} />
              <text x={Math.min(W - R, Math.max(L, ax))} y={T - 11} textAnchor={ax > W - 110 ? 'end' : ax < L + 60 ? 'start' : 'middle'} className="tick vw-tag">
                {fmtDayShort(d.dates[sel + 1] ?? d.dates[sel])}
              </text>
            </g>
          )}
        </g>
        <g role="listbox" aria-label={`${geo.br.length} breach days`} aria-orientation="horizontal" key={`${method}${level}${win}`} className="vw-breaches">
          {geo.br.map((i, k) => {
            const xi = geo.x(i), yi = geo.y(d.r[i]);
            return (
              <g key={i} ref={(el) => { if (el) refs.current.set(i, el); else refs.current.delete(i); }}
                role="option" aria-selected={i === sel} tabIndex={i === tab ? 0 : -1}
                aria-label={`Breach ${k + 1} of ${geo.br.length}: ${returnDay(d, i)}, return ${pct(d.r[i])}, limit ${pct(v[i])}`}
                className="vw-b" style={{ ['--k' as string]: k }}
                onFocus={() => pick(i)} onPointerEnter={() => pick(i)} onKeyDown={(ev) => onKey(ev, k)}>
                <rect x={xi - 8} y={T} width={16} height={H - T - B} className="vw-hit" />
                <rect x={xi - 3.5} y={yi - 3.5} width={7} height={7} className="breach" />
              </g>
            );
          })}
        </g>
      </svg>
      <p className="mono readout vw-readout" aria-live="polite">
        {sel >= 0 ? (
          <>Breach <b>{at + 1} of {geo.br.length}</b>. On {returnDay(d, sel)} the portfolio returned <b>{pct(d.r[sel])}</b> against a limit of <b>{pct(v[sel])}</b>, set the trading day before. Arrow keys step through the breaches.</>
        ) : (
          <><b>{label}</b>, {level}%, {windowLabel(win)}: <b>{geo.br.length}</b> breach{geo.br.length === 1 ? '' : 'es'} in {fmtInt(n)} trading days; a perfect {level}% limit expects about {(n * p).toFixed(1)}. Hover or tab to a breach for its day.</>
        )}
      </p>
    </>
  );
}

/** Aegis's published VaR backtest: next-day return bars, the method's loss limit as a step line, breaches as squares. */
export function BacktestChart() {
  const st = useVarSeries();
  const c = useVarChoice();
  return (
    <Widget label="VaR backtest chart">
      <VarControls />
      {st.status === 'ready'
        ? <Chart d={st.data} method={c.method} level={c.level} win={c.window} />
        : <VarFrame w={W} h={H} failed={st.status === 'error'} />}
    </Widget>
  );
}
