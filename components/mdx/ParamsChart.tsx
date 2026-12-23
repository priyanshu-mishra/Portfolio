import './params-chart.css';

// Better with Less: hard-split accuracy against size. Source: better-with-less-demo, artifacts/results/eval_metrics.json
// (params_m, acc_raw). shortcut: copied by hand, re-copy if the models are retrained.
const N = 300; // test receipts per split
type Kind = 'ours' | 'llm' | 'other';
/** name, parameters in millions (0 = none), accuracy, kind, label side */
const READERS: [string, number, number, Kind, 'l' | 'r'][] = [
  ['Translator', 1.53, 0.84, 'ours', 'l'],
  ['Writer', 1.72, 0.78, 'ours', 'l'],
  ['Re-ranker', 1.46, 0.65, 'ours', 'l'],
  ['Matcher', 11.07, 0.26, 'ours', 'r'],
  ['String distance', 0.01, 0.0533, 'other', 'r'],
  ['Regex rules', 0, 0, 'other', 'r'],
  ['Qwen, tuned', 494.03, 0.8567, 'llm', 'l'],
  ['Qwen, 6 examples', 494.03, 0.5833, 'llm', 'l'],
  ['Qwen, untuned', 494.03, 0.51, 'llm', 'l'],
];
const LO = -2.8, HI = 3; // log10(millions)
const x = (m: number) => (m ? ((Math.log10(m) - LO) / (HI - LO)) * 100 : 3);
const TICKS: [number, string][] = [[0, 'none'], [0.01, '10k'], [0.1, '100k'], [1, '1M'], [10, '10M'], [100, '100M'], [1000, '1B']];

export function ParamsChart() {
  return (
    <div className="pchart">
      <p className="pchart-y">Accuracy on hard receipts</p>
      <div className="pchart-plot">
        {[0, 25, 50, 75, 100].map((v) => <span key={v} className="pchart-grid" style={{ bottom: `${v}%` }} aria-hidden="true"><i>{v}%</i></span>)}
        <ul>
          {READERS.map(([name, m, a, kind, side]) => {
            const se = Math.sqrt((a * (1 - a)) / N) * 100;
            return (
              <li key={name} data-kind={kind} data-side={side} style={{ left: `${x(m)}%`, bottom: `${a * 100}%` }}>
                <span className="pchart-se" style={{ '--se': se } as React.CSSProperties} aria-hidden="true" />
                <b aria-hidden="true" />
                <span className="pchart-label">{name} {(a * 100).toFixed(1)}%<span className="sr-only">, {m ? `${m}M parameters` : 'no parameters'}, standard error {se.toFixed(1)} points</span></span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="pchart-x" aria-hidden="true">{TICKS.map(([m, t]) => <span key={t} style={{ left: `${x(m)}%` }}>{t}</span>)}</div>
      <p className="pchart-axis">Parameters, log scale</p>
      <p className="pchart-key">Filled circle: our small models. Open square: the 494M model. Grey: no neural network.</p>
    </div>
  );
}
