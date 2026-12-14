'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { METHOD_LABEL, fmtInt, fmtP, num, splash, useVarSeries, windowRange, type Level, type Method, type VarSeries } from './series';
import { useVarChoice, windowLabel, type VarWindow } from './store';
import { christoffersen } from './stats';
import { VarControls, VarFrame, Widget, returnDay, rovingKey, timeTicks } from './BacktestChart';
import './var.css';

const W = 640, H = 190, L = 10, R = 10, Y0 = 140;
/** Breaches this many trading days apart or fewer are linked by an arc. */
const LINK = 10;

function Body({ d, method, level, win }: { d: VarSeries; method: Method; level: Level; win: VarWindow }) {
  const id = useId();
  const [s, e] = windowRange(d.dates, win);
  const n = e - s;
  const b = d.levels[level].breach[method];
  const p = level === 99 ? 0.01 : 0.05;
  const c = useMemo(() => christoffersen(b, p, s, e), [b, p, s, e]);

  const x = (i: number) => L + ((i - s) / Math.max(1, n - 1)) * (W - L - R);
  const { br, links } = useMemo(() => {
    const br: number[] = [];
    for (let i = s; i < e; i++) if (b[i]) br.push(i);
    const links: { a: number; z: number; gap: number }[] = [];
    for (let k = 1; k < br.length; k++) { const gap = br[k] - br[k - 1]; if (gap <= LINK) links.push({ a: br[k - 1], z: br[k], gap }); }
    return { br, links };
  }, [b, s, e]);

  const [active, setActive] = useState(-1);
  const refs = useRef(new Map<number, SVGGElement>());
  const at = links.findIndex((l) => l.a === active);
  const tab = at >= 0 ? at : 0;
  const pick = (k: number) => {
    const l = links[k];
    if (l.a === active) return;
    setActive(l.a);
    const f = (i: number) => (i - s) / Math.max(1, n - 1);
    splash(f(l.a), f(l.z));
  };
  const onKey = (ev: KeyboardEvent, k: number) => {
    const j = rovingKey(ev, k, links.length);
    if (j !== null && j !== k) refs.current.get(j)?.focus();
  };
  const sel = at >= 0 ? links[at] : null;
  const back = links.filter((l) => l.gap === 1).length;

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart vw-ribbon" role="group" aria-labelledby={`${id}-t`} aria-describedby={`${id}-h`}>
        <title id={`${id}-t`}>{`${METHOD_LABEL[method]}, ${level}%, ${windowLabel(win)}: ${br.length} breaches; ${links.length} pairs within ${LINK} trading days, ${back} back to back.`}</title>
        <desc id={`${id}-h`}>Arcs are focusable; arrow keys move between them.</desc>
        <g aria-hidden="true">
          <line x1={L} x2={W - R} y1={Y0} y2={Y0} className="axis" />
          {timeTicks(d, s, e).map(({ i, label }) => <text key={i} x={x(i)} y={H - 8} className="tick">{label}</text>)}
          {br.map((i) => <line key={i} x1={x(i)} x2={x(i)} y1={Y0 - 7} y2={Y0 + 7} className="vw-tick" />)}
        </g>
        <g role="listbox" aria-label={`${links.length} linked breach pairs`} aria-orientation="horizontal" key={`${method}${level}${win}`} className="vw-links">
          {links.map((l, k) => {
            const x1 = x(l.a), x2 = x(l.z);
            const h = 16 + 9 * l.gap;
            const path = `M${x1.toFixed(1)},${Y0}C${x1.toFixed(1)},${Y0 - h} ${x2.toFixed(1)},${Y0 - h} ${x2.toFixed(1)},${Y0}`;
            const on = sel?.a === l.a;
            return (
              <g key={l.a} ref={(el) => { if (el) refs.current.set(k, el); else refs.current.delete(k); }}
                role="option" aria-selected={on} tabIndex={k === tab ? 0 : -1}
                aria-label={`${returnDay(d, l.a)} and ${returnDay(d, l.z)}: ${l.gap} trading day${l.gap === 1 ? '' : 's'} apart${l.gap === 1 ? ', back to back' : ''}`}
                className={`vw-link${l.gap === 1 ? ' vw-n11' : ''}${on ? ' vw-on' : ''}`} style={{ ['--k' as string]: k }}
                onFocus={() => pick(k)} onPointerEnter={() => pick(k)} onKeyDown={(ev) => onKey(ev, k)}>
                <path d={path} className="vw-hitline" />
                <path d={path} className="vw-arc" />
                {on && <><circle cx={x1} cy={Y0} r={4} className="vw-end" /><circle cx={x2} cy={Y0} r={4} className="vw-end" /></>}
              </g>
            );
          })}
        </g>
      </svg>
      <p className="mono vw-legend" aria-hidden="true">
        <span className="vw-sw vw-sw-n11" /> back to back (counted in n<sub>11</sub>) <span className="vw-sw vw-sw-link" /> 2–{LINK} trading days apart (not seen by the test)
      </p>
      <p className="mono readout vw-readout" aria-live="polite">
        {sel ? (
          <>Breaches on <b>{returnDay(d, sel.a)}</b> and <b>{returnDay(d, sel.z)}</b>, {sel.gap} trading day{sel.gap === 1 ? '' : 's'} apart.
            {' '}{sel.gap === 1 ? 'Back to back: this pair is one of the n₁₁ transitions the test counts.' : 'The test does not see this pair: it looks only at back-to-back days.'}</>
        ) : links.length ? (
          <>Arcs join breaches {LINK} or fewer trading days apart: <b>{links.length}</b> pair{links.length === 1 ? '' : 's'}, <b>{back}</b> back to back. The test itself looks only at back-to-back days. Hover or tab to an arc.</>
        ) : (
          <>No two breaches fall within {LINK} trading days of each other here. The test itself looks only at back-to-back days.</>
        )}
      </p>
      {c.testable ? (
        <div className="vw-ind">
          <table className="vw-2x2">
            <caption className="mono">Day-to-day transitions, {fmtInt(n - 1)} pairs of consecutive days</caption>
            <thead>
              <tr><td /><th scope="col" className="mono">next day: no breach</th><th scope="col" className="mono">next day: breach</th><th scope="col" className="mono">rate</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row" className="mono">no breach</th><td>{fmtInt(c.n00)}</td><td>{c.n01}</td><td className="mono">π₀ = {c.pi0.toFixed(4)}</td></tr>
              <tr><th scope="row" className="mono">breach</th><td>{c.n10}</td><td className={c.n11 ? 'vw-hot' : undefined}>{c.n11}</td><td className="mono">π₁ = {c.pi1.toFixed(4)}</td></tr>
            </tbody>
          </table>
          <p className="mono readout vw-readout" aria-live="polite">
            After a calm day the chance of a breach is <b>{(100 * c.pi0).toFixed(2)}%</b>; after a breach it is <b>{(100 * c.pi1).toFixed(2)}%</b>.
            {' '}LR<sub>ind</sub> = <b>{num(c.lrInd, 3)}</b>, p = <b>{fmtP(c.pInd)}</b>: <span className={c.pInd < 0.05 ? 'vw-bad' : 'vw-ok'}>{c.pInd < 0.05 ? 'independence rejected at 5%' : 'independence not rejected at 5%'}</span>.
            {' '}Combined with Kupiec, LR<sub>cc</sub> = {num(c.pof, 3)} + {num(c.lrInd, 3)} = <b>{num(c.lrCc, 3)}</b>, p = <b>{fmtP(c.pCc)}</b>: <span className={c.pCc < 0.05 ? 'vw-bad' : 'vw-ok'}>{c.pCc < 0.05 ? 'rejected' : 'not rejected'}</span>.
          </p>
        </div>
      ) : (
        <p className="mono readout vw-readout">No breaches in this window, so there is nothing for the independence test to compare.</p>
      )}
    </>
  );
}

/** Christoffersen's independence test: do breaches arrive together? Arcs ("links") join nearby breaches. */
export function ChristoffersenWidget() {
  const st = useVarSeries();
  const c = useVarChoice();
  return (
    <Widget label="Christoffersen test">
      <VarControls />
      {st.status === 'ready'
        ? <Body d={st.data} method={c.method} level={c.level} win={c.window} />
        : <VarFrame w={W} h={H} failed={st.status === 'error'} lines={8} />}
    </Widget>
  );
}
