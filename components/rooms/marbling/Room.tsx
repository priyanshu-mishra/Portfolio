'use client';

import { Hanken_Grotesk, Young_Serif } from 'next/font/google';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HINTS, makeEngine, type Engine, type Print, type State, type Tool } from './engine';
import { INKS, PATTERNS } from './logic';
import './marbling.css';

const serif = Young_Serif({ subsets: ['latin'], weight: '400', preload: false });
const sans = Hanken_Grotesk({ subsets: ['latin'], preload: false });

const jar = (hex: string) => (
  <svg viewBox="0 0 40 60" aria-hidden="true">
    <path d="M9 30 Q9 24 15 23 L25 23 Q31 24 31 30 L31 52 Q31 56 26 56 L14 56 Q9 56 9 52 Z" fill="#D3E6EA" opacity=".22" />
    <path d="M11 36 L29 36 L29 52 Q29 54 26 54 L14 54 Q11 54 11 52 Z" fill={hex} />
    <rect x="17" y="13" width="6" height="35" rx="3" fill="#D3E6EA" opacity=".55" />
    <rect x="13" y="20" width="14" height="5" rx="1.5" fill="#C9A45C" />
    <ellipse cx="20" cy="9" rx="7" ry="9" fill="#B5301F" />
    <path d="M13 28 Q12 40 13 50" stroke="#fff" strokeWidth="2" fill="none" opacity=".5" strokeLinecap="round" />
  </svg>
);
const wood = '#B4733B', brass = '#E0B563';
const teeth = (n: number, x0: number, gap: number, len: number) => Array.from({ length: n }, (_, i) => `M${x0 + i * gap} 24v${len}`).join('');
const TOOLS: { id: Tool; name: string; key: string; art: ReactNode }[] = [
  { id: 'stylus', name: 'Stylus', key: 'S', art: <><path d="M44 8 L17 40" stroke={wood} strokeWidth="6" strokeLinecap="round" /><path d="M17 40 L8 52" stroke={brass} strokeWidth="2.5" strokeLinecap="round" /></> },
  { id: 'rake', name: 'Rake', key: 'R', art: <><path d={teeth(5, 10, 11, 24)} stroke={brass} strokeWidth="3" strokeLinecap="round" /><rect x="4" y="14" width="56" height="11" rx="3" fill={wood} /></> },
  { id: 'comb', name: 'Comb', key: 'C', art: <><path d={teeth(14, 7, 3.85, 18)} stroke={brass} strokeWidth="1.6" strokeLinecap="round" /><rect x="4" y="14" width="56" height="11" rx="3" fill={wood} /></> },
  { id: 'swirl', name: 'Swirl', key: 'W', art: <><path d="M30 37 c-4 0 -4 6 1 6 c8 0 9 -11 0 -13 c-13 -2 -17 16 -3 20 c12 3 25 -4 24 -14" stroke="#D3E6EA" strokeWidth="2.2" fill="none" strokeLinecap="round" /><path d="M52 8 L32 38" stroke={wood} strokeWidth="5.5" strokeLinecap="round" /></> },
];

const EMPTY: State = { tool: 'drop', ink: 0, say: HINTS.drop, prints: [], lifting: false, canUndo: false, under: 0, drops: 0, strokes: 0, showing: -1, wavy: false };

export default function Room() {
  const [s, setS] = useState<State>(EMPTY);
  const [open, setOpen] = useState<number | null>(null);
  const [note, setNote] = useState(false);
  const [wall, setWall] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [dead, setDead] = useState(false);
  const host = useRef<HTMLDivElement>(null), well = useRef<HTMLDivElement>(null), line = useRef<HTMLOListElement>(null);
  const engine = useRef<Engine | null>(null);

  useEffect(() => {
    const e = makeEngine(host.current!, well.current!, (i) => line.current?.children[i]?.getBoundingClientRect() ?? null, setS);
    if (!e) { queueMicrotask(() => setDead(true)); return; }
    engine.current = e;
    return () => { e.dispose(); engine.current = null; };
  }, []);
  useEffect(() => {
    const host_ = host.current?.querySelector('canvas');
    host_?.setAttribute('aria-label', `Marbling bath with ${s.drops} drops of ink and ${s.strokes} strokes. Arrow keys move, Space touches the water; hold it and use the arrows to draw.`);
  }, [s.drops, s.strokes]);
  useEffect(() => {
    if (!wall) return;
    const t = window.setTimeout(() => setWall(null), 7000);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setWall(null);
    window.addEventListener('keydown', esc);
    return () => { clearTimeout(t); window.removeEventListener('keydown', esc); };
  }, [wall]);

  const go = () => engine.current!;
  const picked: Print | undefined = s.prints.find((p) => p.id === open);

  return (
    <div className={`mb ${sans.className}`} style={{ '--serif': serif.style.fontFamily } as CSSProperties}>
      <style>{`[data-slug="marbling"]{--room-font:${serif.style.fontFamily};--nav-ink:#D3E6EA;--room-paper:#10243A}`}</style>
      <div className="mb-host" ref={host} />

      <ol className="mb-line" ref={line} aria-label="Prints drying">
        {Array.from({ length: 6 }, (_, i) => {
          const p = s.prints[i];
          return (
            <li key={p?.id ?? `empty-${i}`} style={{ '--i': i } as CSSProperties}>
              {p && (
                <button type="button" className="mb-hung" aria-expanded={open === p.id} aria-label={`Print ${p.id}: save it, or use it`} onClick={() => setOpen(open === p.id ? null : p.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in this tab */}
                  <img src={p.url} alt="" style={{ aspectRatio: p.ratio }} />
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {picked && (
        <div className="mb-menu" role="group" aria-label={`Print ${picked.id}`} onKeyDown={(e) => e.key === 'Escape' && setOpen(null)}>
          <button type="button" autoFocus onClick={() => { setOpen(null); go().save(picked); }}>Save PNG</button>
          <button type="button" onClick={() => { setOpen(null); go().backdrop(picked).then(setWall); }}>Paper the wall with it</button>
          <button type="button" onClick={() => { setOpen(null); go().again(picked); }}>Marble over it</button>
        </div>
      )}

      <div className="mb-well" ref={well} />
      {dead && <p className="mb-dead">The bath needs WebGL2, which this browser has not provided. Try a recent version of another one.</p>}
      <p className="mb-say" aria-live="polite">{s.say}</p>

      <div className="mb-bench">
        <div className="mb-jars" role="group" aria-label="Inks, on droppers">
          {INKS.map((k, i) => (
            <button type="button" key={k.name} aria-pressed={s.tool === 'drop' && s.ink === i} onClick={() => go().setInk(i)} title={`${k.name} (${i + 1})`}>
              {jar(k.hex)}<span className="mb-name">{k.name}</span>
            </button>
          ))}
        </div>
        <div className="mb-tools" role="group" aria-label="Tools">
          {TOOLS.map((t) => (
            <button type="button" key={t.id} aria-pressed={s.tool === t.id} onClick={() => go().setTool(t.id)} title={`${t.name} (${t.key})`}>
              <svg viewBox="0 0 64 60" aria-hidden="true">{t.art}</svg><span>{t.name}</span>
            </button>
          ))}
        </div>
        <button type="button" className="mb-lift" onClick={() => go().lift()} disabled={s.lifting}>
          <svg viewBox="0 0 64 60" aria-hidden="true">
            <path d="M8 22 L52 17 L58 46 L13 52 Z" fill="#B9AE93" /><path d="M7 18 L51 13 L57 42 L12 48 Z" fill="#DCD3BC" />
            <path d="M6 14 L50 9 L54 30 Q50 36 44 39 L11 44 Z" fill="#F6F1E1" /><path d="M54 30 Q44 28 44 39 Q52 39 54 30 Z" fill="#B5301F" />
          </svg>
          <span>Lift a print</span>
        </button>
        <div className="mb-small">
          <button type="button" onClick={() => go().undo()} disabled={!s.canUndo}>Undo</button>
          <button type="button" onClick={() => go().fresh()} disabled={s.lifting}>Fresh water</button>
          {(s.tool === 'rake' || s.tool === 'comb') && <>
            <button type="button" onClick={() => go().spread(1 / 1.2)} aria-label="Teeth closer together">Closer teeth</button>
            <button type="button" onClick={() => go().spread(1.2)} aria-label="Teeth further apart">Wider teeth</button>
          </>}
          {(s.tool === 'rake' || s.tool === 'comb' || s.tool === 'stylus') && <button type="button" aria-pressed={s.wavy} onClick={() => go().wave()}>Wavy</button>}
        </div>
        <div className="mb-show" role="group" aria-label="Watch a traditional pattern being made">
          <span>Watch me make</span>
          {PATTERNS.map((p, i) => <button type="button" key={p} aria-pressed={s.showing === i} disabled={s.lifting} onClick={() => go().show(i)}>{p}</button>)}
          <button type="button" className="mb-how" aria-expanded={note} onClick={() => setNote(!note)}>How it works</button>
        </div>
      </div>

      {note && (
        <aside className="mb-note" onKeyDown={(e) => e.key === 'Escape' && setNote(false)}>
          <h2>How it works</h2>
          <p>Marbling is ink floating on thickened water. Each drop pushes the ink around it aside without changing its area, and each comb slides it along. I use the formulas for those moves set out by Aubrey Jaffer and colleagues, so a print is worked out again from your steps at full size. It is a drawing of marbling, not a fluid simulation: no currents, no surfactant, no drying. A print comes off mirrored, as a real one does.</p>
          <p>Keys: D dropper, 1 to 6 inks, S R C W tools, V wavy, [ and ] teeth, L lift, Z undo, F fresh water. On the water, arrows move and Space touches.</p>
          <p><a href="https://people.csail.mit.edu/jaffer/Marbling/" target="_blank" rel="noreferrer">Jaffer’s mathematics of marbling</a></p>
          <div>
            <button type="button" onClick={() => navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {})}>{copied ? 'Link copied' : 'Copy a link to this bath'}</button>
            <button type="button" autoFocus onClick={() => setNote(false)}>Close</button>
          </div>
        </aside>
      )}

      {wall && <button type="button" className="mb-wall" autoFocus style={{ backgroundImage: `url(${wall})` }} onClick={() => setWall(null)}><span>Back to the bench</span></button>}
    </div>
  );
}
