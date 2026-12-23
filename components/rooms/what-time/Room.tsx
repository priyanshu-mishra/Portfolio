'use client';

import { Azeret_Mono, Bricolage_Grotesque } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { Cabinet, SLUGS, type View } from './cabinet';
import { clockText, read } from './logic';
import './room.css';

const face = Bricolage_Grotesque({ subsets: ['latin'], preload: false });
const mono = Azeret_Mono({ subsets: ['latin'], preload: false });

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cab = useRef<Cabinet | null>(null);
  const [view, setView] = useState<View>({ index: 0, sheet: false, h12: false, tick: false, cols: 4, name: '', hint: '', ink: '#0C2A20', names: [] });
  const [said, setSaid] = useState('');
  const [how, setHow] = useState(false);

  useEffect(() => {
    const c = new Cabinet(canvas.current!, face.style.fontFamily, mono.style.fontFamily, setView, reducedMotion);
    cab.current = c;
    const sync = () => c.wake();
    window.addEventListener(MOTION_CHANGE, sync);
    return () => { window.removeEventListener(MOTION_CHANGE, sync); c.dispose(); cab.current = null; };
  }, []);

  // the time in words for screen readers, refreshed as the minute turns
  useEffect(() => {
    const say = () => setSaid(clockText(read(Date.now()), view.h12));
    say();
    let timer = 0;
    const next = () => { timer = window.setTimeout(() => { say(); next(); }, 60000 - (Date.now() % 60000) + 50); };
    next();
    return () => window.clearTimeout(timer);
  }, [view.h12]);

  useEffect(() => { document.querySelector<HTMLElement>('main[data-slug="what-time"]')?.style.setProperty('--nav-ink', view.sheet ? '#BFE3D0' : view.ink); }, [view.ink, view.sheet]);

  
  return (
    <div className={`wt ${face.className}`} data-sheet={view.sheet || undefined} style={{ color: view.sheet ? '#BFE3D0' : view.ink }}>
      <canvas
        ref={canvas}
        tabIndex={view.sheet ? -1 : 0}
        role="img"
        aria-label={`${view.name || 'A clock'}, one of twelve showing the time now. Left and right arrows change clock, up and down push time, Escape shows all twelve.`}
      />
      <p className="wt-sr">The time is <time>{said}</time>.</p>

      {view.sheet && (
        <ul className="wt-sheet" style={{ gridTemplateColumns: `repeat(${view.cols}, 1fr)`, gridTemplateRows: `repeat(${12 / view.cols}, 1fr)` }}>
          {view.names.map((n, i) => (
            <li key={SLUGS[i]}>
              <button type="button" onClick={() => cab.current?.open(i)} onFocus={() => cab.current?.focusCell(i)} onBlur={() => cab.current?.focusCell(-1)} onPointerEnter={() => cab.current?.focusCell(i)} onPointerLeave={() => cab.current?.focusCell(-1)}>
                <span>{n}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="wt-bar">
        <div className="wt-say">
          {view.sheet ? (
            <><b>Twelve clocks, one time.</b><span>Choose one to take it out.</span></>
          ) : (
            <><b>{view.name}</b><span>{view.hint} Drag sideways to push time, up for the next clock.</span></>
          )}
        </div>
        <div className="wt-keys">
          {!view.sheet && <button type="button" onClick={() => cab.current?.step(-1)} aria-label="Previous clock">‹</button>}
          <button type="button" onClick={() => cab.current?.toggleSheet()} aria-pressed={view.sheet}>{view.sheet ? 'Back to one' : 'All twelve'}</button>
          {!view.sheet && <button type="button" onClick={() => cab.current?.step(1)} aria-label="Next clock">›</button>}
          <button type="button" onClick={() => cab.current?.setHours(!view.h12)} aria-label={`Hours: ${view.h12 ? 12 : 24}. Switch.`}>{view.h12 ? '12 h' : '24 h'}</button>
          {!view.sheet && <button type="button" onClick={() => cab.current?.toggleTick()} aria-pressed={view.tick}>Tick</button>}
          <button type="button" onClick={() => setHow(!how)} aria-expanded={how} aria-label="How it works">?</button>
        </div>
      </div>

      {how && (
        <div className="wt-how">
          <p>Every clock reads the same number from your device, then draws it its own way. Drag sideways, or use the up and down arrows, to push that number about; let go and it comes back. The sundial is approximate: it works out the sun from your time zone alone, at a guessed latitude. The gear tooth counts give exactly 60 to 1 and 12 to 1. The twenty-four dials borrow the idea of ClockClock 24, by the studio Humans since 1982.</p>
          <button type="button" onClick={() => setHow(false)}>Close</button>
        </div>
      )}
    </div>
  );
}
