'use client';

import { Figtree, Unbounded } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { MOTION_CHANGE } from '@/lib/prefs';
import { sealed, start, type Game, type Ui } from './game';
import './room.css';

const display = Unbounded({ subsets: ['latin'], weight: ['500', '700'], preload: false });
const text = Figtree({ subsets: ['latin'], preload: false });
const NUMBERS = Array.from({ length: 13 }, (_, i) => i);

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null), readout = useRef<HTMLParagraphElement>(null), sheet = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const [ui, setUi] = useState<Ui | null>(null);
  const [how, setHow] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const room = canvas.current!.closest<HTMLElement>('.side-quest');
    room?.style.setProperty('--room-font', text.style.fontFamily);
    const g = start(canvas.current!, readout.current!, { display: display.style.fontFamily, text: text.style.fontFamily }, setUi);
    game.current = g;
    window.addEventListener(MOTION_CHANGE, g.motion);
    return () => { window.removeEventListener(MOTION_CHANGE, g.motion); g.dispose(); game.current = null; room?.style.removeProperty('--room-font'); };
  }, []);

  const print = ui?.print ?? null;
  useEffect(() => {
    const el = sheet.current;
    if (!el || !print) return;
    print.setAttribute('role', 'img');
    print.setAttribute('aria-label', 'A poster of your flight: its path as one line, coloured by speed, with the planets shown where they were.');
    el.replaceChildren(print);
    el.closest<HTMLElement>('.sl-print')?.querySelector('button')?.focus({ preventScroll: true });
  }, [print]);

  const save = () => print?.toBlob((b) => {
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = `slingshot-${ui!.sky ? 'my-sky' : `chart-${ui!.at + 1}`}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
  const copy = () => void navigator.clipboard?.writeText(window.location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); });

  const open = ui ? !sealed(ui.solved) : false, record = ui && !ui.sky ? ui.solved[ui.at] : undefined;
  return (
    <div className={`sl ${text.className}`}>
      <canvas ref={canvas} tabIndex={0} aria-label="An orrery seen from above. Pull back anywhere and let go to throw the probe. With the keyboard, left and right turn the aim, up and down set the pull, and space throws." />

      <header className="sl-head">
        <h2 className={display.className}>{ui?.demo ? 'Slingshot' : ui?.name}</h2>
        <p>{ui?.demo ? 'Pull back, let go, and let the planets do the rest.' : ui?.line}</p>
        {record && !ui!.demo && <p className="sl-best">Your best here: {record[0]}% fuel, {record[1]} days.</p>}
      </header>

      <p className="sl-read" ref={readout} />
      <p className="sr-only" role="status">{ui?.said}</p>

      <div className="sl-foot">
        <div className="sl-tools">
          <button type="button" onPointerDown={() => game.current?.hold(true)} onPointerUp={() => game.current?.hold(false)} onPointerLeave={() => game.current?.hold(false)} onPointerCancel={() => game.current?.hold(false)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') game.current?.hold(true); }} onKeyUp={() => game.current?.hold(false)} disabled={ui?.phase !== 'fly'}>Hold to hurry</button>
          <button type="button" onClick={() => game.current?.burn()} disabled={!ui || ui.demo || ui.burned || ui.phase === 'aim'}>Burn once</button>
          <button type="button" onClick={() => game.current?.retry()}>{ui?.demo ? 'Play' : 'Again'}</button>
          {ui?.sky && <>
            <button type="button" onClick={() => game.current?.addPlanet()}>Add planet</button>
            <button type="button" onClick={() => game.current?.removePlanet()}>Take away</button>
            <button type="button" onClick={() => game.current?.heavier(1.25)}>Heavier</button>
            <button type="button" onClick={() => game.current?.heavier(0.8)}>Lighter</button>
            <button type="button" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>
          </>}
          <button type="button" aria-pressed={ui?.sound ?? false} onClick={() => game.current?.sound()}>{ui?.sound ? 'Sound on' : 'Sound off'}</button>
          <button type="button" aria-expanded={how} onClick={() => setHow(!how)}>How it works</button>
        </div>
        <nav className="sl-charts" aria-label="Charts">
          {NUMBERS.map((i) => (
            <button key={i} type="button" className={`${display.className}${ui?.solved[i] ? ' done' : ''}`} aria-current={ui && !ui.sky && !ui.demo && ui.at === i ? 'true' : undefined}
              aria-label={i === 12 ? (open ? 'Chart 13, the grand tour' : 'Chart 13, sealed until six are solved') : `Chart ${i + 1}${ui?.solved[i] ? ', solved' : ''}`}
              onClick={() => game.current?.goChart(i)}>{i === 12 && !open ? '?' : i + 1}</button>
          ))}
          <button type="button" className="sl-own" aria-pressed={ui?.sky ?? false} onClick={() => game.current?.sky(!ui?.sky)}>Your own sky</button>
        </nav>
      </div>

      {how && (
        <section className="sl-how" aria-label="How it works">
          <p>The probe is pulled by the sun and by every planet at once, worked out in small fixed steps, so the same pull always draws the same curve. Planets run on set circles and do not pull on each other, everything is flat, and the masses are far larger than real ones. Passing behind a moving planet hands you some of its speed. The line turns from violet to brass as you go faster.</p>
          <p>Pull back anywhere and let go. Tap during a flight for one small burn towards your finger; hold to hurry. Keys: arrows aim, space throws or burns, F hurries, R starts again, N for the next chart.</p>
          <button type="button" onClick={() => setHow(false)}>Close</button>
        </section>
      )}

      {print && (
        <div className="sl-print" role="dialog" aria-label="Your flight, printed" onKeyDown={(e) => { if (e.key === 'Escape') game.current?.close(); }}>
          <div className="sl-sheet" ref={sheet} />
          <div className="sl-keep">
            <button type="button" onClick={save}>Save the print</button>
            {!ui!.sky && ui!.at < (open ? 12 : 11) && <button type="button" onClick={() => game.current?.goChart(ui!.at + 1)}>Next chart</button>}
            {ui!.sky && <button type="button" onClick={copy}>{copied ? 'Link copied' : 'Copy link to this sky'}</button>}
            <button type="button" onClick={() => game.current?.close()}>Fly it again</button>
          </div>
        </div>
      )}
    </div>
  );
}
