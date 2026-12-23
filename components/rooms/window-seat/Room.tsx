'use client';

import { Overpass, Overpass_Mono } from 'next/font/google';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { Sound } from './audio';
import { createRide, type Ride, type Status } from './engine';
import { INK, INK_DIM, WEATHERS, cabin, clock, readHash, skyBody, type Weather } from './journey';
import './room.css';

const face = Overpass({ subsets: ['latin'] });
const mono = Overpass_Mono({ subsets: ['latin'], weight: ['400', '600'] });

function firstView() {
  const q = readHash(window.location.hash), now = new Date();
  return { seed: q.seed ?? 1 + Math.floor(Math.random() * 999998), km: q.km ?? 0, hour: q.hour ?? now.getHours() + now.getMinutes() / 60, weather: q.weather ?? ('Clear' as Weather) };
}

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fadeRef = useRef<HTMLCanvasElement>(null);
  const orb = useRef<HTMLButtonElement>(null);
  const ride = useRef<Ride | null>(null);
  const sound = useRef<Sound | null>(null);
  const finger = useRef({ down: false, moved: false, x: 0, y: 0, x0: 0, y0: 0, held: 0, timer: 0 });
  const [start] = useState(firstView);
  const [status, setStatus] = useState<Status>({ hour: start.hour, km: start.km, next: '', place: '', stopped: false, rare: false });
  const [weather, setWeather] = useState<Weather>(start.weather);
  const [lever, setLever] = useState(72);
  const [blind, setBlind] = useState(0);
  const [audible, setAudible] = useState(false);
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [said, setSaid] = useState('');
  const [key, setKey] = useState<{ x: number; y: number; down: boolean } | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const el = canvas.current!;
    document.documentElement.style.setProperty('--room-font', face.style.fontFamily);
    const snd = new Sound();
    const r = createRide(el, orb.current!, { ...start, font: face.style.fontFamily, reduced: reducedMotion, sound: snd, onStatus: setStatus });
    if (!r) { queueMicrotask(() => setBroken(true)); return; }
    ride.current = r; sound.current = snd;
    (el as HTMLCanvasElement & { ride?: Ride }).ride = r; // for timing from the console
    void document.fonts.load(`800 40px ${face.style.fontFamily}`);
    let timer = 0;
    const cross = () => {
      const over = fadeRef.current!;
      r.redraw();
      over.width = el.width; over.height = el.height;
      over.getContext('2d')!.drawImage(el, 0, 0);
      over.style.transition = 'none'; over.style.opacity = '1';
      r.advance();
      requestAnimationFrame(() => { over.style.transition = 'opacity 2.2s ease-in-out'; over.style.opacity = '0'; });
    };
    const motion = () => {
      window.clearInterval(timer);
      if (reducedMotion()) { r.stop(); r.redraw(); timer = window.setInterval(() => { if (!document.hidden && !finger.current.down) cross(); }, 9000); }
      else r.start();
    };
    const hide = () => { snd.hush(document.hidden); if (document.hidden) r.stop(); else if (!reducedMotion()) r.start(); };
    const ro = new ResizeObserver(() => r.resize());
    ro.observe(el);
    const ctl = new AbortController();
    window.addEventListener(MOTION_CHANGE, motion, { signal: ctl.signal });
    document.addEventListener('visibilitychange', hide, { signal: ctl.signal });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setHelp(false); }, { signal: ctl.signal });
    window.history.replaceState(window.history.state, '', r.link());
    motion();
    const held = finger.current;
    return () => {
      window.clearInterval(timer); window.clearInterval(held.timer); ctl.abort(); ro.disconnect(); r.dispose(); snd.dispose(); ride.current = null;
      document.documentElement.style.removeProperty('--room-font');
    };
  }, [start]);

  const keep = () => { if (ride.current) window.history.replaceState(window.history.state, '', ride.current.link()); setCopied(false); };

  // ---- the glass ----
  const at = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] as const; };
  const lift = () => { finger.current.down = false; window.clearInterval(finger.current.timer); };
  const press = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = ride.current; if (!r) return;
    const [x, y] = at(e), f = finger.current;
    e.currentTarget.setPointerCapture(e.pointerId);
    r.touch(); setKey(null);
    Object.assign(f, { down: true, moved: false, x, y, x0: x, y0: y, held: 0 });
    if (!r.fogged(x, y)) r.breathe(x, y, 0.85, 0.34);
    window.clearInterval(f.timer);
    f.timer = window.setInterval(() => { if (f.down && !f.moved) r.breathe(f.x, f.y, 0.16, 0.34 + Math.min(0.4, (f.held += 0.06) * 0.25)); }, 60);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const f = finger.current; if (!f.down) return;
    const [x, y] = at(e);
    if (!f.moved && Math.hypot(x - f.x0, y - f.y0) < 0.012) return;
    f.moved = true;
    ride.current?.wipe(f.x, f.y, x, y);
    f.x = x; f.y = y;
  };
  const glassKey = (e: KeyboardEvent) => {
    const r = ride.current; if (!r) return;
    const k = key ?? { x: 0.5, y: 0.5, down: false };
    const d = e.key === 'ArrowLeft' ? [-0.02, 0] : e.key === 'ArrowRight' ? [0.02, 0] : e.key === 'ArrowUp' ? [0, -0.03] : e.key === 'ArrowDown' ? [0, 0.03] : null;
    if (d) {
      const x = Math.min(0.99, Math.max(0.01, k.x + d[0])), y = Math.min(0.99, Math.max(0.01, k.y + d[1]));
      if (k.down) r.wipe(k.x, k.y, x, y);
      setKey({ x, y, down: k.down });
    } else if (e.key === ' ') {
      r.touch();
      if (!k.down && !r.fogged(k.x, k.y)) r.breathe(k.x, k.y, 0.85, 0.34);
      setKey({ ...k, down: !k.down });
      setSaid(k.down ? 'Finger lifted' : 'Finger on the glass');
    } else if (e.key === 'b') { r.touch(); r.breathe(k.x, k.y, 0.85, 0.4); }
    else if (e.key === 'c') r.wipeAll();
    else return;
    e.preventDefault();
  };
  const huff = () => { const r = ride.current; if (!r) return; r.touch(); r.breathe(0.5, 0.52, 0.9, 0.46); setSaid('The glass fogs over'); };

  // ---- the sun, the blind ----
  const drag = useRef({ x: 0, y: 0 });
  const grab = (e: PointerEvent<HTMLElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; };
  const dragSun = (e: PointerEvent<HTMLElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    ride.current?.addHour(((e.clientX - drag.current.x) / (canvas.current!.clientWidth * 0.84)) * 12);
    drag.current.x = e.clientX;
    setStatus((s) => ({ ...s }));
  };
  const sunKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.5 : e.key === 'PageUp' ? 3 : e.key === 'PageDown' ? -3 : 0;
    if (!d) return;
    e.preventDefault(); ride.current?.addHour(d); setStatus((s) => ({ ...s, hour: (s.hour + d + 24) % 24 })); keep();
  };
  const dragBlind = (e: PointerEvent<HTMLElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const h = canvas.current!.clientHeight, d = ((e.clientY - drag.current.y) / h) * 100;
    drag.current.y = e.clientY;
    setBlind((b) => Math.min(96, Math.max(0, b + d)));
  };
  const blindKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowDown' ? 12 : e.key === 'ArrowUp' ? -12 : e.key === 'End' ? 100 : e.key === 'Home' ? -100 : e.key === 'Enter' || e.key === ' ' ? (blind > 40 ? -100 : 100) : 0;
    if (!d) return;
    e.preventDefault(); setBlind((b) => Math.min(96, Math.max(0, b + d)));
  };

  // ---- the sill ----
  const choose = (w: Weather) => { setWeather(w); ride.current?.setWeather(w); keep(); };
  const pull = (v: number) => { setLever(v); ride.current?.setLever(v / 100); keep(); };
  const postcard = () => ride.current?.postcard((b, place) => {
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = `window-seat-${place.toLowerCase().replace(/ /g, '-')}.png`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setSaid(`Postcard from ${place} saved`);
  });
  const copy = async () => {
    keep();
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); } catch { setSaid('Copy the link from the address bar'); }
  };

  const body = skyBody(status.hour);
  const where = status.stopped ? `Stopped at ${status.place}` : status.next ? `Next, ${status.next}` : '';

  return (
    <div className="ws" style={{ '--wall': cabin(status.hour), '--ink-on-wall': INK, '--dim': INK_DIM, '--mono': mono.style.fontFamily } as CSSProperties}>
      <div className="ws-window">
        <canvas
          ref={canvas} tabIndex={0} role="application"
          aria-label={`The view from a train window, ${clock(status.hour)}, ${weather.toLowerCase()}. ${where}. Press Space to put a finger on the glass, arrow keys to draw, B to breathe, C to wipe it clean.`}
          onPointerDown={press} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onKeyDown={glassKey} onBlur={() => setKey(null)}
        />
        <canvas ref={fadeRef} className="ws-fade" aria-hidden="true" />
        {key && <i className="ws-finger" data-down={key.down} style={{ left: `${key.x * 100}%`, top: `${key.y * 100}%` }} />}
        <button
          ref={orb} type="button" className="ws-orb" role="slider" aria-label={`Drag the ${body.day ? 'sun' : 'moon'} to change the hour`}
          aria-valuemin={0} aria-valuemax={24} aria-valuenow={Math.round(status.hour * 10) / 10} aria-valuetext={`${body.day ? 'Sun' : 'Moon'}, ${clock(status.hour)}`}
          onPointerDown={grab} onPointerMove={dragSun} onPointerUp={keep} onKeyDown={sunKey}
        />
        <div className="ws-blind" style={{ height: `${blind}%` }}>
          <button
            type="button" role="slider" aria-label="Blind" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={96} aria-valuenow={Math.round(blind)} aria-valuetext={blind < 4 ? 'Up' : `${Math.round(blind)} per cent down`}
            onPointerDown={grab} onPointerMove={dragBlind} onKeyDown={blindKey}
          ><span>Blind</span></button>
        </div>
        {broken && <p className="ws-broken">This view needs WebGL2, which this browser is not offering.</p>}
      </div>

      <div className="ws-sill">
        <div className="ws-top">
          <p className="ws-hint">Hold the glass to fog it, then draw with your finger.</p>
          <p className="ws-board"><time>{clock(status.hour)}</time><span>{status.km.toFixed(1)} km</span><span>{where}</span></p>
        </div>
        <fieldset className="ws-weather">
          <legend>Weather</legend>
          {WEATHERS.map((w) => (
            <label key={w}><input type="radio" name="ws-weather" checked={weather === w} onChange={() => choose(w)} /><span>{w}</span></label>
          ))}
        </fieldset>
        <label className="ws-lever">
          <span>{lever < 3 ? 'Stopping' : 'Speed'}</span>
          <input type="range" min={0} max={100} value={lever} aria-valuetext={lever < 3 ? 'Stop at the next station' : `${lever} per cent`} onChange={(e) => pull(Number(e.target.value))} />
        </label>
        <div className="ws-tools">
          <button type="button" aria-pressed={audible} onClick={() => setAudible(sound.current?.toggle() ?? false)}>{audible ? 'Sound on' : 'Sound off'}</button>
          <button type="button" onClick={huff}>Breathe</button>
          <button type="button" onClick={postcard}>Postcard</button>
          <button type="button" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>
          <button type="button" aria-expanded={help} onClick={() => setHelp(!help)}>How it works</button>
        </div>
      </div>

      {help && (
        <div className="ws-help" role="note">
          <p>Nothing here is filmed. The line is generated from one number, so the same link rides the same route. Far things move slower because the picture is worked out in metres. The hour starts at your own clock. Drag the sun or moon to change it, pull the blind, move the lever to the left end to stop. The stations are made up. Stay a while: draw something, and watch the trains.</p>
          <button type="button" onClick={() => setHelp(false)}>Close</button>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
