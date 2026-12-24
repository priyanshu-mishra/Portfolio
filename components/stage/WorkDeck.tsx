'use client';

import { useEffect, useRef, useState } from 'react';
import { live, on, setWorkCtrl, verb } from './bridge';
import { TELLINGS } from '@/content/tellings';
import { READINGS, stacks } from './form-data';

const NAMES = ['Aegis: risk', 'Apex Arena', 'Naval telemetry', 'Data-centre finance', 'Kodu', 'Aegis: credit', 'Better with Less', 'Veritas'] as const;
const VAR_METHODS: { id: 'aci' | 'dtaci' | 'gaussian' | 'garch' | 'hist'; label: string }[] = [
  { id: 'aci', label: 'ACI' },
  { id: 'dtaci', label: 'DtACI' },
  { id: 'gaussian', label: 'RiskMetrics' },
  { id: 'garch', label: 'GARCH(1,1)-t' },
  { id: 'hist', label: 'Hist sim' },
];

export function WorkDeck({ proj }: { proj: number }) {
  // a copy, not live.workCtrl itself: the React Compiler caches reads of a module object and would never repaint
  const [wc, setWc] = useState(() => ({ ...live.workCtrl }));
  const holdRaf = useRef<number | null>(null);
  const holding = useRef(false);

  useEffect(() => on('hud', () => setWc({ ...live.workCtrl })), []);
  useEffect(() => () => { if (holdRaf.current !== null) cancelAnimationFrame(holdRaf.current); }, []);

  const active = proj;

  function startHold() {
    if (holding.current || live.workCtrl.creditState === 'approved') return;
    holding.current = true;
    const t0 = performance.now() - live.workCtrl.creditHold * 900;
    const step = () => {
      if (!holding.current) return;
      const p = Math.min(1, (performance.now() - t0) / 900);
      setWorkCtrl({ creditHold: p });
      if (p < 1) holdRaf.current = requestAnimationFrame(step);
      else {
        holding.current = false;
        holdRaf.current = null;
      }
    };
    holdRaf.current = requestAnimationFrame(step);
  }

  function stopHold() {
    holding.current = false;
    if (holdRaf.current !== null) {
      cancelAnimationFrame(holdRaf.current);
      holdRaf.current = null;
    }
    if (live.workCtrl.creditHold < 0.98 && live.workCtrl.creditState !== 'approved') {
      setWorkCtrl({ creditHold: 0 });
    }
  }

  const navalAlerts = READINGS.filter((a) => a >= wc.navalThreshold).length;
  const dcRate = 0.05 + wc.dcShockBp / 10000;
  const dcBreached = stacks(wc.dcShockBp).filter((s) => s.broken).length;

  return (
    <section className="work-deck" aria-label={`${NAMES[active]}: change the scene`}>
      {active === 0 && (
        <>
          <p className="mono wd-note">The wall is one method’s loss limit, day by day, for 1,741 days. Red thorns are the days that broke through it.</p>
          <div className="wd-bar">
            {([99, 95] as const).map((c) => (
              <button key={c} type="button" className="thread" aria-pressed={wc.varConf === c}
                onClick={() => { setWorkCtrl({ varConf: c }); verb('splash', { x01: 0.35 }); }}>
                {c}% VaR
              </button>
            ))}
            {VAR_METHODS.map((m) => (
              <button key={m.id} type="button" className="thread" aria-pressed={wc.varMethod === m.id}
                onClick={() => { setWorkCtrl({ varMethod: m.id }); verb('splash', { x01: 0.55 }); }}>
                {m.label}
              </button>
            ))}
            <button type="button" className="thread" onClick={() => verb('scan', { x01: 0.5, axis: [1, 0, 0] })}>
              Scan breaches
            </button>
          </div>
          <p className="mono wd-readout" aria-live="polite">
            {VAR_METHODS.find((m) => m.id === wc.varMethod)?.label} at {wc.varConf}%.
          </p>
        </>
      )}

      {active === 1 && (
        <>
          <p className="mono wd-note">A simulated order book as a stadium. The pit is this moment, each ring behind it is a moment earlier, and the stands are as high as the queue. Buyers and sellers sit apart.</p>
          <div className="wd-bar">
            <button type="button" className="thread" onClick={() => setWorkCtrl({ apexAction: 'order', apexSeq: wc.apexSeq + 1 })}>
              Place order
            </button>
            <button type="button" className="thread" onClick={() => setWorkCtrl({ apexAction: 'crash', apexSeq: wc.apexSeq + 1 })}>
              Crash on cue
            </button>
            <button type="button" className="thread" onClick={() => setWorkCtrl({ apexAction: 'replay', apexSeq: wc.apexSeq + 1 })}>
              Replay seed 42
            </button>
          </div>
          <p className="mono wd-readout" aria-live="polite">
            {wc.apexAction === 'none' ? 'Playing from the first tick.' : wc.apexAction === 'order' ? 'An order lands and the book flinches.' : wc.apexAction === 'crash' ? 'Jumped to the crash.' : 'Replaying from the first tick, the same way every time.'}
          </p>
        </>
      )}

      {active === 2 && (
        <>
          <p className="mono wd-note">The ship and its 28 readings are made up, because the client’s are not public. Each mast is one reading. What stands above the threshold turns red.</p>
          <label className="mono slider wd-slider">
            Threshold <b>{wc.navalThreshold.toFixed(2)}</b>
            <input type="range" min={0.20} max={0.90} step={0.02} value={wc.navalThreshold}
              onChange={(e) => setWorkCtrl({ navalThreshold: Number(e.target.value) })}
              aria-valuetext={`Threshold ${wc.navalThreshold.toFixed(2)}, ${navalAlerts} alerts`} />
          </label>
          <p className="mono wd-readout" aria-live="polite">
            <b>{navalAlerts}</b> of 28 readings raise an alert at {wc.navalThreshold.toFixed(2)}.
          </p>
        </>
      )}

      {active === 3 && (
        <>
          <p className="mono wd-note">Thirteen made-up financings: senior debt, mezzanine, equity. The study’s own figures are not public yet.</p>
          <label className="mono slider wd-slider">
            Rate shock <b>+{wc.dcShockBp}bp</b>
            <input type="range" min={0} max={250} step={5} value={wc.dcShockBp}
              onChange={(e) => setWorkCtrl({ dcShockBp: Number(e.target.value) })}
              aria-valuetext={`Plus ${wc.dcShockBp} basis points, ${dcBreached} breached`} />
          </label>
          <p className="mono wd-readout" aria-live="polite">
            At {(dcRate * 100).toFixed(2)}%, <b>{dcBreached}</b> of 13 fall below 1.20x debt cover.
          </p>
        </>
      )}

      {active === 4 && (
        <>
          <p className="mono wd-note">Two ledgers. Each transfer leaves one as a debit and lands in the other as an equal credit.</p>
          <div className="wd-bar">
            <button type="button" className="thread" onClick={() => setWorkCtrl({ koduSeq: wc.koduSeq + 1, koduPairs: wc.koduPairs + 1 })}>
              Send a transfer
            </button>
          </div>
          <p className="mono wd-readout" aria-live="polite">
            <b>{wc.koduPairs}</b> transfers sent. The two sides still sum to zero.
          </p>
        </>
      )}

      {active === 6 && (
        <>
          <p className="mono wd-note">Three test receipts from the project’s own demo. The small cube is the 1.72M model that reads them. The large one is the 494M model at the same scale.</p>
          <div className="wd-bar">
            <button type="button" className="thread" onClick={() => setWorkCtrl({ readSeq: wc.readSeq + 1 })}>Read all three</button>
          </div>
          <p className="mono wd-readout" aria-live="polite">{wc.readSeq ? 'Walmart and Netflix are right. Southwest Airlines is wrong: it was Southwest Vacations.' : 'One at a time, for ever.'}</p>
        </>
      )}

      {active === 7 && (
        <>
          <p className="mono wd-note">One story goes in, five tellings come out. The story and the headlines are invented. Pick one to read it on its own, with the words that carry an opinion marked.</p>
          <div className="wd-bar">
            {TELLINGS.map(({ side: name }, k) => (
              <button key={name} type="button" className="thread" aria-pressed={wc.veritasPick === k} onClick={() => setWorkCtrl({ veritasPick: wc.veritasPick === k ? -1 : k })}>{name}</button>
            ))}
          </div>
        </>
      )}

      {active === 5 && (
        <>
          <p className="mono wd-note">A recorded run: 23 claims, traced through 18 calculations and 57 pieces of evidence to 11 filings.</p>
          <div className="wd-bar">
            <button type="button" className="thread" onClick={() => setWorkCtrl({ creditRunSeq: wc.creditRunSeq + 1, creditState: 'verifying', creditHold: 0 })}>
              Run 9-check verifier
            </button>
            <label className="mono wd-check">
              <input type="checkbox" checked={wc.creditStale}
                onChange={(e) => setWorkCtrl({ creditStale: e.target.checked, creditState: 'idle', creditHold: 0 })} />
              Change the memo first
            </label>
            <button type="button" className="btn wd-hold"
              onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') startHold(); }}
              onKeyUp={stopHold}>
              {wc.creditState === 'approved' ? 'Revision signed' : wc.creditState === 'stale409' ? 'Refused, hold to retry' : `Hold to approve (${Math.round(wc.creditHold * 100)}%)`}
            </button>
          </div>
          <p className="mono wd-readout" aria-live="polite">
            {{ idle: 'Waiting for a check or a signature.', verifying: 'Checking every number against its source.', repair: 'One claim failed. The memo goes back for repair.', approved: 'Signed. The approval belongs to this exact revision.', stale409: 'Refused: the memo changed after you read it.' }[wc.creditState]}
          </p>
        </>
      )}
    </section>
  );
}
