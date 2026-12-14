'use client';

import { useId, useMemo } from 'react';
import { METHOD_LABEL, fmtInt, fmtP, num, useVarSeries, windowRange, type Level, type Method, type VarSeries } from './series';
import { useVarChoice, windowLabel, type VarWindow } from './store';
import { kupiec, CHI2_1_95 } from './stats';
import { VarControls, VarFrame, Widget } from './BacktestChart';
import './var.css';

const W = 640, H = 220, L = 14, R = 14, T = 30, B = 28;

/** ln with at most 5 significant decimals, for the substituted formula. */
const ln = (v: number) => `ln ${Number(v.toPrecision(5))}`;

function Body({ d, method, level, win }: { d: VarSeries; method: Method; level: Level; win: VarWindow }) {
  const id = useId();
  const [s, e] = windowRange(d.dates, win);
  const b = d.levels[level].breach[method];
  const n = e - s;
  let x = 0;
  for (let i = s; i < e; i++) x += b[i];
  const p = level === 99 ? 0.01 : 0.05;
  const k = useMemo(() => kupiec(n, x, p), [n, x, p]);
  const [a, z] = k.range;

  // k range shown: the acceptance band and x, with some air
  const lo = Math.max(0, Math.min(a, x) - 3);
  let hi = Math.min(n, Math.max(z, x) + 3);
  if (hi - lo < 14) hi = Math.min(n, lo + 14);
  const cnt = hi - lo + 1;
  const bw = (W - L - R) / cnt;
  const cx = (kk: number) => L + (kk - lo + 0.5) * bw;
  let pmax = 0;
  for (let kk = lo; kk <= hi; kk++) pmax = Math.max(pmax, k.pmf[kk]);
  const bh = (v: number) => (v / pmax) * (H - T - B) * 0.8;
  const every = cnt > 60 ? 10 : cnt > 28 ? 5 : cnt > 14 ? 2 : 1;
  const tooFew = k.reject && x < k.expected;

  const pi = x / n;
  const verdict = k.reject
    ? `Rejected at the 5% level: ${tooFew ? 'too few' : 'too many'} breaches for a ${level}% limit.`
    : 'Not rejected at the 5% level.';

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart vw-pmf" role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{`Binomial distribution of breach counts for a perfect ${level}% model over ${n} days. Kupiec accepts ${a} to ${z}; observed ${x}.`}</title>
        <rect x={cx(a) - bw / 2} y={T - 14} width={(z - a + 1) * bw} height={H - B - T + 14} className="vw-band" />
        <text x={cx(a) - bw / 2 + 4} y={T - 4} className="tick vw-bandlabel">{`Kupiec accepts ${a}–${z}`}</text>
        <line x1={L + (k.expected - lo + 0.5) * bw} x2={L + (k.expected - lo + 0.5) * bw} y1={T - 14} y2={H - B} className="vw-exp" />
        {Array.from({ length: cnt }, (_, j) => {
          const kk = lo + j;
          const h = bh(k.pmf[kk]);
          const inBand = kk >= a && kk <= z;
          return <rect key={kk} x={cx(kk) - bw * 0.36} y={H - B - h} width={bw * 0.72} height={h}
            className={kk === x ? (k.reject ? 'vw-obs vw-obs-bad' : 'vw-obs') : inBand ? 'vw-bar' : 'vw-bar vw-out'} />;
        })}
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="axis" />
        {Array.from({ length: cnt }, (_, j) => lo + j).filter((kk) => kk % every === 0).map((kk) => (
          <text key={kk} x={cx(kk)} y={H - 8} textAnchor="middle" className="tick">{kk}</text>
        ))}
        <text x={cx(x)} y={H - B - Math.max(bh(k.pmf[x]), bh(pmax) * (Math.abs(x - k.expected) < 3 ? 1 : 0)) - 8} textAnchor={cx(x) > W - 60 ? 'end' : cx(x) < 60 ? 'start' : 'middle'} className="tick vw-xlabel">{`x = ${x}`}</text>
      </svg>
      <p className="mono vw-legend" aria-hidden="true">
        <span className="vw-sw vw-sw-band" /> counts Kupiec accepts <span className="vw-sw vw-sw-exp" /> expected n·p = {k.expected.toFixed(1)} <span className={`vw-sw ${k.reject ? 'vw-sw-bad' : 'vw-sw-obs'}`} /> observed
      </p>
      <p className="mono readout vw-readout" aria-live="polite">
        <b>{METHOD_LABEL[method]}</b>, {windowLabel(win)}: <b>{x}</b> breach{x === 1 ? '' : 'es'} in {fmtInt(n)} days; a perfect {level}% model expects {k.expected.toFixed(1)} (Kupiec accepts {a} to {z}).
        {' '}LR<sub>POF</sub> = <b>{num(k.lr, 3)}</b>, p = <b>{fmtP(k.pValue)}</b>. <span className={k.reject ? 'vw-bad' : 'vw-ok'}>{verdict}</span>
      </p>
      <p className="mono vw-formula">
        <span className="vw-fk">LR<sub>POF</sub></span> = −2[(n−x)·ln(1−p) + x·ln p] + 2[(n−x)·ln(1−x/n) + x·ln(x/n)]
        <br />= −2[{n - x}·{ln(1 - p)} + {x}·{ln(p)}] + 2[{n - x}·{ln(1 - pi)} + {x === 0 ? '0' : `${x}·${ln(pi)}`}] = <b>{num(k.lr, 3)}</b>
        <br />p = P(χ²₁ &gt; {num(k.lr, 3)}) = <b>{fmtP(k.pValue)}</b>; rejected when LR ≥ {CHI2_1_95.toFixed(3)}
      </p>
    </>
  );
}

/** Kupiec's proportion-of-failures test on the chosen method, level and window. */
export function KupiecWidget() {
  const st = useVarSeries();
  const c = useVarChoice();
  return (
    <Widget label="Kupiec test">
      <VarControls />
      {st.status === 'ready'
        ? <Body d={st.data} method={c.method} level={c.level} win={c.window} />
        : <VarFrame w={W} h={H} failed={st.status === 'error'} lines={6} />}
    </Widget>
  );
}
