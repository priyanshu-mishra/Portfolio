'use client';

import { Bodoni_Moda } from 'next/font/google';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { Band, render, type Seats } from './audio';
import { compose, MANNERS, type Manner } from './compose';
import { edit, Editor } from './Editor';
import { decode, encode, midi, scoreSvg, wav } from './files';
import { listen, WHY, type Heard } from './mic';
import { clamp, noteName, ORCH, SECS, type Note, type Sec, type Tune } from './music';
import { transcribe } from './pitch';
import { Stage, type Look } from './stage';
import { OPENINGS } from './tunes';
import './room.css';

const face = Bodoni_Moda({ subsets: ['latin'], style: ['normal', 'italic'], axes: ['opsz'], display: 'swap', preload: false });
/** Computer keys laid out as piano keys, from C. */
const LETTERS = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k'];
const BLACK = [1, 3, 6, 8, 10];

type Phase = 'home' | 'listen' | 'tune' | 'play';

function save(data: BlobPart, type: string, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export default function Room() {
  const [kept] = useState(() => decode(location.hash));
  const [phase, setPhase] = useState<Phase>(kept ? 'play' : 'home');
  const [tune, setTune] = useState<Tune>(kept?.tune ?? { notes: [], bpm: 96 });
  const [manner, setManner] = useState<Manner>(kept?.manner ?? 'romantic');
  const [seed, setSeed] = useState(kept?.seed ?? 1);
  const [seats, setSeats] = useState<Seats>({});
  const [playing, setPlaying] = useState(false);
  const [sel, setSel] = useState(0);
  const [len, setLen] = useState(1);
  const [octave, setOctave] = useState(0);
  const [loud, setLoud] = useState(1);
  const [lean, setLean] = useState(1);
  const [msg, setMsg] = useState('');
  const [title, setTitle] = useState('Your tune');
  const [part, setPart] = useState('');

  const canvas = useRef<HTMLCanvasElement>(null);
  const band = useRef<Band | null>(null);
  const mic = useRef<{ stop(): void; cancel(): void } | null>(null);
  const run = useRef(0);
  const heard = useRef<NonNullable<Look['heard']>>([]);
  const baton = useRef({ x: 0.5, y: 0.5 });
  const down = useRef<{ x: number; y: number } | null>(null);
  const dirty = useRef(true);
  const stageRef = useRef<Stage | null>(null);
  const piece = useMemo(() => (tune.notes.length ? compose(tune, manner, seed) : null), [tune, manner, seed]);
  const now = useRef({ phase, piece, seats });
  useEffect(() => { now.current = { phase, piece, seats }; dirty.current = true; });

  const failed = () => { setPlaying(false); setMsg('The recordings did not load. Check your connection and press play again.'); };

  // The stage: one loop, which only paints when something is moving or has changed.
  useEffect(() => {
    const el = canvas.current!, stage = new Stage(el);
    let frame = 0;
    const runs = run;
    const b = (band.current = new Band(() => setPlaying(false)));
    const ro = new ResizeObserver(() => { stage.size(); dirty.current = true; }); ro.observe(el);
    const repaint = () => { dirty.current = true; };
    window.addEventListener(MOTION_CHANGE, repaint); void document.fonts.ready.then(repaint);
    const loop = (ms: number) => {
      frame = requestAnimationFrame(loop);
      const { phase, piece, seats } = now.current;
      if (!dirty.current && !b.playing && phase !== 'listen') return;
      dirty.current = false;
      const on: Look['on'] = {}, due: Look['due'] = [];
      let name = '';
      if (piece && phase === 'play' && (b.playing || b.beat() > 0)) {
        const beat = b.beat(), spb = 60 / piece.bpm, ahead = 1.8 / spb, taken = new Set<string>();
        for (const n of b.events) {
          if (n.t > beat + ahead) break;
          if (n.t > beat) { const key = `${n.p}${n.t}`; if (b.playing && due.length < 48 && !taken.has(key) && seats[n.p] !== 'rest') { taken.add(key); due.push({ p: n.p, u: 1 - (n.t - beat) / ahead, m: n.m, k: Math.round(n.t * 4) }); } }
          else if (b.playing && beat < n.t + Math.max(n.d, 0.4) && seats[n.p] !== 'rest') on[n.p] = { m: n.m, age: (beat - n.t) * spb, d: n.d * spb };
        }
        name = piece.parts.findLast((s) => s.t <= beat)?.name ?? '';
      }
      setPart(name);
      stage.draw({ time: ms / 1000, calm: reducedMotion(), on, due, seats, heard: phase === 'listen' ? heard.current : null, baton: baton.current, inset: phase === 'home' && innerWidth > 800 && innerHeight > 520 ? Math.min(440, el.clientWidth * 0.32) : 0 });
    };
    frame = requestAnimationFrame(loop);
    stageRef.current = stage;
    return () => { runs.current++; cancelAnimationFrame(frame); ro.disconnect(); window.removeEventListener(MOTION_CHANGE, repaint); b.close(); mic.current?.cancel(); };
  }, []);

  // Each step starts at its top, not wherever the last button was.
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [phase]);

  // The address holds the notes, manner and version, so it can be kept or shared.
  useEffect(() => { if (phase === 'play') history.replaceState(null, '', encode({ tune, manner, seed })); }, [phase, tune, manner, seed]);

  // A new piece (another manner or version) starts playing at once if the old one was.
  useEffect(() => {
    const b = band.current!; if (!piece) return;
    const was = b.playing;
    b.set(piece, now.current.seats);
    if (was) void b.play().catch(failed);
  }, [piece]);
  useEffect(() => { if (piece) band.current!.set(piece, seats); }, [seats]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { band.current!.loudness(loud); }, [loud]);
  useEffect(() => { band.current!.tempo(lean); }, [lean]);

  const hear = (m: number) => { void band.current!.note(m).catch(() => {}); };
  const play = () => { setMsg(''); setPlaying(true); void band.current!.play().catch(failed); };
  const pause = () => { band.current!.pause(); setPlaying(false); dirty.current = true; };
  const restart = () => { band.current!.rewind(); play(); };
  const toPlay = () => { if (!piece) return; setPhase('play'); band.current!.set(piece, seats); play(); };
  const toTune = () => { pause(); setPhase('tune'); };
  const take = (t: Tune, name: string) => { band.current!.rewind(); setPlaying(false); setTune(t); setTitle(name); setSel(0); setSeed(1); setSeats({}); setMsg(''); setPhase('tune'); };

  async function hum() {
    const me = ++run.current;
    band.current!.rewind(); setPlaying(false); setMsg(''); heard.current = [];
    const over = (h: Heard) => {
      setMsg('Working out the notes…');
      setTimeout(() => {
        if (run.current !== me) return;
        const got = transcribe(h.samples, h.sr); mic.current = null;
        if (got.notes.length) take(got, 'Your hummed tune'); else { setPhase('home'); setMsg(WHY.quiet); }
      }, 30);
    };
    try {
      const handle = await listen((m, t) => { heard.current.push({ m, t }); }, over);
      if (run.current !== me) return handle.cancel();
      mic.current = handle; setPhase('listen');
    } catch (e) { setMsg((e as Error).message); }
  }
  const stopListening = () => mic.current?.stop();

  const press = (m: number) => {
    const last = tune.notes.at(-1), t = last ? last.t + last.d : 0;
    hear(m);
    if (tune.notes.length >= 48) return setMsg('That is 48 notes, which is as long as a tune can be here.');
    setTune({ ...tune, notes: [...tune.notes, { m, t, d: len }] }); setSel(tune.notes.length);
  };
  const base = 72 + octave * 12;
  useEffect(() => {
    if (phase !== 'tune') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const i = LETTERS.indexOf(e.key.toLowerCase());
      if (i >= 0) press(base + i);
      else if (e.key === 'z') setOctave((o) => Math.max(-1, o - 1));
      else if (e.key === 'x') setOctave((o) => Math.min(1, o + 1));
      else if (e.key === 'Backspace' && !(e.target as HTMLElement).closest('.hum-note')) setTune((t) => ({ ...t, notes: t.notes.slice(0, -1) }));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const change = (notes: Note[]) => { setTune({ ...tune, notes }); setSel((s) => Math.min(s, Math.max(0, notes.length - 1))); };
  const cycle = (p: Sec) => setSeats((s) => { const next = { ...s }; if (!s[p]) next[p] = 'lead'; else if (s[p] === 'lead') next[p] = 'rest'; else delete next[p]; return next; });
  const at = (e: PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, u: clamp((e.clientX - r.left) / r.width, 0, 1), v: clamp((e.clientY - r.top) / r.height, 0, 1) }; };
  const wave = (e: PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'play' || (e.pointerType !== 'mouse' && !down.current)) return;
    const p = at(e); baton.current = { x: p.u, y: p.v }; dirty.current = true;
    if (playing) { setLean(Math.round((0.88 + 0.24 * p.u) * 100) / 100); setLoud(Math.round((1.35 - 0.85 * p.v) * 100) / 100); }
  };
  const tap = (e: PointerEvent<HTMLCanvasElement>) => {
    const from = down.current; down.current = null;
    if (phase !== 'play' || !from) return;
    const p = at(e); if (Math.hypot(p.x - from.x, p.y - from.y) > 10) return;
    const s = stageRef.current!.hit(p.x, p.y); if (s && piece?.notes.length) cycle(s);
  };

  const keep = { tune, manner, seed };
  const file = `hum-${manner}-${seed}`;
  const saveWav = async () => {
    if (!piece) return; setMsg('Writing the WAV file. This takes a few seconds.');
    try { const r = await render(piece, seats, loud, lean); save(wav(r.ch, r.sr), 'audio/wav', `${file}.wav`); setMsg('WAV saved.'); } catch { failed(); }
  };
  const copy = () => { const url = location.origin + location.pathname + encode(keep); navigator.clipboard?.writeText(url).then(() => setMsg('Link copied. It holds the notes, the manner and the version, never any sound.'), () => setMsg(url)); };
  const sections = SECS.filter((s) => seats[s] || piece?.notes.some((n) => n.p === s));
  const summary = piece && `${MANNERS.find((m) => m.id === piece.manner)!.name}, ${Math.round(piece.secs)} seconds, version ${seed}`;

  return (
    <div className={`hum ${face.className}`} data-phase={phase}>
      <div className="hum-stage" hidden={phase === 'tune'}>
        <canvas ref={canvas} role="img" aria-label={phase === 'listen' ? 'Your humming drawn as a line climbing over a stave.' : 'A stave that bends into the five curved rows of an orchestra, seen from the conductor’s stand. Players turn red as they play.'}
          onPointerDown={(e) => { down.current = at(e); }} onPointerMove={wave} onPointerUp={tap} onPointerCancel={() => { down.current = null; }} />
        {phase === 'play' && <p className="hum-part" aria-live="polite"><i>{part || title}</i></p>}
        {phase === 'home' && (
          <div className="hum-home">
            <h2>Hum it</h2>
            <p className="hum-lead">Hum a few bars. An orchestra works out the rest.</p>
            <button className="hum-main" onClick={hum}>Hum a tune</button>
            <p className="hum-small">Your humming is turned into notes here in your browser. The recording is never saved or sent anywhere.</p>
            <p className="hum-or">Rather not hum? <button onClick={() => { take({ notes: [], bpm: 96 }, 'Your typed tune'); }}>Type it on keys</button>, or borrow an opening:</p>
            <ul className="hum-openings">{OPENINGS.map((o) => <li key={o.id}><button onClick={() => take(o.tune, `${o.name}, after ${o.by}`)}><i>{o.name}</i><span>{o.by}</span></button></li>)}</ul>
            {msg && <p role="status" className="hum-msg">{msg}</p>}
          </div>
        )}
        {phase === 'listen' && (
          <div className="hum-listen">
            <p role="status">{msg || 'I’m listening. Hum on “la”, then stop. I will notice the silence.'}</p>
            <button className="hum-main" onClick={stopListening}>Done</button>
          </div>
        )}
      </div>

      {phase === 'tune' && (
        <div className="hum-sheet" role="region" aria-label="Your tune">
          <h2>{title}</h2>
          <p>{tune.notes.length ? 'Fix anything I misheard: drag a note up or down, or pick one and use the buttons.' : 'Press keys below, or use your computer keyboard from A to K. Z and X move an octave.'}</p>
          <Editor notes={tune.notes} sel={sel} onSel={setSel} onChange={change} onHear={hear} />
          {tune.notes[sel] && (
            <div className="hum-row" role="group" aria-label={`Change note ${sel + 1}`}>
              <b>{noteName(tune.notes[sel].m)}</b>
              <button onClick={() => { change(edit(tune.notes, sel, { up: 1 })); hear(tune.notes[sel].m + 1); }}>Higher</button>
              <button onClick={() => { change(edit(tune.notes, sel, { up: -1 })); hear(tune.notes[sel].m - 1); }}>Lower</button>
              <button onClick={() => change(edit(tune.notes, sel, { longer: -1 }))}>Shorter</button>
              <button onClick={() => change(edit(tune.notes, sel, { longer: 1 }))}>Longer</button>
              <button onClick={() => change(edit(tune.notes, sel, { drop: true }))}>Delete</button>
            </div>
          )}
          <div className="hum-row" role="group" aria-label="Length of the next note">
            <span>Next note</span>
            {([['Half beat', 0.5], ['One beat', 1], ['Two beats', 2]] as const).map(([n, d]) => <button key={d} aria-pressed={len === d} onClick={() => setLen(d)}>{n}</button>)}
            <button onClick={() => setOctave(Math.max(-1, octave - 1))} disabled={octave <= -1}>Keys lower</button>
            <button onClick={() => setOctave(Math.min(1, octave + 1))} disabled={octave >= 1}>Keys higher</button>
          </div>
          <div className="hum-keys" role="group" aria-label="Keyboard">
            {LETTERS.map((k, i) => <button key={k} data-black={BLACK.includes(i) || undefined} aria-label={noteName(base + i)} aria-keyshortcuts={k} onClick={() => press(base + i)}><span aria-hidden="true">{k}</span></button>)}
          </div>
          <fieldset className="hum-manners">
            <legend>In which manner?</legend>
            {MANNERS.map((m) => <label key={m.id}><input type="radio" name="manner" checked={manner === m.id} onChange={() => setManner(m.id)} /><i>{m.name}</i><span>{m.about}</span></label>)}
          </fieldset>
          <div className="hum-row">
            <button className="hum-main" onClick={toPlay} disabled={tune.notes.length < 3}>Play it with the orchestra</button>
            <button onClick={hum}>Hum it again</button>
            <button onClick={() => change([])} disabled={!tune.notes.length}>Clear</button>
            <button onClick={() => { setMsg(''); setPhase('home'); }}>Start over</button>
          </div>
          {tune.notes.length < 3 && <p className="hum-small">Three notes or more, and the orchestra can begin.</p>}
          {msg && <p role="status" className="hum-msg">{msg}</p>}
        </div>
      )}

      {phase === 'play' && piece && (
        <div className="hum-desk" role="region" aria-label="The piece">
          <div className="hum-row">
            <button className="hum-main" onClick={playing ? pause : play}>{playing ? 'Pause' : 'Play'}</button>
            <button onClick={restart}>From the start</button>
            <button onClick={() => setSeed(seed + 1)}>Another version</button>
            <button onClick={toTune}>Edit the tune</button>
            <span className="hum-summary">{summary}</span>
          </div>
          <div className="hum-row" role="group" aria-label="Manner">
            {MANNERS.map((m) => <button key={m.id} aria-pressed={manner === m.id} title={m.about} onClick={() => setManner(m.id)}><i>{m.name}</i></button>)}
          </div>
          <div className="hum-row">
            <label>Loudness <input type="range" min="0.5" max="1.35" step="0.01" value={loud} onChange={(e) => { setLoud(+e.target.value); baton.current.y = (1.35 - +e.target.value) / 0.85; dirty.current = true; }} /></label>
            <label>Tempo <input type="range" min="0.88" max="1.12" step="0.01" value={lean} onChange={(e) => { setLean(+e.target.value); baton.current.x = (+e.target.value - 0.88) / 0.24; dirty.current = true; }} /></label>
            <span className="hum-small">Your pointer over the orchestra is the baton: up is louder, right is faster.</span>
          </div>
          <details>
            <summary>Sections</summary>
            <p className="hum-small">Press once to give a section the tune, again to rest it, and once more to let it play as written. You can also tap a player.</p>
            <div className="hum-row">
              {sections.map((s) => <button key={s} data-seat={seats[s]} onClick={() => cycle(s)} aria-label={`${ORCH[s].name}: ${seats[s] === 'lead' ? 'has the tune' : seats[s] === 'rest' ? 'resting' : 'as written'}`}>{ORCH[s].name}{seats[s] && <i>{seats[s] === 'lead' ? ' has the tune' : ' resting'}</i>}</button>)}
              {Object.keys(seats).length > 0 && <button onClick={() => setSeats({})}>All as written</button>}
            </div>
          </details>
          <div className="hum-row">
            <span>Keep it</span>
            <button onClick={saveWav}>WAV</button>
            <button onClick={() => save(midi(piece), 'audio/midi', `${file}.mid`)}>MIDI</button>
            <button onClick={() => save(scoreSvg(piece, title), 'image/svg+xml', `${file}-score.svg`)}>Score (SVG)</button>
            <button onClick={copy}>Copy link</button>
          </div>
          {msg && <p role="status" className="hum-msg">{msg}</p>}
          <details>
            <summary>How it works</summary>
            <p>Ordinary code following rules from harmony textbooks does the composing: find the key, choose chords with real cadences, keep every instrument in its range, then vary and build the tune. Claude Opus 5.6 wrote that code; no AI model runs while you use it. The recordings are CC0, from Versilian Studios; the timpani are synthesised.</p>
          </details>
        </div>
      )}
    </div>
  );
}
