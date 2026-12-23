'use client';

import { useState } from 'react';
import './spectrum.css';

/** One invented event, told five ways. Words between *stars* carry an opinion. No real outlet, party or place. */
const TELLINGS = [
  { side: 'Left', head: 'Council *finally* gives streets *back to the people*', body: 'Years of *pressure from residents* paid off on Monday as a bus lane was approved for Mill Road.' },
  { side: 'Left-centre', head: 'New bus lane *promises* faster journeys on Mill Road', body: 'The council voted 7 to 4 for the lane, which *supporters say* will help people without cars.' },
  { side: 'Centre', head: 'Council votes 7 to 4 for Mill Road bus lane', body: 'The lane opens in March. It removes 40 parking spaces and adds two bus stops.' },
  { side: 'Right-centre', head: 'Shops *face uncertainty* as Mill Road loses parking', body: 'Forty spaces will go when the lane opens in March, and *traders worry* about passing custom.' },
  { side: 'Right', head: 'Council *pushes through* bus lane *despite* business fears', body: 'Drivers *lose out again* after Monday’s vote *stripped* 40 parking spaces from Mill Road.' },
];
const Words = ({ text, mark }: { text: string; mark: boolean }) =>
  text.split('*').map((t, i) => (i % 2 && mark ? <mark key={i}>{t}</mark> : <span key={i}>{t}</span>));

export function SpectrumWidget() {
  const [i, setI] = useState(0), [mark, setMark] = useState(false), t = TELLINGS[i];
  const loaded = (t.head + t.body).split('*').filter((_, k) => k % 2).length;
  return (
    <div className="widget spectrum">
      <p>What happened: a council voted 7 to 4 for a bus lane. Forty parking spaces go, two bus stops arrive.</p>
      <div className="spectrum-sides" role="group" aria-label="Which telling to read">
        {TELLINGS.map((x, k) => <button key={x.side} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{x.side}</button>)}
      </div>
      <div className="spectrum-story" aria-live="polite"><h3><Words text={t.head} mark={mark} /></h3><p><Words text={t.body} mark={mark} /></p></div>
      <label className="spectrum-mark"><input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} /> Mark the words that carry an opinion{mark && <span>: {loaded === 0 ? 'none here' : loaded}</span>}</label>
    </div>
  );
}
