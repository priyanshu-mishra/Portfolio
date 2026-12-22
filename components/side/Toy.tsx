'use client';

import { useEffect, useRef, useState } from 'react';
import { PAGES, READING_ROOM_URL, type ToyId } from '@/content/side';
import { live, setBeat, setVerb, verb } from '@/components/stage/bridge';
import { STEPS, TRACKS, createSynth } from './synth';

const Slider = ({ label, value, min, max, step, text, onChange }: { label: string; value: number; min: number; max: number; step: number; text: string; onChange: (v: number) => void }) => (
  <label className="toy-slider"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => onChange(+e.target.value)} /><b>{text}</b></label>
);

function Music() {
  // React keeps its own copy: the compiler caches reads of live.toy and would never repaint them
  const [T, setT] = useState(() => ({ seq: Array.from(live.toy.seq), bpm: live.toy.bpm, swing: live.toy.swing })), [on, setOn] = useState(false), synth = useRef<ReturnType<typeof createSynth> | null>(null);
  const make = () => (synth.current ??= createSynth()), put = (p: Partial<typeof T>) => { setBeat(p); setT({ ...T, ...p }); };
  const heads = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => () => { synth.current?.close(); }, []);
  // the playhead moves without re-rendering
  useEffect(() => { if (!on) return; let raf = 0, was = -2; const go = () => { const s = live.toy.step; if (s !== was) { heads.current.forEach((b, i) => b?.classList.toggle('now', i % STEPS === s)); was = s; } raf = requestAnimationFrame(go); }; go(); const all = heads.current; return () => { cancelAnimationFrame(raf); all.forEach((b) => b?.classList.remove('now')); }; }, [on]);
  return (
    <>
      <div className="seq" role="group" aria-label="Beat grid: four sounds, eight steps">
        {TRACKS.map((name, k) => (
          <div key={name} className="seq-row"><span>{name}</span>
            {Array.from({ length: STEPS }, (_, s) => { const i = k * STEPS + s; return <button key={s} ref={(el) => { heads.current[i] = el; }} type="button" aria-pressed={!!T.seq[i]} aria-label={`${name}, step ${s + 1}`} onClick={() => { const v = T.seq[i] ? 0 : 1; if (v && !on) make().hit(k, s); put({ seq: T.seq.with(i, v) }); }} />; })}
          </div>
        ))}
      </div>
      <div className="toy-row"><button type="button" className="btn" onClick={() => { if (on) make().stop(); else void make().start(); setOn(!on); }}>{on ? 'Stop' : 'Play'}</button>
        <button type="button" className="toy-link" onClick={() => put({ seq: T.seq.map(() => 0) })}>Clear</button></div>
      <Slider label="Swing" min={0} max={0.6} step={0.02} value={T.swing} text={`${Math.round(T.swing * 100)}%`} onChange={(v) => put({ swing: v })} />
      <Slider label="Tempo" min={60} max={150} step={1} value={T.bpm} text={`${T.bpm}`} onChange={(v) => put({ bpm: v })} />
    </>
  );
}

const WEIGHT = ['The knot holds.', 'Weight goes on. The plan bends.', 'It stops looking like a plan.', 'Now breathe, and find a frame.'];
function Mat() {
  const [stage, setStage] = useState(0), held = useRef(false);
  useEffect(() => {
    let raf = 0, last = performance.now(), was = 0;
    const go = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; const T = live.toy; T.press = Math.max(0, Math.min(1, T.press + (held.current ? dt / 2.2 : -dt / 0.9)));
      if (T.press !== was) { was = T.press; setVerb('melt', T.press * 0.55); setStage(T.press < 0.08 ? 0 : T.press < 0.5 ? 1 : T.press < 0.96 ? 2 : 3); } raf = requestAnimationFrame(go); };
    raf = requestAnimationFrame(go);
    const up = () => { held.current = false; }; window.addEventListener('pointerup', up); window.addEventListener('blur', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointerup', up); window.removeEventListener('blur', up); live.toy.press = 0; setVerb('melt', 0); };
  }, []);
  const down = (v: boolean) => { held.current = v; };
  return <div className="toy-row"><button type="button" className="btn hold" onPointerDown={() => down(true)} onPointerCancel={() => down(false)} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); down(true); } }} onKeyUp={() => down(false)} onBlur={() => down(false)}>Press and hold</button><p aria-live="polite">{WEIGHT[stage]}</p></div>;
}

const STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
function Lens() {
  const [i, setI] = useState(2), [shots, setShots] = useState<string[]>([]), [flash, setFlash] = useState(0);
  useEffect(() => { live.toy.stop = i / (STOPS.length - 1); }, [i]);
  const shoot = () => {
    if (!live.running) return;
    live.snap = (src) => {
      const c = document.createElement('canvas'); c.width = 600; c.height = 400; const x = c.getContext('2d'); if (!x) return;
      const h = Math.min(src.height, src.width / 1.5) * 0.86, w = h * 1.5, cx = live.wide ? src.width * 0.3 : src.width / 2, cy = live.wide ? src.height / 2 : src.height * 0.3;
      x.fillStyle = getComputedStyle(document.body).backgroundColor; x.fillRect(0, 0, 600, 400); x.drawImage(src, cx - w / 2, cy - h / 2, w, h, 0, 0, 600, 400);
      setShots((l) => [c.toDataURL('image/jpeg', 0.86), ...l].slice(0, 4)); if (!live.reduced) setFlash((n) => n + 1);
    };
  };
  return (
    <>
      <Slider label="Aperture" min={0} max={STOPS.length - 1} step={1} value={i} text={`f/${STOPS[i]}`} onChange={setI} />
      <div className="toy-row"><button type="button" className="btn" onClick={shoot}>Take a picture</button><p aria-live="polite">{shots.length ? `${shots.length} on the sheet` : 'The sheet is empty.'}</p></div>
      {shots.length > 0 && <ul className="prints">{shots.map((s, k) => <li key={s.slice(-40) + k}><a href={s} download={`frame-${shots.length - k}.jpg`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in the page */}
        <img src={s} alt={`Your picture ${shots.length - k}: save it`} width={600} height={400} /></a></li>)}</ul>}
      {flash > 0 && <span key={flash} className="shutter" aria-hidden="true" />}
    </>
  );
}

function Table() {
  const [n, setN] = useState(0);
  return <div className="toy-row"><button type="button" className="btn" onClick={() => { live.toy.ask++; setN(n + 1); verb('splash', { strength: 0.6 }); }}>Ask the question</button><p aria-live="polite">{n === 0 ? 'The room is quiet.' : n === 1 ? 'Hands go up around the table.' : 'And that raises another one.'}</p></div>;
}

function Book() {
  const [i, setI] = useState(0);
  return (
    <>
      <blockquote key={i} className="toy-page" aria-live="polite">{PAGES[i]}</blockquote>
      <div className="toy-row"><button type="button" className="btn" onClick={() => { live.toy.page++; setI((i + 1) % PAGES.length); }}>Turn the page</button><a href={READING_ROOM_URL}>Open the reading room</a></div>
    </>
  );
}

function Page() {
  const [hue, setHue] = useState(264), [wide, setWide] = useState(100), [heavy, setHeavy] = useState(560), [grid, setGrid] = useState(false);
  useEffect(() => { const s = document.body.style; s.setProperty('--toy-hue', `${hue}`); s.setProperty('--toy-wide', `${wide}%`); s.setProperty('--toy-heavy', `${heavy}`); document.body.toggleAttribute('data-toy-grid', grid); }, [hue, wide, heavy, grid]);
  useEffect(() => () => { ['--toy-hue', '--toy-wide', '--toy-heavy'].forEach((k) => document.body.style.removeProperty(k)); document.body.removeAttribute('data-toy-grid'); }, []);
  return (
    <>
      <Slider label="Colour" min={0} max={360} step={1} value={hue} text={`${hue}°`} onChange={setHue} />
      <Slider label="Width" min={62} max={125} step={1} value={wide} text={`${wide}%`} onChange={setWide} />
      <Slider label="Weight" min={200} max={900} step={10} value={heavy} text={`${heavy}`} onChange={setHeavy} />
      <div className="toy-row"><button type="button" className="btn" aria-pressed={grid} onClick={() => setGrid(!grid)}>{grid ? 'Hide the grid' : 'Show the grid'}</button></div>
    </>
  );
}

const TOY: Record<ToyId, () => React.ReactNode> = { music: Music, 'jiu-jitsu': Mat, photography: Lens, teaching: Table, 'reading-room': Book, interfaces: Page };
export function Toy({ id }: { id: ToyId }) { const T = TOY[id]; return <div className="toy"><T /></div>; }
