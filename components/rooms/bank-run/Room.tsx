'use client';

import { Gloock, Spline_Sans_Mono } from 'next/font/google';
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { LEVELS, PER_BEAT, RECOVERY, ORDERLY, allowed, cost, exposure, seeded, standing, start, verdict, won, type Action, type Level } from './logic';
import { Stage, type View } from './stage';
import { Press } from './audio';
import './room.css';

const display = Gloock({ subsets: ['latin'], weight: '400', preload: false });
const figures = Spline_Sans_Mono({ subsets: ['latin'], preload: false });

/** #level=3 opens a level, #seed=42 an endless sheet. */
function fromHash(): Level | null {
  const m = /^#(level|seed)=(\d{1,7})$/.exec(window.location.hash);
  if (!m) return null;
  return m[1] === 'seed' ? seeded(Number(m[2])) : (LEVELS[Number(m[2]) - 1] ?? null);
}

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const [sound] = useState(() => new Press());
  const [view, setView] = useState<View | null>(null);
  const [intro, setIntro] = useState(() => !/^#(level|seed)=\d+$/.test(window.location.hash));
  const [picked, setPicked] = useState<number | null>(null);
  const [armed, setArmed] = useState(false);
  const [loupe, setLoupe] = useState(false);
  const [heard, setHeard] = useState(false);
  const [note, setNote] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reduced, setReduced] = useState(reducedMotion);
  const dragged = useRef(false);
  const replayed = useRef(false);

  useEffect(() => {
    const s = (stage.current = new Stage(canvas.current!, sound, setView));
    s.serif = `${display.style.fontFamily}`; s.mono = `${figures.style.fontFamily}`;
    const linked = fromHash();
    if (linked) s.load(linked); else s.load(LEVELS[6], true);
    const sync = () => setReduced(reducedMotion());
    window.addEventListener(MOTION_CHANGE, sync);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'l' || e.key === 'L') { s.loupe = !s.loupe; setLoupe(s.loupe); }
      if (e.key === 'Escape') { setPicked(null); setArmed(false); setNote(false); s.setGhost(null); }
    };
    window.addEventListener('keydown', key);
    return () => { s.destroy(); window.removeEventListener(MOTION_CHANGE, sync); window.removeEventListener('keydown', key); sound.dispose(); };
  }, [sound]);

  const over = !!view?.over, replaying = !!view?.replay, level = view?.level;
  // the film plays itself once, after the last thread has landed
  useEffect(() => {
    if (!over || replayed.current) return;
    const t = setTimeout(() => { replayed.current = true; stage.current?.replay(); }, 2600);
    return () => clearTimeout(t);
  }, [over]);

  const open = (next: Level, hash: string) => {
    replayed.current = false;
    setIntro(false); setPicked(null); setArmed(false); setCopied(false);
    stage.current!.load(next);
    window.history.replaceState(null, '', hash);
  };
  const play = (i: number) => open(LEVELS[i], `#level=${i + 1}`);
  const endless = () => { const n = 1 + Math.floor(Math.random() * 99999); open(seeded(n), `#seed=${n}`); };

  const words = useMemo(() => (over && view ? verdict(start(view.level), view.state, view.moves, view.level.goal) : ''), [over, level]); // eslint-disable-line react-hooks/exhaustive-deps

  const st = view?.state;
  const at = level ? LEVELS.indexOf(level) : -1;
  const open_ = st ? standing(st) : 0;
  const can = (a: Action) => !!st && !over && allowed(st, a);
  const act = (a: Action) => { stage.current!.do(a); };

  const tapBank = (i: number) => {
    if (armed) { act({ type: 'lend', bank: i }); return; }
    setPicked(picked === i ? null : i);
    stage.current!.setGhost(picked === i ? null : i);
  };
  const dragStart = (e: ReactPointerEvent<HTMLButtonElement>) => { dragged.current = false; e.currentTarget.setPointerCapture(e.pointerId); };
  const dragMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const s = stage.current!, p = s.local(e.clientX, e.clientY), v = s.vaultAt();
    if (!dragged.current && Math.hypot(p.x - v.x, p.y - v.y) < 40) return;
    dragged.current = true; s.setDrag(p);
  };
  const dragEnd = (e: ReactPointerEvent) => {
    const s = stage.current!;
    s.setDrag(null);
    if (!dragged.current) return;
    const i = s.bankAt(s.local(e.clientX, e.clientY));
    if (i >= 0) act({ type: 'lend', bank: i });
  };

  const save = () => canvas.current!.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `bank-run-${level!.id}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  const sheet = picked !== null && st && !over && !intro ? st.banks[picked] : null;

  return (
    <div className={`br ${figures.className}${armed ? ' armed' : ''}`}>
      <style>{`[data-slug="bank-run"]{--room-font:${display.style.fontFamily}}`}</style>
      <canvas ref={canvas} onClick={intro ? () => play(0) : undefined} role="img" aria-label={st && level ? `A banknote showing ${st.banks.length} made-up banks as engraved rosettes joined by loans. ${open_} open, ${st.banks.length - open_} failed or closed.` : 'A banknote of banks joined by loans.'} />

      {intro && (
        <div className="cover">
          <h2>Bank run</h2>
          <p>One bank is failing. You are the central bank, and you cannot save them all by watching.</p>
          <button type="button" className="go" onClick={() => play(0)}>Take the chair</button>
        </div>
      )}

      {!intro && view && st && level && (
        <>
          <header className="head">
            <h2>{level.name}</h2>
            <p>{level.hint}</p>
          </header>
          <dl className="score">
            <div><dt>Vault</dt><dd>{st.vault}</dd></div>
            <div><dt>Open, keep {level.goal}</dt><dd className={open_ < level.goal ? 'short' : ''}>{open_}</dd></div>
            <div><dt>Beat</dt><dd>{st.beat}</dd></div>
          </dl>

          <div className="spots">
            {view.spots.map((p, i) => {
              const b = st.banks[i];
              return (
                <button key={`${level.id}-${i}`} type="button" aria-pressed={picked === i}
                  style={{ left: p.x, top: p.y, width: Math.max(44, view.r * 1.7), height: Math.max(44, view.r * 1.7) }}
                  aria-label={b.dead ? `${b.name}, ${b.dead === 'closed' ? 'closed' : 'failed'}` : `${b.name}: capital ${Math.round(b.capital * 10) / 10}, cash ${b.cash}, lent ${exposure(st, i)}, deposits ${b.deposits}${armed ? '. Lend 5 coins' : ''}`}
                  onClick={() => tapBank(i)}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse' && picked === null) stage.current!.setGhost(i); }}
                  onPointerLeave={() => { if (picked === null) stage.current!.setGhost(null); }}
                  onFocus={(e) => { if (picked === null && e.currentTarget.matches(':focus-visible')) stage.current!.setGhost(i); }}
                  onBlur={() => { if (picked === null) stage.current!.setGhost(null); }}
                />
              );
            })}
          </div>

          {st.tools.includes('lend') && !over && (
            <button type="button" className="vault" aria-pressed={armed} disabled={st.vault < 5}
              onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={() => stage.current!.setDrag(null)}
              onClick={() => { if (!dragged.current) { setArmed(!armed); setPicked(null); stage.current!.setGhost(null); } }}>
              <span>{armed ? 'Now pick a bank' : 'Drag coins to a bank'}</span>
            </button>
          )}

          {sheet && picked !== null && (
            <section className="slip" aria-label={`${sheet.name}, balance sheet and actions`}>
              <h3>{sheet.name}</h3>
              <p>{sheet.dead ? (sheet.dead === 'closed' ? 'Closed.' : 'Failed.') : `Capital ${Math.round(sheet.capital * 10) / 10}, cash ${sheet.cash}, lent ${exposure(st, picked)}, deposits ${sheet.deposits}. The hatching shows what would fall with it.`}</p>
              {!sheet.dead && (
                <div>
                  <button type="button" disabled={!can({ type: 'lend', bank: picked })} onClick={() => act({ type: 'lend', bank: picked })}>{sheet.took >= PER_BEAT ? 'No more this beat' : 'Lend 5'}</button>
                  {st.tools.includes('close') && <button type="button" disabled={!can({ type: 'close', bank: picked })} onClick={() => { act({ type: 'close', bank: picked }); setPicked(null); }}>Close early, costs {cost(st, { type: 'close', bank: picked })}</button>}
                  {st.tools.includes('pledge') && <button type="button" disabled={!can({ type: 'pledge', bank: picked })} onClick={() => act({ type: 'pledge', bank: picked })}>{sheet.pledged ? 'Guaranteed' : `Guarantee ${sheet.deposits} of deposits`}</button>}
                  {st.tools.includes('cut') && st.loans.map((l, k) => (!l.cut && (l.lender === picked || l.borrower === picked) && !st.banks[l.borrower].paid && !st.banks[l.lender].dead ? (
                    <button key={k} type="button" disabled={!can({ type: 'cut', loan: k })} onClick={() => act({ type: 'cut', loan: k })}>
                      Cut {st.banks[l.lender].name}’s loan to {st.banks[l.borrower].name}, costs {cost(st, { type: 'cut', loan: k })}
                    </button>
                  ) : null))}
                </div>
              )}
              <button type="button" className="shut" onClick={() => { setPicked(null); stage.current!.setGhost(null); }}>Put it away</button>
            </section>
          )}

          {over && (
            <section className="end" aria-live="polite">
              <h3>{won(st, level.goal) ? 'The sheet holds' : st.vault < 0 ? 'You broke your word' : 'The run got through'}</h3>
              <p>{replaying ? 'Running it back.' : words}</p>
              {!replaying && (
                <div>
                  {won(st, level.goal) && at >= 0 && at < LEVELS.length - 1 && <button type="button" className="go" onClick={() => play(at + 1)}>Next sheet</button>}
                  {(at < 0 || (at === LEVELS.length - 1 && won(st, level.goal))) && <button type="button" className="go" onClick={endless}>Another sheet</button>}
                  <button type="button" onClick={() => open(level, window.location.hash)}>Try again</button>
                  {!reduced && <button type="button" onClick={() => stage.current!.replay()}>Run it back</button>}
                  <button type="button" onClick={save}>Keep this note</button>
                  <button type="button" onClick={() => navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true), () => {})}>{copied ? 'Link copied' : 'Copy a link'}</button>
                </div>
              )}
            </section>
          )}

          <nav className="bar" aria-label="Sheets and controls">
            <div className="sheets">
              {LEVELS.map((l, i) => <button key={l.id} type="button" aria-label={`Sheet ${i + 1}, ${l.name}`} aria-pressed={i === at} onClick={() => play(i)}>{i + 1}</button>)}
              <button type="button" aria-pressed={at < 0} onClick={endless} aria-label="Endless">∞</button>
            </div>
            <div className="clock">
              {!over && !reduced && <button type="button" className={view.running ? '' : 'go'} onClick={() => stage.current!.setRunning(!view.running)}>{view.running ? 'Hold clock' : 'Start clock'}</button>}
              {!over && <button type="button" onClick={() => stage.current!.nextBeat()}>Next beat</button>}
              <button type="button" aria-pressed={loupe} onClick={() => { const s = stage.current!; s.loupe = !s.loupe; setLoupe(s.loupe); }}>Loupe</button>
              <button type="button" aria-pressed={heard} onClick={() => setHeard(sound.toggle())}>Sound</button>
              <button type="button" aria-expanded={note} onClick={() => setNote(!note)} aria-label="How it works">?</button>
            </div>
          </nav>

          {note && (
            <section className="how" aria-label="How it works">
              <p>A teaching toy with made-up banks, not advice. A bank fails when its capital or cash runs out. Each lender then loses {Math.round((1 - RECOVERY) * 100)}% of its loan, one hop per beat, after Furfine’s sequential default model; an early, orderly closure loses {Math.round((1 - ORDERLY) * 100)}%. Weak banks, and banks patterned like a failed one, draw queues. A guarantee is believed only while your vault covers it. Real resolution is far messier.</p>
              <p>C. H. Furfine, “Interbank exposures: quantifying the risk of contagion”, <i>Journal of Money, Credit and Banking</i> 35 (2003), 111–128.</p>
              <button type="button" onClick={() => setNote(false)}>Close</button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
