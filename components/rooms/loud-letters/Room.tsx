'use client';

import { Anybody, Climate_Crisis, Fraunces, Recursive, Roboto_Flex } from 'next/font/google';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { Engine } from './engine';
import { ALIGNS, BEHAVIOURS, FACES, FORMATS, MAX_TEXT, START, THEMES, fromHash, surprise, toHash, type State } from './logic';
import './room.css';

const flex = Roboto_Flex({ subsets: ['latin'], axes: ['wdth', 'opsz'], preload: false });
// the others are only downloaded when somebody chooses them
const anybody = Anybody({ subsets: ['latin'], axes: ['wdth'], preload: false });
const fraunces = Fraunces({ subsets: ['latin'], axes: ['SOFT', 'opsz'], preload: false });
const recursive = Recursive({ subsets: ['latin'], axes: ['CASL'], preload: false });
const climate = Climate_Crisis({ subsets: ['latin'], axes: ['YEAR'], preload: false });
const FAMILIES = [flex, anybody, fraunces, recursive, climate].map((f) => f.style.fontFamily);

export default function Room() {
  const [linked] = useState(() => window.location.hash.includes('t='));
  const [state, setState] = useState<State>(() => (linked ? fromHash(window.location.hash) : START));
  const [still, setStill] = useState(reducedMotion);
  const [touched, setTouched] = useState(linked);
  const [anatomy, setAnatomy] = useState(false);
  const [mic, setMic] = useState<'off' | 'on' | 'refused'>('off');
  const [bpm, setBpm] = useState(0);
  const [take, setTake] = useState(false);
  const [about, setAbout] = useState(false);
  const [said, setSaid] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null), input = useRef<HTMLTextAreaElement>(null), dock = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const pristine = useRef(!linked);
  const taps = useRef<number[]>([]);

  const change = useCallback((p: Partial<State>) => setState((s) => ({ ...s, ...p })), []);

  useEffect(() => {
    const e = new Engine(canvas.current!, FAMILIES, linked ? fromHash(window.location.hash) : START, reducedMotion(), !linked, {
      change,
      touched: () => setTouched(true),
      write: () => { const t = input.current!; t.focus({ preventScroll: true }); if (pristine.current) t.select(); },
    });
    engine.current = e;
    const ro = new ResizeObserver(() => e.setDock(dock.current!.offsetHeight));
    ro.observe(dock.current!);
    const offs = [...dock.current!.querySelectorAll<HTMLCanvasElement>('canvas[data-b]')].map((c) => e.addThumb(c, Number(c.dataset.b)));
    const sync = () => { setStill(reducedMotion()); e.setStill(reducedMotion()); };
    window.addEventListener(MOTION_CHANGE, sync);
    return () => { offs.forEach((f) => f()); ro.disconnect(); window.removeEventListener(MOTION_CHANGE, sync); e.dispose(); engine.current = null; };
  }, [linked, change]);

  useEffect(() => {
    engine.current?.set(state);
    if (touched) window.history.replaceState(null, '', toHash(state));
    const main = canvas.current?.closest('main'), t = THEMES[state.theme];
    if (main) { main.style.setProperty('--paper', t.paper); main.style.setProperty('--ink', t.ink); main.style.setProperty('--room-acc', t.acc); main.style.setProperty('--nav-ink', t.ink); }
  }, [state, touched]);

  // typing anywhere goes onto the poster; Alt held shows the anatomy
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === 'Alt') { engine.current?.anatomy(true); setAnatomy(true); e.preventDefault(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input,select,textarea')) return;
      if (e.key.startsWith('Arrow') && !el.closest('button,a')) {
        e.preventDefault(); engine.current?.interact();
        const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.05 : -0.05, key = e.key === 'ArrowUp' || e.key === 'ArrowDown' ? 'amount' : 'speed';
        setState((s) => ({ ...s, [key]: Math.round(Math.min(1, Math.max(0, s[key] + d)) * 100) / 100 }));
        return;
      }
      if (e.key.length !== 1 && e.key !== 'Backspace') return;
      if (el.closest('button,a') && e.key === ' ') return;
      const t = input.current!;
      t.focus({ preventScroll: true });
      if (pristine.current) t.select(); else t.setSelectionRange(t.value.length, t.value.length);
    };
    const up = (e: KeyboardEvent) => { if (e.key === 'Alt') { engine.current?.anatomy(false); setAnatomy(false); } };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    const away = () => { engine.current?.anatomy(false); setAnatomy(false); };
    window.addEventListener('blur', away);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', away); };
  }, []);

  const act = (p: Partial<State>) => { engine.current?.interact(); setSaid(''); change(p); };
  const hold = (v: boolean) => { engine.current?.interact(); engine.current?.anatomy(v); setAnatomy(v); };
  const toggleMic = async () => {
    engine.current?.interact();
    if (mic === 'on') { engine.current?.stopMic(); setMic('off'); return; }
    setMic((await engine.current?.startMic()) ? 'on' : 'refused');
  };
  const tap = () => {
    engine.current?.interact();
    const now = performance.now(), t = taps.current;
    if (t.length && now - t[t.length - 1] > 2000) t.length = 0;
    t.push(now);
    if (t.length > 6) t.shift();
    if (t.length < 2) return;
    const v = Math.round(Math.min(220, Math.max(40, (60000 * (t.length - 1)) / (now - t[0]))));
    setBpm(v); engine.current?.setTempo(v);
  };
  const theme = THEMES[state.theme];

  return (
    <div className={`ll ${flex.className}`} style={{ '--room-font': flex.style.fontFamily } as React.CSSProperties}>
      <style>{`[data-slug="loud-letters"]{--room-font:${flex.style.fontFamily}}`}</style>
      <canvas ref={canvas} className="poster" role="img" aria-label={`Poster: the words “${state.text.trim() || 'nothing yet'}”, performing ${BEHAVIOURS[state.b]} in ${FACES[state.face].name}, ${theme.name} colours`} />
      <textarea
        ref={input} className="typing" aria-label="Words on the poster" rows={1} maxLength={MAX_TEXT} value={state.text}
        autoCapitalize="none" autoCorrect="off" spellCheck={false}
        onChange={(e) => {
          engine.current?.interact();
          pristine.current = false;
          act({ text: e.target.value.split('\n').slice(0, 4).join('\n') });
        }}
        onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.blur(); }}
      />

      <div className="dock" ref={dock}>
        <p className="say" aria-live="polite">
          {said || (anatomy ? 'The letters stand still to be measured.' : still ? 'Type anything. Drag up for more, across for faster.' : touched ? `How much ${Math.round(state.amount * 100)}, how fast ${Math.round(state.speed * 100)}.` : 'Type anything. Drag up for more, across for faster.')}
        </p>

        <div className="bar" role="group" aria-label="Poster controls">
          <button type="button" className="go" onClick={() => { engine.current?.interact(); setSaid(''); setState((s) => surprise(s, Math.random)); }}>Surprise me</button>
          <label className="pick"><span className="sr">Typeface</span>
            <select value={state.face} onChange={(e) => act({ face: Number(e.target.value) })}>{FACES.map((f, i) => <option key={f.name} value={i}>{f.name}</option>)}</select>
          </label>
          <span className="inks" role="radiogroup" aria-label="Colours">
            {THEMES.map((t, i) => (
              <button type="button" role="radio" aria-checked={state.theme === i} aria-label={t.name} title={t.name} key={t.name} onClick={() => act({ theme: i })}>
                <i style={{ background: `linear-gradient(135deg, ${t.paper} 50%, ${t.ink} 50% 78%, ${t.acc} 78%)` }} />
              </button>
            ))}
          </span>
          <label className="pick"><span className="sr">Format</span>
            <select value={state.format} onChange={(e) => act({ format: Number(e.target.value) })}>{FORMATS.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select>
          </label>
          <span className="step">
            <button type="button" aria-label="Fewer repeats" disabled={state.repeat <= 1} onClick={() => { engine.current?.showGrid(); act({ repeat: state.repeat - 1 }); }}>−</button>
            <span aria-live="polite">{state.repeat}×</span>
            <button type="button" aria-label="More repeats" disabled={state.repeat >= 7} onClick={() => { engine.current?.showGrid(); act({ repeat: state.repeat + 1 }); }}>+</button>
          </span>
          <button type="button" onPointerEnter={() => engine.current?.showGrid()} onFocus={() => engine.current?.showGrid()} onClick={() => { engine.current?.showGrid(); act({ align: (state.align + 1) % 3 }); }}>{ALIGNS[state.align]}</button>
          <label className="rule"><span>Much</span><input type="range" min={0} max={100} value={Math.round(state.amount * 100)} aria-label="How much" onChange={(e) => act({ amount: Number(e.target.value) / 100 })} /></label>
          <label className="rule"><span>Fast</span><input type="range" min={0} max={100} value={Math.round(state.speed * 100)} aria-label="How fast" onChange={(e) => { setBpm(0); engine.current?.setTempo(0); act({ speed: Number(e.target.value) / 100 }); }} /></label>
          <button type="button" aria-pressed={anatomy} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(true); }} onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); hold(true); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(false); } }} onBlur={() => hold(false)} onContextMenu={(e) => e.preventDefault()}>Anatomy</button>
          <button type="button" aria-pressed={mic === 'on'} onClick={toggleMic}>{mic === 'on' ? 'Stop listening' : mic === 'refused' ? 'No microphone' : 'Listen'}</button>
          <button type="button" onClick={tap}>{bpm ? `${bpm} bpm` : 'Tap tempo'}</button>
          {bpm > 0 && <button type="button" aria-label="Stop the tempo" onClick={() => { setBpm(0); taps.current = []; engine.current?.setTempo(0); }}>×</button>}
          <button type="button" aria-expanded={take} onClick={() => { engine.current?.interact(); setTake(!take); setAbout(false); }}>Take it</button>
          <button type="button" aria-expanded={about} onClick={() => { setAbout(!about); setTake(false); }}>How it works</button>
        </div>

        {take && (
          <div className="ll-pop take" role="group" aria-label="Take the poster">
            <button type="button" onClick={async () => { setTake(false); setSaid('Printing at four times the size.'); setSaid((await engine.current?.png()) ? 'Image saved.' : 'This browser would not make the image.'); }}>Image, 4×</button>
            <button type="button" onClick={() => { setTake(false); setSaid('Recording five seconds.'); engine.current?.video((ok) => setSaid(ok ? 'Loop saved.' : 'This browser cannot record the canvas.')); }}>Five second loop</button>
            <button type="button" onClick={() => { setTake(false); engine.current?.svgFile(); setSaid('Outlines saved as SVG.'); }}>SVG outlines</button>
            <button type="button" onClick={() => { const url = window.location.origin + window.location.pathname + toHash(state); window.history.replaceState(null, '', url); void navigator.clipboard.writeText(url).then(() => setSaid('Link copied.'), () => setSaid('The link is in the address bar.')); }}>Copy link</button>
          </div>
        )}
        {about && (
          <p className="ll-pop how">
            Each letter is drawn large on a hidden canvas and its edge is traced into an outline, with the variable font’s axes set for that letter alone. Every behaviour bends, cuts or scatters those outlines, which is why the screen, the 4× image and the SVG are the same shapes. Gravity is simplified: letters collide as bundles of circles. Sound is measured on your device and never recorded.
          </p>
        )}

        <div className="strip" role="radiogroup" aria-label="Behaviour">
          {BEHAVIOURS.map((name, i) => (
            <button type="button" role="radio" aria-checked={state.b === i} aria-label={name} key={name} onClick={() => act({ b: i })}>
              <canvas data-b={i} data-name={name} data-on={state.b === i ? '1' : '0'} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
