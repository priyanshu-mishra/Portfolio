'use client';

import { Sofia_Sans_Extra_Condensed } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { build, moments, niceDate, pct, type Raw, type Rec, type Moment } from './data';
import { createPlayer, type Player } from './player';
import './record.css';

const face = Sofia_Sans_Extra_Condensed({ subsets: ['latin'], display: 'swap', preload: false });

interface Loaded { rec: Rec; tracks: Moment[]; exported: string; sha: string }

export default function Room() {
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), hit = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLButtonElement>(null), arm = useRef<SVGGElement>(null), shell = useRef<SVGGElement>(null), pivot = useRef<SVGGElement>(null);
  const player = useRef<Player | null>(null), tube = useRef<SVGPathElement>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ctl = new AbortController();
    (async () => {
      const res = await fetch('/data/aegis-var.json', { signal: ctl.signal });
      if (!res.ok) throw new Error(String(res.status));
      const raw = (await res.json()) as Raw & { exported: string; git_sha: string };
      const rec = build(raw);
      await document.fonts.load(`800 100px ${face.style.fontFamily}`).catch(() => {});
      if (!ctl.signal.aborted) setData({ rec, tracks: moments(rec), exported: raw.exported.slice(0, 10), sha: raw.git_sha });
    })().catch(() => { if (!ctl.signal.aborted) setError('The data did not load. Reload the page to try again.'); });
    return () => ctl.abort();
  }, []);

  useEffect(() => {
    if (!data) return;
    const p = createPlayer(
      { stage: stage.current!, canvas: canvas.current!, hit: hit.current!, head: head.current!, arm: arm.current!, shell: shell.current!, base: pivot.current!, tube: tube.current! },
      data.rec, face.style.fontFamily,
      { day: (d) => { setDay(d); setCopied(false); }, playing: setPlaying, failed: () => setError('This browser cannot draw the record. The figures below are all here.') },
    );
    player.current = p;
    const fromHash = () => {
      const i = data.rec.dates.findIndex((d) => d >= location.hash.slice(1));
      if (/^#\d{4}-\d\d-\d\d$/.test(location.hash) && i >= 0) p.seek(i);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => { window.removeEventListener('hashchange', fromHash); p.dispose(); player.current = null; };
  }, [data]);

  const rec = data?.rec;
  const date = rec ? niceDate(rec.dates[day]) : '';
  const broke = rec?.breach[day] ?? false;
  const copy = () => {
    if (!rec) return;
    history.replaceState(null, '', `#${rec.dates[day]}`);
    navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {});
  };

  return (
    <div className={`rec ${face.className}`} style={{ '--room-font': face.style.fontFamily } as React.CSSProperties}>
      <div className="rec-first">
      <div className="rec-stage" ref={stage}>
        <canvas ref={canvas} role="img" aria-label="A large black record on a red field. Its spiral groove is drawn from daily market returns, with cream nicks on breach days." />
        <div className="rec-hit" ref={hit} aria-hidden="true" />
        <svg className="rec-arm" aria-hidden="true">
          <g ref={pivot}><circle r="34" className="k" /><circle r="34" fill="none" className="c" strokeWidth="3" /></g>
          <g ref={arm}>
            <path ref={tube} className="tube" />
            <rect x="-74" y="-17" width="46" height="34" rx="4" className="k" />
            <g ref={shell}><path d="M-44 -13 H-6 L6 0 L-6 13 H-44 Z" className="shellfill" /><circle r="3" className="k" /></g>
            <circle r="9" className="cfill" />
          </g>
        </svg>
        <button
          ref={head} type="button" className="rec-head" role="slider" aria-label="Tonearm: drag, or use the arrow keys"
          aria-valuemin={0} aria-valuemax={rec ? rec.n - 1 : 0} aria-valuenow={day} aria-valuetext={date}
        />

        <header className="rec-title">
          <p aria-hidden="true">The record</p>
          <p className="rec-say">Drop the needle and hear the market. Drag the arm, or spin the disc.</p>
        </header>

        {error && <p className="rec-error" role="alert">{error}</p>}

      </div>

        {rec && data && (
          <div className="rec-panel">
            <div className="rec-now">
              <p className="rec-date">{date}</p>
              <dl>
                <div><dt>Next day’s return</dt><dd>{pct(rec.ret[day])}</dd></div>
                <div><dt>99% loss limit</dt><dd>{pct(rec.lim[day])}</dd></div>
              </dl>
              <p className="rec-broke" data-on={broke || undefined}>{broke ? 'Limit broken' : ''}</p>
            </div>
            <div className="rec-keys">
              <button type="button" className="rec-play" onClick={() => player.current?.toggle()}>{playing ? 'Pause' : 'Play'}</button>
              <button type="button" className="rec-copy" onClick={copy}>{copied ? 'Link copied' : 'Copy link to this day'}</button>
            </div>
            <ol className="rec-tracks" aria-label="Four tracks">
              {data.tracks.map((t) => (
                <li key={t.key}>
                  <a href={`#${rec.dates[t.day]}`} onClick={() => player.current?.seek(t.day)}>
                    <span>{t.name}</span><small>{t.detail}</small>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {rec && data && (
        <section className="rec-sleeve">
          <div>
            <h2>How it works</h2>
            <p>One spiral groove, one turn for every 21 trading days, from 2020 on the outside to 2026 at the centre. The wiggle in the groove is the size of the following day’s return. The space between grooves follows the 99% loss limit, so stormy stretches take more room. Each cream nick is a breach: the next day lost more than the limit allowed. In the sound, the chord tightens as the limit widens, each plucked note steps with the return, and a breach strikes low. Space plays; arrows move a day or a month.</p>
          </div>
          <div>
            <h2>In figures</h2>
            <p>{rec.n.toLocaleString('en-GB')} trading days, {niceDate(rec.dates[0])} to {niceDate(rec.dates[rec.n - 1])}. The limit was broken on {rec.breach.filter(Boolean).length} of them, {((100 * rec.breach.filter(Boolean).length) / rec.n).toFixed(2)}% of days, against a target of 1%. The worst return was {pct(Math.min(...rec.ret))}. The limit ranged from {pct(Math.max(...rec.lim))} to {pct(Math.min(...rec.lim))}. {data.tracks[1].name}, {data.tracks[1].detail}.</p>
            <p>Source: <a href="https://github.com/priyanshu-mishra/aegis">Aegis: risk</a>, published backtest (MIT), exported {niceDate(data.exported)}, commit {data.sha}. Equal-weight SPY, TLT, GLD and USO; the adaptive conformal (ACI) limit.</p>
          </div>
        </section>
      )}
    </div>
  );
}
