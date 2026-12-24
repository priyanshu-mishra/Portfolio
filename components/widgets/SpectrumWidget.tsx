'use client';

import { useState } from 'react';
import { HAPPENED, TELLINGS } from '@/content/tellings';
import './spectrum.css';

const Words = ({ text, mark }: { text: string; mark: boolean }) =>
  text.split('*').map((t, i) => (i % 2 && mark ? <mark key={i}>{t}</mark> : <span key={i}>{t}</span>));

export function SpectrumWidget() {
  const [i, setI] = useState(0), [mark, setMark] = useState(false), t = TELLINGS[i];
  const loaded = (t.head + t.body).split('*').filter((_, k) => k % 2).length;
  return (
    <div className="widget spectrum">
      <p>What happened: {HAPPENED[0].toLowerCase() + HAPPENED.slice(1)}</p>
      <div className="spectrum-sides" role="group" aria-label="Which telling to read">
        {TELLINGS.map((x, k) => <button key={x.side} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{x.side}</button>)}
      </div>
      <div className="spectrum-story" aria-live="polite"><h3><Words text={t.head} mark={mark} /></h3><p><Words text={t.body} mark={mark} /></p></div>
      <label className="spectrum-mark"><input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} /> Mark the words that carry an opinion{mark && <span>: {loaded === 0 ? 'none here' : loaded}</span>}</label>
    </div>
  );
}
