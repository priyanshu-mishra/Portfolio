'use client';

import { Barlow_Semi_Condensed } from 'next/font/google';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { Knob } from './Knob';
import { GROOVES, RANGE, VOICES, decode, encode, has, lockKey, offsetMs, paramsAt, type Param, type State } from './logic';
import { DRAWN, drawPocket } from './pocket';
import { Transport, bounce, type Feed } from './transport';
import './room.css';

const face = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], preload: false });
const KEYS = 'qwertyuiasdfghjk';
const ABCD = ['A', 'B', 'C', 'D'];
const HOLD = 380;

const signed = (n: number, unit: string) => `${n > 0 ? '+' : ''}${n}${unit}`;
const fromHash = (): { state: State; groove: number | null } => {
  const s = decode(window.location.hash.slice(1));
  return s ? { state: s, groove: null } : { state: GROOVES[0].state(), groove: 0 };
};

export default function Room() {
  const [first] = useState(fromHash);
  const [st, setSt] = useState<State>(first.state);
  const [groove, setGroove] = useState<number | null>(first.groove);
  const [pattern, setPattern] = useState(0);
  const [voice, setVoice] = useState(1);
  const [felt, setFelt] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState<{ step: number; pattern: number } | null>(null);
  const [lock, setLock] = useState<number | null>(null);
  const [chaining, setChaining] = useState(false);
  const [note, setNote] = useState('');
  const [help, setHelp] = useState(false);
  const screen = useRef<HTMLCanvasElement>(null);
  const feed = useRef<Feed>({ state: st, pattern, felt });
  const engine = useRef<Transport | null>(null);
  const press = useRef<{ step: number; timer: number; held: boolean } | null>(null);

  const shown = playing && now ? now.pattern : pattern;

  useEffect(() => { feed.current = { state: st, pattern, felt }; }, [st, pattern, felt]);
  useEffect(() => {
    const t = new Transport(() => feed.current);
    engine.current = t;
    const main = screen.current!.closest('main')!;
    main.style.setProperty('--room-font', face.style.fontFamily);
    const hidden = () => { if (document.hidden) { t.stop(); setPlaying(false); } };
    document.addEventListener('visibilitychange', hidden);
    return () => { document.removeEventListener('visibilitychange', hidden); t.dispose(); engine.current = null; main.style.removeProperty('--room-font'); };
  }, []);

  // The screen: redrawn on change, and every frame only while playing.
  useEffect(() => {
    const c = screen.current!;
    let raf = 0, last = -1;
    const draw = () => {
      const pos = playing ? engine.current!.position() : null;
      const head = pos ? pos.step + (reducedMotion() ? 0 : pos.frac) + 0.32 : null;
      drawPocket(c, st, pos?.pattern ?? pattern, voice, felt, head, face.style.fontFamily);
      if (pos && pos.step + pos.pattern * 16 !== last) { last = pos.step + pos.pattern * 16; setNow({ step: pos.step, pattern: pos.pattern }); }
      if (playing) raf = requestAnimationFrame(draw);
    };
    draw();
    const ro = new ResizeObserver(() => { if (!playing) draw(); });
    ro.observe(c);
    void document.fonts.ready.then(() => { if (!playing && c.isConnected) draw(); });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [st, pattern, voice, felt, playing]);

  const change = (next: State) => { setSt(next); feed.current = { ...feed.current, state: next }; setNote(''); if (window.location.hash) window.history.replaceState(window.history.state, '', `#${encode(next)}`); };
  const play = () => {
    const t = engine.current!;
    if (playing) { t.stop(); setPlaying(false); setNow(null); } else { t.start(); setPlaying(true); }
  };
  const toggle = (s: number) => {
    const pats = st.patterns.map((p, i) => (i === shown ? { ...p, steps: p.steps.map((m, v) => (v === voice ? m ^ (1 << s) : m)) } : p));
    change({ ...st, patterns: pats });
    setGroove(null);
    if (!playing && !has(st.patterns[shown], voice, s)) engine.current!.audition(voice, s);
  };
  /** Turn a voice knob: the whole voice, or only the held step. */
  const setParam = (k: Param, v: number) => {
    setGroove(null);
    if (lock === null) { change({ ...st, voices: st.voices.map((p, i) => (i === voice ? { ...p, [k]: v } : p)) }); return; }
    const key = lockKey(voice, lock);
    change({ ...st, patterns: st.patterns.map((p, i) => (i === shown ? { steps: p.steps.map((m, j) => (j === voice ? m | (1 << lock) : m)), locks: { ...p.locks, [key]: { ...p.locks[key], [k]: v } } } : p)) });
  };
  const unlock = (k: Param) => {
    if (lock === null) return;
    const key = lockKey(voice, lock);
    change({ ...st, patterns: st.patterns.map((p, i) => { if (i !== shown) return p; const l = { ...p.locks[key] }; delete l[k]; return { ...p, locks: { ...p.locks, [key]: l } }; }) });
  };
  const load = (i: number) => { setGroove(i); setLock(null); setPattern(0); setChaining(false); change(GROOVES[i].state()); };
  const pick = (i: number) => {
    setLock(null); setPattern(i);
    if (chaining) change({ ...st, chain: st.chain.length < 8 ? [...st.chain, i] : st.chain });
  };
  const chain = () => {
    if (chaining) { setChaining(false); return; }
    setChaining(true); change({ ...st, chain: [] });
  };
  const choose = (v: number) => { setVoice(v); if (!playing) engine.current!.audition(v, lock ?? 0); };

  const copy = async () => {
    window.history.replaceState(window.history.state, '', `#${encode(st)}`);
    try { await navigator.clipboard.writeText(window.location.href); setNote('Link copied.'); } catch { setNote('Copy it from the address bar.'); }
  };
  const save = async () => {
    setNote('Rendering four bars.');
    try {
      const url = URL.createObjectURL(await bounce({ state: st, pattern, felt }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `offbeat-${st.tempo}bpm-${felt ? 'felt' : 'straight'}.wav` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNote('WAV saved.');
    } catch { setNote('This browser could not render the file.'); }
  };

  // Keys. A held step key latches that step for editing.
  const keys = useRef({ play, choose, toggle });
  useEffect(() => { keys.current = { play, choose, toggle }; });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase(), s = KEYS.indexOf(k), v = '12345'.indexOf(k);
      if (e.code === 'Space') { if (!(e.target instanceof HTMLAnchorElement)) { e.preventDefault(); if (!e.repeat) keys.current.play(); } return; }
      if (e.key === 'Escape') { setLock(null); setHelp(false); return; }
      if (e.repeat) return;
      if (v >= 0) keys.current.choose(v);
      if (s >= 0) {
        if (e.shiftKey) { setLock(s); return; }
        press.current = { step: s, held: false, timer: window.setTimeout(() => { if (press.current) press.current.held = true; setLock(s); }, HOLD) };
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); return; }
      const p = press.current;
      if (!p || KEYS.indexOf(e.key.toLowerCase()) !== p.step) return;
      clearTimeout(p.timer); press.current = null;
      if (!p.held) keys.current.toggle(p.step);
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); clearTimeout(press.current?.timer); };
  }, []);

  const padDown = (s: number) => {
    press.current = { step: s, held: false, timer: window.setTimeout(() => { if (press.current) press.current.held = true; setLock(s); }, HOLD) };
  };
  const padUp = () => { clearTimeout(press.current?.timer); };
  const padClick = (s: number) => {
    const p = press.current; press.current = null;
    if (p?.held && p.step === s) return; // the long press already did its job
    if (lock === s) setLock(null); else if (lock !== null) setLock(s); else toggle(s);
  };

  const params = lock === null ? st.voices[voice] : paramsAt(st, shown, voice, lock);
  const locked = (k: Param) => lock !== null && st.patterns[shown].locks[lockKey(voice, lock)]?.[k] !== undefined;
  const knob = (k: Param, label: string, text: string) => (
    <Knob label={label} value={params[k]} min={RANGE[k][0]} max={RANGE[k][1]} text={text} locked={locked(k)} onChange={(v) => setParam(k, v)} onReset={() => unlock(k)} />
  );
  const hits = Array.from({ length: 16 }, (_, s) => s).filter((s) => has(st.patterns[shown], voice, s));
  const summary = `${VOICES[voice]}, pattern ${ABCD[shown]}: ${hits.length ? hits.map((s) => { const ms = Math.round(offsetMs(st, shown, voice, s, felt)); return `step ${s + 1} ${ms === 0 ? 'on the grid' : `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`}`; }).join(', ') : 'no hits'}.`;

  return (
    <div className="ob">
      <div className="ob-case">
        <header className="ob-head">
          <p className="ob-brand" aria-hidden="true">Offbeat</p>
          <p className="ob-hint">Press play, then flip between straight and felt.</p>
          <fieldset className="ob-grooves">
            <legend>Groove</legend>
            {GROOVES.map((g, i) => <button key={g.name} type="button" aria-pressed={groove === i} onClick={() => load(i)}>{g.name}</button>)}
          </fieldset>
        </header>

        <div className="ob-lcd">
          <canvas ref={screen} role="img" aria-label={summary} />
          <p>
            <span>{lock === null ? `${VOICES[voice]}, pattern ${ABCD[shown]}${st.chain.length ? `, chain ${st.chain.map((c) => ABCD[c]).join(' ')}` : ''}` : `Editing ${VOICES[voice].toLowerCase()} step ${lock + 1} only`}</span>
            <span>{felt ? `Early and late drawn at ${DRAWN}× scale` : 'Straight: every hit on the grid'}</span>
          </p>
        </div>

        <div className="ob-knobs">
          <div role="group" aria-labelledby="ob-voice-knobs" data-locked={lock !== null || undefined}>
            <p id="ob-voice-knobs">{lock === null ? `${VOICES[voice]} sound` : `${VOICES[voice]}, step ${lock + 1} only`}</p>
            {knob('tune', 'Tune', signed(params.tune, ' st'))}
            {knob('decay', 'Decay', String(params.decay))}
            {knob('tone', 'Tone', String(params.tone))}
            {knob('push', 'Push or pull', signed(params.push, ' ms'))}
          </div>
          <div role="group" aria-labelledby="ob-time-knobs">
            <p id="ob-time-knobs">The whole groove’s time</p>
            <Knob label="Tempo" value={st.tempo} min={60} max={180} text={`${st.tempo} bpm`} onChange={(v) => change({ ...st, tempo: v })} />
            <Knob label="Swing" value={st.swing} min={50} max={75} step={0.1} text={`${st.swing.toFixed(1)}%`} onChange={(v) => change({ ...st, swing: v })} />
            <Knob label="Human" value={st.human} min={0} max={20} text={`±${st.human} ms`} onChange={(v) => change({ ...st, human: v })} />
          </div>
        </div>

        <div className="ob-row">
          <button type="button" className="ob-play" aria-pressed={playing} onClick={play}>{playing ? 'Stop' : 'Play'}</button>
          <button type="button" className="ob-feel" role="switch" aria-checked={felt} aria-label="Felt timing" onClick={() => setFelt(!felt)}>
            <span data-on={!felt || undefined}>Straight</span><i aria-hidden="true" /><span data-on={felt || undefined}>Felt</span>
          </button>
          <div className="ob-voices" role="group" aria-label="Voice">
            {VOICES.map((n, i) => <button key={n} type="button" aria-pressed={voice === i} onClick={() => choose(i)}>{n}</button>)}
          </div>
          <div className="ob-patterns" role="group" aria-label="Pattern">
            {ABCD.map((n, i) => <button key={n} type="button" aria-label={`Pattern ${n}`} aria-pressed={shown === i} onClick={() => pick(i)}>{n}</button>)}
            <button type="button" className="ob-chain" aria-pressed={chaining} onClick={chain}>{chaining ? 'Done' : 'Chain'}</button>
          </div>
        </div>

        <div className="ob-pads" role="group" aria-label={`${VOICES[voice]} steps`}>
          {Array.from({ length: 16 }, (_, s) => (
            <button
              key={s} type="button" className="ob-pad" style={{ '--i': s } as CSSProperties}
              aria-pressed={has(st.patterns[shown], voice, s)} aria-label={`Step ${s + 1}, key ${KEYS[s].toUpperCase()}`}
              data-now={(playing && now?.step === s) || undefined} data-editing={lock === s || undefined}
              data-locked={Object.keys(st.patterns[shown].locks[lockKey(voice, s)] ?? {}).length > 0 || undefined}
              onPointerDown={() => padDown(s)} onPointerUp={padUp} onPointerLeave={padUp} onClick={() => padClick(s)}
              onContextMenu={(e) => { e.preventDefault(); setLock(s); }}
            >
              <i aria-hidden="true" /><span aria-hidden="true">{s + 1}</span>
            </button>
          ))}
        </div>

        <footer className="ob-foot">
          <p aria-live="polite">
            {note || (chaining ? 'Press A to D in the order you want them.' : lock === null ? 'Hold a step to change the sound of that step alone.' : 'Turn any of the first four knobs. Double-click one to clear it.')}
          </p>
          <div>
            {lock !== null && <button type="button" onClick={() => setLock(null)}>Finish step {lock + 1}</button>}
            <button type="button" onClick={copy}>Copy link</button>
            <button type="button" onClick={save}>Save 4 bars as WAV</button>
            <button type="button" aria-expanded={help} onClick={() => setHelp(!help)}>How it works</button>
          </div>
        </footer>
        {help && (
          <p className="ob-help" role="note">
            A drum machine usually puts every hit exactly on a grid. Here the notes stay where they are and only their timing moves. Swing delays every second step: 50% is straight, 66.7% lands it on the third of a triplet. Push or pull drags one voice behind the beat or rushes it ahead. Human adds small offsets that repeat each bar. Keys: space plays, 1 to 5 pick a voice, Q to I and A to K are the steps, Shift and a step key edits it.
          </p>
        )}
      </div>
    </div>
  );
}
