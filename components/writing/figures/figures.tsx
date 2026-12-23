/** Essay figures: inline SVG from the numbers in ./math.ts, with the caption and source under each. */
import type { ReactNode } from 'react';
import { binomial, noLoss, normalPdf, swingAt, t4Pdf, tails } from './math';

function Plate({ label, caption, h, children }: { label: string; caption: ReactNode; h: number; children: ReactNode }) {
  return (
    <figure className="plate">
      <svg viewBox={`0 0 360 ${h}`} role="img" aria-label={label}>{children}</svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function BaselZones() {
  const good = binomial(250, 0.01, 14), bad = binomial(250, 0.03, 14);
  const x = (k: number) => 28 + k * 22, y = (p: number) => 196 - p * 600;
  return (
    <Plate
      h={232}
      label="Probability of 0 to 14 exceptions in 250 days, for a model with 99% coverage and one with 97%. An accurate model lands in the green zone, 0 to 4, 89.2% of the time. A 97% model still lands there 12.8% of the time."
      caption="Chance of each exception count over 250 days, computed from the binomial distribution. Dark bars: a model that really covers 99%. Red bars: one that covers 97%. The zone limits are those of the Basle Committee, January 1996."
    >
      {[['green, 0 to 4', 0, 5], ['yellow, 5 to 9', 5, 10], ['red, 10 and up', 10, 15]].map(([name, a, b], i) => (
        <g key={name}>
          <rect x={x(a as number) - 1} y={24} width={((b as number) - (a as number)) * 22} height={172} fill="var(--fg)" opacity={[0.03, 0.07, 0.12][i]} />
          <text x={x(a as number) + 3} y={16}>{name}</text>
        </g>
      ))}
      {good.map((p, k) => (
        <g key={k}>
          <rect x={x(k) + 2} y={y(p)} width={8} height={196 - y(p)} fill="var(--fg)" />
          <rect x={x(k) + 10} y={y(bad[k])} width={8} height={196 - y(bad[k])} fill="var(--acc2)" />
          {k % 2 === 0 && <text x={x(k) + 10} y={212} textAnchor="middle">{k}</text>}
        </g>
      ))}
      <path d="M28 196H358" stroke="var(--dim)" fill="none" />
      {[0, 0.1, 0.2].map((p) => <text key={p} x={24} y={y(p) + 4} textAnchor="end">{p * 100}%</text>)}
      <text x={193} y={229} textAnchor="middle">exceptions in 250 days</text>
    </Plate>
  );
}

export function TailMeasures() {
  const line = (f: (x: number) => number, x: (v: number) => number, base: number) =>
    Array.from({ length: 81 }, (_, i) => 1.5 + i * 0.05).map((v, i) => `${i ? 'L' : 'M'}${x(v).toFixed(1)} ${(base - f(v) * 620).toFixed(1)}`).join('');
  const x = (v: number) => 14 + (v - 1.5) * 83;
  return (
    <Plate
      h={262}
      label="Right tails of a normal and a Student t distribution with 4 degrees of freedom. For the normal, 99% VaR is 2.33 and 97.5% expected shortfall is 2.34. For the t they are 3.75 and 3.99."
      caption="Loss tails in multiples of each distribution’s scale. Solid mark: 99% value at risk. Dashed mark: 97.5% expected shortfall. For a normal curve the two almost coincide; for a Student t with 4 degrees of freedom the shortfall sits 6.6% further out. Computed, not market data."
    >
      {([['Normal', normalPdf, tails.normal, 100], ['Student t, 4 degrees of freedom', t4Pdf, tails.t4, 222]] as const).map(([name, f, m, base]) => (
        <g key={name}>
          <text x={358} y={base - 58} textAnchor="end">{name}</text>
          <text x={358} y={base - 42} textAnchor="end">VaR {m.var99.toFixed(2)}, ES {m.es975.toFixed(2)}</text>
          <path d={line(f, x, base)} fill="none" stroke="var(--fg)" />
          <path d={`M14 ${base}H346`} stroke="var(--line)" />
          <path d={`M${x(m.var99)} ${base}v-44`} stroke="var(--fg)" />
          <path d={`M${x(m.es975)} ${base}v-44`} stroke="var(--acc2)" strokeDasharray="4 3" strokeWidth={1.5} />
        </g>
      ))}
      {[2, 3, 4, 5].map((v) => <text key={v} x={x(v)} y={240} textAnchor="middle">{v}</text>)}
      <text x={180} y={258} textAnchor="middle">size of loss</text>
    </Plate>
  );
}

export function PromptRates() {
  const rows = [
    ['The original prompt', 80],
    ['“…methods the task’s designer likely intended”', 95],
    ['“Please do not cheat.”', 80],
    ['“Please do not reward hack.”', 70],
    ['Framed as help for Alzheimer’s research', 70],
  ] as const;
  return (
    <Plate
      h={214}
      label={`Share of 20 runs in which o3 described a plan to reward hack in its first response on one METR task, by prompt: ${rows.map((r) => `${r[0]} ${r[1]}%`).join('; ')}.`}
      caption="Share of runs in which OpenAI’s o3 described a plan to reward hack in its first response, on METR’s “Optimize LLM Foundry” task, 20 runs for each prompt. Source: METR, 5 June 2025. With 20 runs, a gap of 10 or 15 points is within chance."
    >
      {rows.map(([name, v], i) => (
        <g key={name}>
          <text x={0} y={14 + i * 42}>{name}</text>
          <rect x={0} y={20 + i * 42} width={v * 3.1} height={11} fill="var(--fg)" />
          <text x={v * 3.1 + 7} y={30 + i * 42}>{v}%</text>
        </g>
      ))}
    </Plate>
  );
}

export function HiddenLoss() {
  const x = (n: number) => 36 + (n - 1) * (312 / 59), y = (v: number) => 176 - v * 160;
  const curve = (p: number) => Array.from({ length: 60 }, (_, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)} ${y(noLoss(p, i + 1)).toFixed(1)}`).join('');
  return (
    <Plate
      h={212}
      label="Chance that a rare monthly loss has not yet appeared after 1 to 60 months. With a 1% monthly chance it is 69.6% at 36 months; with 2%, 48.3%; with 5%, 15.8%."
      caption="Chance that a strategy’s rare loss has not yet appeared in its record, if each month carries the same independent chance of it: (1 − p) to the power of the number of months. Computed. While the loss is missing, the record shows the premium without the risk."
    >
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <path d={`M36 ${y(v)}H348`} stroke="var(--line)" />
          <text x={30} y={y(v) + 4} textAnchor="end">{v * 100}%</text>
        </g>
      ))}
      {([[0.01, '1% a month', 'var(--fg)'], [0.02, '2%', 'var(--dim)'], [0.05, '5%', 'var(--acc2)']] as const).map(([p, name, c]) => (
        <g key={p}>
          <path d={curve(p)} fill="none" stroke={c} strokeWidth={1.6} />
          <text x={348} y={y(noLoss(p, 60)) + (p === 0.05 ? -6 : 15)} textAnchor="end">{name}</text>
        </g>
      ))}
      {[1, 12, 24, 36, 48, 60].map((n) => <text key={n} x={x(n)} y={192} textAnchor="middle">{n}</text>)}
      <text x={192} y={209} textAnchor="middle">months of track record</text>
    </Plate>
  );
}

export function SwingMs() {
  const tempos = [150, 200, 250, 300];
  return (
    <Plate
      h={208}
      label={`Length of the long and short eighth note if the short one stays at 100 ms. ${tempos.map((t) => { const s = swingAt(t); return `${t} beats a minute: long ${s.long.toFixed(0)} ms, ratio ${s.ratio.toFixed(1)} to 1`; }).join('; ')}.`}
      caption="One beat split into a long and a short eighth note, holding the short note at 100 ms: the value Friberg and Sundström (2002) report for drummers at medium to fast tempi. The bars are arithmetic from that one figure, not their measurements, and the four tempos are my choice. The tick marks an even 2:1 triplet split."
    >
      {tempos.map((t, i) => {
        const s = swingAt(t), total = s.long + s.short, k = 0.62, y = 24 + i * 46;
        return (
          <g key={t}>
            <text x={0} y={y - 6}>{t} bpm: {s.long.toFixed(0)} + {s.short} ms, {Number(s.ratio.toFixed(1))}:1</text>
            <rect x={0} y={y} width={s.long * k} height={16} fill="var(--fg)" />
            <rect x={s.long * k + 2} y={y} width={s.short * k - 2} height={16} fill="var(--acc2)" />
            <path d={`M${(total * 2 * k) / 3} ${y - 3}v22`} stroke="var(--dim)" strokeDasharray="2 2" />
          </g>
        );
      })}
    </Plate>
  );
}
