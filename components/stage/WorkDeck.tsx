'use client';

import { useEffect, useRef, useState } from 'react';
import { live, on, setProj, setWorkCtrl, verb } from './bridge';

const NAMES = ['Aegis: risk', 'Apex Arena', 'Naval telemetry', 'Data-centre finance', 'Kodu', 'Aegis: credit'] as const;
const VAR_METHODS: { id: 'aci' | 'dtaci' | 'gaussian' | 'garch' | 'hist'; label: string }[] = [
  { id: 'aci', label: 'ACI' },
  { id: 'dtaci', label: 'DtACI' },
  { id: 'gaussian', label: 'RiskMetrics' },
  { id: 'garch', label: 'GARCH(1,1)-t' },
  { id: 'hist', label: 'Hist sim' },
];

// Deterministic counts matching districts.ts geometry
const SPIKE_AMPS = Array.from({ length: 28 }, (_, i) =>
  0.16 + (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) * 0.78,
);
const DC_RATIOS = Array.from({ length: 13 }, (_, i) => {
  const t = i / 12;
  const noi = 64 + (i % 5) * 4.5 + t * 18;
  const debt = 980 - (i % 4) * 45 + (1 - t) * 140;
  return { noi, debt };
});

export function WorkDeck({ proj, compact = false }: { proj?: number; compact?: boolean }) {
  const [hudTick, setHudTick] = useState(0);
  const holdRaf = useRef<number | null>(null);
  const holding = useRef(false);

  useEffect(() => on('hud', () => setHudTick((n) => n + 1)), []);
  useEffect(() => () => { if (holdRaf.current !== null) cancelAnimationFrame(holdRaf.current); }, []);
  void hudTick;

  const active = proj ?? live.proj;
  const wc = live.workCtrl;

  function pickDistrict(k: number) {
    setProj(k);
  }

  function startHold() {
    if (holding.current || wc.creditState === 'approved') return;
    holding.current = true;
    const t0 = performance.now() - wc.creditHold * 900;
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
    if (wc.creditHold < 0.98 && wc.creditState !== 'approved') {
      setWorkCtrl({ creditHold: 0 });
    }
  }

  if (compact && (active < 0 || active > 5)) {
    return (
      <div className="work-deck compact" aria-label="Work district selector">
        <span className="mono wd-note">District instrument: hover a project above or inspect one directly:</span>
        <div className="wd-bar" role="group" aria-label="District preview">
          {NAMES.map((name, k) => (
            <button key={name} type="button" className="thread" aria-pressed={false} onClick={() => pickDistrict(k)}>
              {name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const navalAlerts = SPIKE_AMPS.filter((a) => a >= wc.navalThreshold).length;
  const dcRate = 0.05 + wc.dcShockBp / 10000;
  const dcBreached = DC_RATIOS.filter(({ noi, debt }) => noi / (debt * dcRate) < 1.2).length;

  return (
    <section className={`work-deck${compact ? ' compact' : ''}`} aria-label={`${NAMES[active]} 3D controls`}>
      <div className="wd-head">
        <span className="mono wd-title">Stage instrument · {NAMES[active]}</span>
        {compact && (
          <div className="wd-bar" role="group" aria-label="District switcher">
            {NAMES.map((name, k) => (
              <button key={name} type="button" className="thread" aria-pressed={active === k} onClick={() => pickDistrict(k)}>
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {active === 0 && (
        <>
          <p className="mono wd-note">Real published series (1,741 days, 2020–2026) · breach pillars update with method &amp; confidence.</p>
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
            Showing {wc.varConf}% VaR surface · active breach lasers: <b>{wc.varMethod.toUpperCase()}</b> · Basel floor bands below.
          </p>
        </>
      )}

      {active === 1 && (
        <>
          <p className="mono wd-note">Simulated order book — deterministic JS canyon preview (Rust kernel carries SHA-256 proof).</p>
          <div className="wd-bar">
            <button type="button" className="thread" onClick={() => setWorkCtrl({ apexAction: 'order', apexSeq: wc.apexSeq + 1, apexHash: '0x9a14f2c8' })}>
              Place order
            </button>
            <button type="button" className="thread" onClick={() => setWorkCtrl({ apexAction: 'crash', apexSeq: wc.apexSeq + 1, apexHash: '0x3b80d17e' })}>
              Crash on cue
            </button>
            <button type="button" className="thread" onClick={() => setWorkCtrl({ apexAction: 'replay', apexSeq: wc.apexSeq + 1, apexHash: '0x7c3e91a4' })}>
              Replay seed 42
            </button>
          </div>
          <p className="mono wd-readout" aria-live="polite">
            Action: <b>{wc.apexAction}</b> · replay digest <code>{wc.apexHash}</code> · bids (−X) vs asks (+X) around mid-price laser.
          </p>
        </>
      )}

      {active === 2 && (
        <>
          <p className="mono wd-note">Synthetic sensor field · naval client pipelines and thresholds are non-public.</p>
          <label className="mono slider wd-slider">
            Threshold <b>{wc.navalThreshold.toFixed(2)}</b>
            <input type="range" min={0.20} max={0.90} step={0.02} value={wc.navalThreshold}
              onChange={(e) => setWorkCtrl({ navalThreshold: Number(e.target.value) })}
              aria-valuetext={`Threshold ${wc.navalThreshold.toFixed(2)}, ${navalAlerts} alerts`} />
          </label>
          <p className="mono wd-readout" aria-live="polite">
            <b>{navalAlerts}</b> of 28 synthetic spikes exceed threshold {wc.navalThreshold.toFixed(2)}.
          </p>
        </>
      )}

      {active === 3 && (
        <>
          <p className="mono wd-note">Illustrative capital stacks (13 structures, 3 strata, 1.20x covenant plane; study data non-public).</p>
          <label className="mono slider wd-slider">
            Rate shock <b>+{wc.dcShockBp}bp</b>
            <input type="range" min={0} max={250} step={5} value={wc.dcShockBp}
              onChange={(e) => setWorkCtrl({ dcShockBp: Number(e.target.value) })}
              aria-valuetext={`Plus ${wc.dcShockBp} basis points, ${dcBreached} breached`} />
          </label>
          <p className="mono wd-readout" aria-live="polite">
            Rate {(dcRate * 100).toFixed(2)}% · <b>{dcBreached}</b> of 13 illustrative towers below 1.20x DSCR covenant.
          </p>
        </>
      )}

      {active === 4 && (
        <>
          <p className="mono wd-note">Simulated dual-rail settlement · bank settlement is simulated in Kodu.</p>
          <div className="wd-bar">
            <button type="button" className="thread" onClick={() => setWorkCtrl({ koduSeq: wc.koduSeq + 1, koduPairs: wc.koduPairs + 1 })}>
              Settle paired entry
            </button>
          </div>
          <p className="mono wd-readout" aria-live="polite">
            <b>{wc.koduPairs}</b> paired debits/credits settled across bridge · ledger delta <b>0.00</b>.
          </p>
        </>
      )}

      {active === 5 && (
        <>
          <p className="mono wd-note">Replay of a recorded run · 3 issuers (UPS, VOD, CMCSA) · 8/8 periods · 9-check verifier.</p>
          <label className="mono slider wd-slider">
            As-of cutoff <b>{wc.creditAsOf}/8</b>
            <input type="range" min={1} max={8} step={1} value={wc.creditAsOf}
              onChange={(e) => setWorkCtrl({ creditAsOf: Number(e.target.value) })}
              aria-valuetext={`As-of period ${wc.creditAsOf} of 8`} />
          </label>
          <div className="wd-bar">
            <button type="button" className="thread" onClick={() => setWorkCtrl({ creditRunSeq: wc.creditRunSeq + 1, creditState: 'verifying', creditHold: 0 })}>
              Run 9-check verifier
            </button>
            <label className="mono wd-check">
              <input type="checkbox" checked={wc.creditStale}
                onChange={(e) => setWorkCtrl({ creditStale: e.target.checked, creditState: 'idle', creditHold: 0 })} />
              Stale revision (409)
            </label>
            <button type="button" className="btn wd-hold"
              onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') startHold(); }}
              onKeyUp={stopHold}>
              {wc.creditState === 'approved' ? 'Revision signed' : wc.creditState === 'stale409' ? '409 conflict — retry hold' : `Hold to approve (${Math.round(wc.creditHold * 100)}%)`}
            </button>
          </div>
          <p className="mono wd-readout" aria-live="polite">
            Cut-off: period <b>{wc.creditAsOf}/8</b> · verifier state: <b>{wc.creditState}</b>{wc.creditState === 'repair' ? ' (ring 6 -> repair 1/2)' : ''}.
          </p>
        </>
      )}
    </section>
  );
}
