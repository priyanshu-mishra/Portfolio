'use client';

import { STIX_Two_Text } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { Specimen, type Info, type Tool } from './engine';
import { fromHash, HUES, KIND_NAMES, KINDS, PRESETS, randomTable, tenth, toHash, type State } from './sim';
import './small-rules.css';

const face = STIX_Two_Text({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--sr-face', preload: false });
const TOOLS: { id: Tool; name: string }[] = [{ id: 'stir', name: 'Stir' }, { id: 'push', name: 'Push' }, { id: 'drop', name: 'Drop dots' }];
const first = (): State => fromHash(location.hash) ?? { table: PRESETS[0].table, seed: 1, physics: 0 };

export default function Room() {
  const host = useRef<HTMLDivElement>(null), specimen = useRef<Specimen | null>(null);
  const [state, setState] = useState<State>(first);
  const [info, setInfo] = useState<Info | null>(null);
  const [still, setStill] = useState(() => reducedMotion());
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [tool, setTool] = useState<Tool>('stir');
  const [preset, setPreset] = useState<number | null>(() => (fromHash(location.hash) ? null : 0));
  const [copied, setCopied] = useState('');
  const current = useRef(state);
  const drag = useRef<{ i: number; y: number; from: number } | null>(null);

  useEffect(() => {
    const change = () => { setStill(reducedMotion()); setPlaying(!reducedMotion()); };
    window.addEventListener(MOTION_CHANGE, change);
    return () => window.removeEventListener(MOTION_CHANGE, change);
  }, []);
  useEffect(() => {
    const s = new Specimen(host.current!, still, setInfo);
    specimen.current = s;
    void s.start(current.current);
    return () => { specimen.current = null; s.dispose(); };
  }, [still]);
  useEffect(() => { if (specimen.current) specimen.current.tool = tool; }, [tool, still]);
  useEffect(() => { if (specimen.current) specimen.current.playing = playing; }, [playing, still]);

  const change = (next: State, scatter: boolean, which: number | null) => {
    current.current = next; setState(next); setPreset(which); setCopied('');
    specimen.current?.apply(next, scatter);
  };
  const setCell = (i: number, v: number) => {
    const value = tenth(v), now = current.current;
    if (now.table[i] === value) return;
    change({ ...now, table: now.table.map((old, j) => (j === i ? value : old)) }, false, null);
  };
  const surprise = () => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    change({ table: randomTable(seed), seed, physics: 1 }, true, null);
  };
  const share = async () => {
    history.replaceState(null, '', toHash(current.current));
    try { await navigator.clipboard.writeText(location.href); setCopied('Link copied.'); }
    catch { setCopied('The link is in the address bar.'); }
  };

  return (
    <div className={`sr ${face.variable}`}>
      <div ref={host} className="sr-field" tabIndex={0} role="application"
        aria-label={`Specimen: a field of coloured dots in ${KINDS} kinds, moving by the table of likes and dislikes. Drag to stir. With the keyboard, arrows move the probe and Enter uses it.`} />

      <div className="sr-plate">
        <p className="sr-title" aria-hidden="true">Small rules</p>
        <p className="sr-caption">
          {info ? <>{info.dots.toLocaleString('en-GB')} dots of {KINDS} kinds, running on the {info.kind === 'gpu' ? 'graphics processor (WebGPU)' : 'main processor, without WebGPU'}.</> : 'Preparing the slide.'}
        </p>
        <p className="sr-say">Drag a square up or down to change what one kind feels for another.</p>

        <div className="sr-table" role="group" aria-label="Attraction table: each row is a kind, each column what it feels about">
          <span />
          {HUES.map((h, k) => <i key={k} className="sr-head" style={{ background: h }} title={KIND_NAMES[k]} />)}
          {HUES.map((h, row) => [
            <i key={`h${row}`} className="sr-head" style={{ background: h }} title={KIND_NAMES[row]} />,
            ...HUES.map((_, col) => {
              const i = row * KINDS + col, v = state.table[i];
              return (
                <button key={i} type="button" role="slider" className="sr-cell" aria-orientation="vertical"
                  aria-label={`What ${KIND_NAMES[row]} feels about ${KIND_NAMES[col]}`} aria-valuemin={-1} aria-valuemax={1} aria-valuenow={v}
                  aria-valuetext={v > 0 ? `drawn to it, ${v}` : v < 0 ? `pushes away, ${-v}` : 'indifferent'}
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { i, y: e.clientY, from: v }; }}
                  onPointerMove={(e) => { const d = drag.current; if (d?.i === i) setCell(i, d.from + (d.y - e.clientY) / 70); }}
                  onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
                  onKeyDown={(e) => {
                    const by = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -0.1 : 0;
                    const to = by ? v + by : e.key === 'Home' ? -1 : e.key === 'End' ? 1 : null;
                    if (to !== null) { e.preventDefault(); setCell(i, to); }
                  }}>
                  <b data-sign={v > 0 ? 'to' : v < 0 ? 'away' : 'none'} style={{ width: `${5 + Math.abs(v) * 23}px` }} />
                </button>
              );
            }),
          ])}
        </div>
        <p className="sr-key"><b data-sign="to" /> drawn to <b data-sign="away" /> pushes away</p>

        <fieldset className="sr-presets">
          <legend>Five tables to start from</legend>
          {PRESETS.map((p, k) => (
            <button key={p.name} type="button" aria-pressed={preset === k} onClick={() => change({ table: p.table, seed: k + 1, physics: k }, true, k)}>{p.name}</button>
          ))}
          <button type="button" onClick={surprise}>Surprise me</button>
        </fieldset>
        <p className="sr-note" aria-live="polite">{preset === null ? 'A table of your own.' : PRESETS[preset].says}</p>

        <fieldset className="sr-tools">
          <legend>The pointer</legend>
          {TOOLS.map((t) => (
            <label key={t.id}><input type="radio" name="sr-tool" checked={tool === t.id} onChange={() => setTool(t.id)} />{t.name}</label>
          ))}
        </fieldset>

        <div className="sr-actions">
          <button type="button" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
          {!playing && <button type="button" onClick={() => specimen.current?.step()}>Step</button>}
          <button type="button" onClick={share}>Copy link</button>
          <button type="button" onClick={() => specimen.current?.save()}>Save image</button>
        </div>
        <p className="sr-note" role="status">{copied}</p>

        <details>
          <summary>How it works</summary>
          <p>Every dot looks only at dots within a short reach. Very close, it always pushes away. Further out, the table says whether its kind is drawn to the other kind or avoids it, and the two directions need not agree. The world wraps at its edges. This is the model usually called particle life. It follows Jeffrey Ventrella’s <i>Clusters</i>, which in turn inspired Tom Mohr’s <i>Particle Life</i>.</p>
        </details>
      </div>
    </div>
  );
}
