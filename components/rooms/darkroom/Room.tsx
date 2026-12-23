'use client';

import { Barlow_Semi_Condensed, Martian_Mono } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { APERTURES, SHUTTERS, stops } from './curve';
import { BURN_SECONDS, Darkroom, START, type Phase, type Settings, type View } from './engine';
import './darkroom.css';

const face = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['400', '600'], variable: '--dk-face', preload: false });
const mono = Martian_Mono({ subsets: ['latin'], weight: ['300', '500'], variable: '--dk-mono', preload: false });

/** Prints on the line stay for the visit, in memory only. */
const LINE: { id: number; url: string; note: string }[] = [];

const shutterName = (t: number) => (t < 1 ? `1/${Math.round(1 / t)} s` : `${t} s`);
const clockName = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const SAY: Record<Phase, string> = {
  camera: 'Drag to move the camera, tap to focus, then press the shutter.',
  shooting: 'The shutter is open. Exposing the film.',
  enlarge: 'Your negative is under the enlarger. Set the time and grade, then expose the paper.',
  expose: 'The lamp is on.',
  burn: 'Only what shows through the hole gets more light. Keep it moving.',
  develop: 'Drag across the tray to rock it. Pull the sheet when it looks right.',
  fix: 'Stop bath, then fixer.',
  light: 'The room light is on. Judge your print.',
};

function save(canvas: HTMLCanvasElement) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'darkroom-print.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
}

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null), easel = useRef<HTMLDivElement>(null), dk = useRef<Darkroom | null>(null);
  const [view, setView] = useState<View>({ phase: 'camera', progress: 0, clock: 0, exposed: false, own: false });
  const [s, setS] = useState<Settings>(START);
  const [sound, setSound] = useState(false);
  const [still, setStill] = useState(() => reducedMotion());
  const [failed, setFailed] = useState(false);
  const [line, setLine] = useState(() => [...LINE]);
  const [hung, setHung] = useState(false);
  const settings = useRef(s);

  useEffect(() => {
    const change = () => setStill(reducedMotion());
    window.addEventListener(MOTION_CHANGE, change);
    return () => window.removeEventListener(MOTION_CHANGE, change);
  }, []);
  useEffect(() => {
    let d: Darkroom;
    try { d = new Darkroom(canvas.current!, easel.current!, still, setView); }
    catch { queueMicrotask(() => setFailed(true)); return; }
    d.set(settings.current);
    d.onFocus = (focus) => { settings.current = { ...settings.current, focus }; setS(settings.current); };
    dk.current = d;
    return () => { dk.current = null; d.dispose(); setSound(false); };
  }, [still]);

  const set = (next: Partial<Settings>) => { settings.current = { ...settings.current, ...next }; setS(settings.current); dk.current?.set(next); };
  const { phase, clock, exposed } = view;
  const meter = stops(APERTURES[s.aperture], SHUTTERS[s.shutter]);
  const say = phase === 'enlarge' && exposed ? 'The picture is in the paper, but you cannot see it yet. Burn a part in, or develop.'
    : phase === 'expose' && s.dodge ? 'Move the card over what should stay light. Keep it moving.'
    : phase === 'develop' && still ? 'Add time until it looks right, then pull the sheet.' : SAY[phase];
  const timing = phase === 'expose' || phase === 'burn' || phase === 'develop';
  const target = phase === 'burn' ? BURN_SECONDS : s.seconds;

  const hang = () => {
    const d = dk.current; if (!d || hung) return;
    LINE.push({ id: Date.now(), url: d.print(480).toDataURL('image/jpeg', 0.9), note: `${s.seconds} s, grade ${s.grade}, ${clockName(clock)} in the tray` });
    if (LINE.length > 6) LINE.shift();
    setLine([...LINE]); setHung(true);
  };
  const again = (retake: boolean) => { setHung(false); if (retake) dk.current?.retake(); else dk.current?.newSheet(); };

  if (failed) return <div className={`dk dk-failed ${face.variable}`}><p>The darkroom needs WebGL 2 with float textures, and this browser does not offer it.</p></div>;

  return (
    <div className={`dk ${face.variable} ${mono.variable}`} data-phase={phase}>
      <canvas ref={canvas} aria-hidden="true" />
      <p className="dk-title" aria-hidden="true">Darkroom</p>

      <ul className="dk-line" aria-label={line.length ? 'Prints hanging on the line' : 'The drying line is empty'}>
        {line.map((p, i) => (
          <li key={p.id} style={{ rotate: `${((p.id % 7) - 3) * 0.7}deg` }}>
            <button type="button" onClick={() => { const a = document.createElement('a'); a.href = p.url; a.download = `darkroom-print-${i + 1}.jpg`; a.click(); }} aria-label={`Save print ${i + 1}: ${p.note}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made on this page */}
              <img src={p.url} alt="" width={96} height={64} />
            </button>
          </li>
        ))}
      </ul>

      <div className="dk-stage">
        <div
          ref={easel} className="dk-easel" tabIndex={0} role="application"
          aria-label={phase === 'camera' || phase === 'shooting'
            ? 'Viewfinder on a night lake: a folded paper boat on the sand, a row of old posts running into the water, a second paper boat adrift and a low moon. Arrow keys move the camera, plus and minus change the distance, Enter takes the picture.'
            : phase === 'develop' ? `Print in the developer tray, ${Math.round(clock)} seconds so far. Arrow keys rock the tray.`
            : phase === 'light' ? 'Your finished black and white print in white light.'
            : 'Photographic paper under the enlarger. Arrow keys move the card in the beam.'}
        />
      </div>

      <div className="dk-bench">
        <p className="dk-say" aria-live="polite">{say}</p>

        {phase === 'camera' && (
          <div className="dk-row">
            <label className="dk-dial">Aperture <span>f/{APERTURES[s.aperture]}</span>
              <input type="range" min={0} max={APERTURES.length - 1} value={s.aperture} aria-valuetext={`f/${APERTURES[s.aperture]}`} onChange={(e) => set({ aperture: +e.target.value })} /></label>
            <label className="dk-dial">Shutter <span>{shutterName(SHUTTERS[s.shutter])}</span>
              <input type="range" min={0} max={SHUTTERS.length - 1} value={s.shutter} aria-valuetext={shutterName(SHUTTERS[s.shutter])} onChange={(e) => set({ shutter: +e.target.value })} /></label>
            <label className="dk-dial">Focus <span>{s.focus.toFixed(1)} m</span>
              <input type="range" min={2} max={12} step={0.1} value={s.focus} onChange={(e) => set({ focus: +e.target.value })} /></label>
            <p className="dk-meter" aria-label={`Light meter: ${Math.abs(meter) < 0.34 ? 'on' : `${Math.abs(meter).toFixed(1)} stops ${meter > 0 ? 'over' : 'under'}`}`}>
              <span aria-hidden="true">−3</span><i aria-hidden="true"><b style={{ left: `${50 + Math.max(-3, Math.min(3, meter)) / 6 * 100}%` }} /></i><span aria-hidden="true">+3</span>
              <em>{Math.abs(meter) < 0.34 ? 'Metered' : `${Math.abs(meter).toFixed(1)} stops ${meter > 0 ? 'over' : 'under'}`}</em>
            </p>
            <button type="button" className="dk-shutter" onClick={() => dk.current?.shoot()}>Press the shutter</button>
            <label className="dk-file">Or print a picture of yours
              <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) dk.current?.load(f).catch(() => { e.target.value = ''; }); }} />
              <small>It stays in this browser and is never uploaded.</small></label>
          </div>
        )}

        {phase === 'shooting' && <progress className="dk-progress" value={view.progress} max={1} aria-label="Exposing the film" />}

        {timing && (
          <p className="dk-clock" role="timer" aria-live="off">
            {clockName(clock)}<small>{phase === 'develop' ? 'standard 0:30' : `of ${clockName(target)}`}</small>
          </p>
        )}

        {(phase === 'enlarge' || phase === 'expose') && !exposed && (
          <div className="dk-row">
            <label className="dk-dial">Time <span>{s.seconds} s</span>
              <input type="range" min={2} max={32} value={s.seconds} disabled={phase === 'expose'} onChange={(e) => set({ seconds: +e.target.value })} /></label>
            <label className="dk-dial">Grade <span>{s.grade}</span>
              <input type="range" min={0} max={5} value={s.grade} disabled={phase === 'expose'} onChange={(e) => set({ grade: +e.target.value })} /></label>
            <button type="button" aria-pressed={s.dodge} onClick={() => set({ dodge: !s.dodge })}>Dodging card</button>
            {phase === 'enlarge' && <button type="button" className="dk-main" onClick={() => dk.current?.expose()}>Expose the paper</button>}
          </div>
        )}

        {((phase === 'enlarge' && exposed) || phase === 'burn') && (
          <div className="dk-row">
            <button type="button" disabled={phase === 'burn'} onClick={() => dk.current?.burn()}>Burn in, {BURN_SECONDS} s</button>
            <button type="button" className="dk-main" disabled={phase === 'burn'} onClick={() => dk.current?.develop()}>Into the developer</button>
            <button type="button" disabled={phase === 'burn'} onClick={() => again(false)}>Fresh sheet</button>
          </div>
        )}

        {phase === 'develop' && (
          <div className="dk-row">
            {still
              ? <><button type="button" onClick={() => dk.current?.advance(2)}>Develop 2 s more</button><button type="button" onClick={() => dk.current?.advance(10)}>Develop 10 s more</button></>
              : <button type="button" onClick={() => dk.current?.rock()}>Rock the tray</button>}
            <button type="button" className="dk-main" onClick={() => dk.current?.pull()}>Pull it, stop and fix</button>
          </div>
        )}

        {phase === 'light' && (
          <>
            <p className="dk-note">{s.seconds} seconds at grade {s.grade}, {clockName(clock)} in the developer.</p>
            <div className="dk-row">
              <button type="button" className="dk-main" onClick={() => { const d = dk.current; if (d) save(d.print()); }}>Save the print</button>
              <button type="button" onClick={hang} disabled={hung}>{hung ? 'On the line' : 'Hang it on the line'}</button>
              <button type="button" onClick={() => again(false)}>Print it again</button>
              <button type="button" onClick={() => again(true)}>Take a new frame</button>
            </div>
          </>
        )}

        {phase !== 'camera' && phase !== 'light' && phase !== 'shooting' && <button type="button" className="dk-quiet" onClick={() => again(true)}>Back to the camera</button>}

        <div className="dk-foot">
          <button type="button" className="dk-quiet" aria-pressed={sound} onClick={() => { dk.current?.setSound(!sound); setSound(!sound); }}>Sound {sound ? 'on' : 'off'}</button>
          <details>
            <summary>How it works</summary>
            <p>Your shutter press averages many renders of the set, each through a different point of the lens and moment in time, which gives depth of field and blur. That becomes a negative. The enlarger shines through it: each part of the paper stores the light it receives. In the developer a characteristic curve turns that light into silver. Dark tones appear first, moving liquid works faster, and too long a bath fogs the sheet.</p>
          </details>
        </div>
      </div>
    </div>
  );
}
