'use client';

import { Bricolage_Grotesque, DM_Mono } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { BANDS, bandOf } from './bands';
import { ROLES, type Role, type Slot } from './compose';
import { decode, encode, READY, type Line, type Pt } from './gesture';
import { bounce, Player, score, spbOf, wav } from './player';
import { poster } from './poster';
import { MODE_NAME, pcName } from './theory';
import { World } from './world';
import './room.css';

const face = Bricolage_Grotesque({ subsets: ['latin'], axes: ['wdth', 'opsz'] });
const mono = DM_Mono({ subsets: ['latin'], weight: '400' });
interface Now { head: string; tail: string; facts: string; band: string }

function fromHash() {
  const q = new URLSearchParams(window.location.hash.slice(1));
  return { line: decode(q.get('l')), reply: decode(q.get('r')), band: bandOf(q.get('b')).id };
}
const does = (s: Slot, tonic: number, mode: Parameters<typeof pcName>[2]) => s.c.why === 'borrowed' ? 'borrowed from outside the key' : s.c.why === 'leading' ? `pulling towards ${pcName(s.c.to!, tonic, mode)}` : { T: s.c.root === tonic % 12 ? 'at rest' : 'close to home', S: 'moving away', D: 'wanting to go home' }[s.c.fn];
const keep = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };

/** The address always holds what is playing, so any copy of it is the same piece. */
const address = (p: Player) => window.history.replaceState(window.history.state, '', `#l=${encode(p.line)}&b=${p.band.id}${p.reply ? `&r=${encode(p.reply)}` : ''}`);

export default function Room() {
  const sky = useRef<HTMLCanvasElement>(null), ink = useRef<HTMLCanvasElement>(null), world = useRef<World | null>(null), player = useRef<Player | null>(null);
  const [first] = useState(fromHash);
  const [phase, setPhase] = useState<'draw' | 'play'>('draw');
  const [band, setBand] = useState(first.band);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState<readonly Role[]>([]);
  const [solo, setSolo] = useState<Role | null>(null);
  const [shared, setShared] = useState(!!first.line);
  const [reply, setReply] = useState(!!first.reply);
  const [now, setNow] = useState<Now | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const held = useRef(0);
  const it = bandOf(band);

  useEffect(() => {
    const root = document.documentElement.style; root.setProperty('--room-font', face.style.fontFamily);
    let last = '';
    const w = new World(sky.current!, ink.current!, () => player.current, bandOf(first.band), reducedMotion, face.style.fontFamily, {
      drawn: (l, pts) => play(l, pts),
      reply: (l) => { player.current?.answer(l); setReply(true); save(); },
      bend: (l) => { player.current?.bend(l); save(); },
      hold: (on) => { const p = player.current; if (p) { p.thin = on; p.listen(on ? 0.12 : 0.05); } },
      frame: (beat) => {
        const p = player.current; if (!p?.pieces.length || beat < -8) return;
        const b = Math.max(0, beat), s = p.pieceAt(b), say = p.sayAt(b), slot = p.slotAt(b); if (!say || !slot) return;
        const dawn = b > 330 && s.kind === 'intro', name = `${pcName(s.tonic, s.tonic, s.mode)} ${MODE_NAME[s.mode]}`, next: Now = { head: dawn ? 'It is getting light' : say.head, tail: dawn ? `Now in ${name}. It will go on until you stop it.` : say.tail, facts: `${name}, bar ${Math.floor(b / 4) + 1}. ${slot.c.name}, ${does(slot, s.tonic, s.mode)}.`, band: p.bandAt(b).id };
        const key = next.head + next.facts + next.band; if (key !== last) { last = key; setNow(next); }
      },
    });
    if (first.line) w.examples = [first.line];
    world.current = w;
    const save = () => { if (player.current) address(player.current); setNote(''); };
    const play = (l: Line, pts: Pt[] | null) => {
      player.current?.dispose();
      const p = (player.current = new Player(l, w.band, first.line === l ? first.reply : null, () => setPlaying(player.current?.playing ?? false)));
      w.go(pts); setPhase('play'); setNow(null); setReply(!!p.reply); setMuted([]); setSolo(null); setNote(''); save(); void p.start(reducedMotion() ? 0.3 : 1.55);
    };
    start.current = () => play(w.examples[w.ghost], null);
    return () => { w.dispose(); player.current?.dispose(); player.current = null; world.current = null; root.removeProperty('--room-font'); };
  }, [first]);
  const start = useRef<() => void>(() => {});

  const toggle = () => { const p = player.current; if (p?.playing) p.pause(); else p?.resume(); };
  const again = () => { player.current?.dispose(); player.current = null; if (world.current) { world.current.examples = READY; world.current.ghost = 0; world.current.back(); } window.history.replaceState(window.history.state, '', window.location.pathname); setPhase('draw'); setShared(false); setNow(null); setPlaying(false); setNote(''); };
  const choose = (id: string) => { setBand(id); const b = bandOf(id), p = player.current; if (p) { p.swap(b); window.history.replaceState(window.history.state, '', window.location.hash.replace(/b=\w+/, `b=${id}`)); } else world.current?.paint(b); setNote(''); };
  const hush = (m: readonly Role[], s: Role | null) => { setMuted(m); setSolo(s); const p = player.current; if (p) { p.muted = new Set(m); p.solo = s; p.listen(); } };
  const tap = (r: Role) => {
    if (r === 'answer' && !reply) { player.current?.answer(READY[(READY.indexOf(player.current.line) + 2) % READY.length]); setReply(true); return; }
    if (solo) hush(muted, solo === r ? null : r); else hush(muted.includes(r) ? muted.filter((x) => x !== r) : [...muted, r], null);
  };
  const alone = (r: Role) => hush(muted.filter((x) => x !== r), solo === r ? null : r);
  const press = (r: Role) => { held.current = window.setTimeout(() => { held.current = -1; alone(r); }, 420); };
  const copy = async () => { try { await navigator.clipboard.writeText(window.location.href); setNote('Link copied'); } catch { setNote('Copy it from the address bar'); } };
  const sound = async () => {
    const p = player.current; if (!p || busy) return; setBusy(true); setNote('Rendering two minutes of sound');
    try { keep(wav(await bounce(p.line, p.reply, p.band, (r) => (p.solo ? r === p.solo : !p.muted.has(r)), p.bank)), `one-line-${p.band.id}.wav`); setNote('Sound saved'); } catch { setNote('That did not work. Try again'); } setBusy(false);
  };
  const sheet = async () => { const p = player.current; if (!p) return; const b = await poster(p.line, score(p.line, p.reply, p.band), p.band, 60 / spbOf(p.band, p.line, { kind: 'theme', bars: 8 }, 1), face.style.fontFamily, mono.style.fontFamily); if (b) { keep(b, `one-line-${p.band.id}.png`); setNote('Score saved'); } };
  const keys = (e: React.KeyboardEvent) => {
    const p = player.current; if (phase === 'draw' && e.key === 'Enter') { start.current(); return; } if (!p) return;
    if (e.key === ' ') { e.preventDefault(); toggle(); }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && p.playing && world.current) { e.preventDefault(); p.bend(world.current.bent(p, Math.max(0, p.beat()) + 2, e.key === 'ArrowUp' ? 3 : -3)); address(p); }
  };

  return (
    <div className={`ol ${face.className}`} data-phase={phase} style={{ '--sky': it.look.sky, '--line': it.look.ribbon, '--two': it.look.second, '--mono': mono.style.fontFamily } as React.CSSProperties}>
      <canvas ref={sky} aria-hidden="true" />
      <canvas ref={ink} tabIndex={0} role="application" onKeyDown={keys} aria-label={phase === 'draw' ? 'A night sky to draw one line across. Press Enter to use the line that is drawing itself.' : 'The score, unrolling as a landscape. Space pauses, the up and down arrows bend the line that is coming.'} />

      {phase === 'draw' ? (
        <div className="ol-ask">
          <p className="ol-big">{shared ? 'Somebody drew this' : 'Draw one line'}</p>
          <p>{shared ? 'Play it, or draw your own over it.' : 'Any shape, left to right, in one go. A band will play it and keep going.'}</p>
          <button type="button" className="ol-go" onClick={() => start.current()}>Play this one</button>
          <p className="ol-credit">Composed, arranged and synthesised by code Claude Opus 5.6 wrote. No recordings, no samples, no network.</p>
        </div>
      ) : (
        <div className="ol-say" aria-live="polite">
          <p className="ol-big" key={now?.head}>{now?.head ?? 'Listening to your line'}</p>
          <p>{now?.tail ?? ' '}</p>
          <p className="ol-facts" aria-live="off">{now?.facts ?? ' '}</p>
        </div>
      )}

      <div className="ol-foot">
        {phase === 'play' && (
          <div className="ol-players" role="group" aria-label={`Players in ${it.name}. Press to silence, hold or Shift and press to hear one alone.`}>
            {ROLES.map((r) => {
              const waiting = r === 'answer' && !reply, off = !waiting && (solo ? solo !== r : muted.includes(r));
              return <button key={r} type="button" aria-pressed={!off && !waiting} data-off={off || undefined} data-waiting={waiting || undefined} data-solo={solo === r || undefined} onPointerDown={() => !waiting && press(r)} onPointerUp={() => { if (held.current > 0) clearTimeout(held.current); }} onPointerLeave={() => { if (held.current > 0) clearTimeout(held.current); }} onClick={(e) => { if (held.current === -1) { held.current = 0; return; } if (e.shiftKey && !waiting) alone(r); else tap(r); }}>{waiting ? `Add ${it.players[r].toLowerCase()}` : it.players[r]}</button>;
            })}
          </div>
        )}
        <div className="ol-bands" role="group" aria-label="Band">
          {BANDS.map((b) => <button key={b.id} type="button" title={b.about} aria-pressed={band === b.id} data-soon={(phase === 'play' && band === b.id && now && now.band !== b.id) || undefined} onClick={() => choose(b.id)}>{b.name}</button>)}
        </div>
        <div className="ol-tools">
          {phase === 'play' && <>
            <button type="button" onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
            <button type="button" onClick={again}>New line</button>
            <button type="button" onClick={copy}>Copy link</button>
            <button type="button" onClick={sound} disabled={busy}>Save sound</button>
            <button type="button" onClick={sheet}>Save score</button>
          </>}
          <button type="button" aria-expanded={help} onClick={() => setHelp(!help)}>How it works</button>
          <span role="status">{note}</span>
        </div>
        {phase === 'play' && <p className="ol-hint">Pull the line to bend it. Draw another for an answer. Hold the night to hear one player.</p>}
      </div>

      {help && (
        <div className="ol-help" role="note">
          <p>Height becomes pitch, the speed of your hand becomes rhythm, and a pause becomes a rest. The start and end choose the key. A search over the whole phrase picks the chords, then a bass line and a second melody are written to fit, without parallel fifths or octaves. The first bar is turned upside down, stretched and cut up later on. Strings are delay loops or a bow&rsquo;s sawtooth in a wooden body; drums and piano are fading modes. These are simplified models of instruments. The moon is full when everyone plays.</p>
          <p>Composed, arranged and synthesised by code Claude Opus 5.6 wrote. No recordings, no samples, no network.</p>
          <button type="button" onClick={() => setHelp(false)}>Close</button>
        </div>
      )}
    </div>
  );
}
