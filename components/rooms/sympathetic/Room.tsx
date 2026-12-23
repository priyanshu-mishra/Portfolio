'use client';

import { Cormorant_Garamond } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { Instrument, type Answer, type StringPlace } from './instrument';
import { NOTES, TUNINGS, type TuningId } from './model';
import './room.css';

const face = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600'], style: ['normal', 'italic'], preload: false });
const KEYS = ['a', 's', 'd', 'f', 'g', 'h', 'j'];

function fromHash() {
  const q = new URLSearchParams(window.location.hash.slice(1));
  const tuning = TUNINGS.find((t) => t.id === q.get('t'))?.id ?? 'bilawal';
  const n = Number(q.get('s') ?? 70);
  return { tuning, sympathy: Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 70 };
}

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const inst = useRef<Instrument | null>(null);
  const [start] = useState(fromHash);
  const [tuning, setTuning] = useState<TuningId>(start.tuning);
  const [sympathy, setSympathy] = useState(start.sympathy);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [places, setPlaces] = useState<StringPlace[]>([]);
  const [copied, setCopied] = useState('');
  const [help, setHelp] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty('--room-font', face.style.fontFamily);
    const it = new Instrument(canvas.current!, start.tuning, start.sympathy / 100, reducedMotion, setAnswers, setPlaces);
    inst.current = it;
    const down = new AbortController();
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const s = KEYS.indexOf(e.key.toLowerCase());
      if (s >= 0) it.pluck(s);
      if (e.key === 'Escape') setHelp(false);
    }, { signal: down.signal });
    return () => { down.abort(); it.dispose(); inst.current = null; document.documentElement.style.removeProperty('--room-font'); };
  }, [start]);

  const save = (t: TuningId, s: number) => { window.history.replaceState(window.history.state, '', `#t=${t}&s=${s}`); setCopied(''); };
  const choose = (t: TuningId) => { setTuning(t); inst.current?.tune(t); save(t, sympathy); };
  const sym = (s: number) => { setSympathy(s); if (inst.current) inst.current.sympathy = s / 100; save(tuning, s); };
  const copy = async () => {
    save(tuning, sympathy);
    try { await navigator.clipboard.writeText(window.location.href); setCopied('Link copied'); } catch { setCopied('Copy it from the address bar'); }
  };

  return (
    <div className="sym">
      <canvas ref={canvas} role="img" aria-label={`A lacquered string instrument seen close. Seven playing strings lie over thirteen thinner sympathetic strings, tuned to ${tuning}.`} />
      {places.map((p, i) => (
        <button key={NOTES[i]} type="button" className="sym-note" style={{ left: p.x, top: p.y }} aria-label={`Pluck ${NOTES[i]}, key ${KEYS[i].toUpperCase()}`} onClick={() => inst.current?.pluck(i)}>
          {NOTES[i]}
        </button>
      ))}

      <div className="sym-rail">
        <div className="sym-say">
          <p className="sym-hint">Drag across the strings, or pull one aside and let go.</p>
          <p className="sym-reading" aria-live="polite">
            {answers.length ? <>Answering: {answers.map((a, i) => <span key={a.name}>{i > 0 && ', '}{a.name} <b>{a.ratio}</b></span>)}</> : <>&nbsp;</>}
          </p>
        </div>
        <fieldset className="sym-tunings">
          <legend className="sr-only">Tuning</legend>
          {TUNINGS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tuning === t.id} onClick={() => choose(t.id)}>
              {t.name}<small>{t.note}</small>
            </button>
          ))}
        </fieldset>
        <div className="sym-tools">
          <label>Sympathy <input type="range" min={0} max={100} value={sympathy} onChange={(e) => sym(Number(e.target.value))} /></label>
          <button type="button" onClick={copy}>{copied || 'Copy link'}</button>
          <button type="button" aria-expanded={help} onClick={() => setHelp(!help)}>How it works</button>
        </div>
      </div>

      {help && (
        <div className="sym-help" role="note">
          <p>Each string vibrates in several partials at once: its pitch, twice that, three times, and so on. When a plucked string has a partial very close to one belonging to a thinner string underneath, that string picks up energy and starts to sing. An octave (2:1) shares many partials, a fifth (3:2) fewer, a tritone almost none. The scales are tuned in whole-number ratios, so the matches are exact. The sound is computed live.</p>
          <button type="button" onClick={() => setHelp(false)}>Close</button>
        </div>
      )}
    </div>
  );
}
