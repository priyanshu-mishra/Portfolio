'use client';

import { Bricolage_Grotesque, DM_Mono } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { BANDS, bandOf } from './bands';
import { type Role, type Slot } from './compose';
import { decode, encode, READY, type Line, type Pt } from './gesture';
import { CHOOSABLE, fits, INSTRUMENTS, KITS, PART, type Picks } from './instruments';
import { bounce, Player, score, spbOf, wav } from './player';
import { poster } from './poster';
import { MODE_NAME, pcName } from './theory';
import { World } from './world';
import './room.css';

const face = Bricolage_Grotesque({ subsets: ['latin'], axes: ['wdth', 'opsz'], preload: false });
const mono = DM_Mono({ subsets: ['latin'], weight: '400', preload: false });
interface Now { head: string; tail: string; facts: string; band: string }

function fromHash() {
  const q = new URLSearchParams(window.location.hash.slice(1));
  const picks: Picks = {};
  for (const pair of q.get('i')?.split(',') ?? []) { const [role, id] = pair.split('.') as [Role, string]; if (CHOOSABLE.includes(role) && fits(role, id)) picks[role] = id; }
  return { line: decode(q.get('l')), reply: decode(q.get('r')), band: bandOf(q.get('b')).id, picks };
}
const does = (s: Slot, tonic: number, mode: Parameters<typeof pcName>[2]) => s.c.why === 'borrowed' ? 'borrowed from outside the key' : s.c.why === 'leading' ? `pulling towards ${pcName(s.c.to!, tonic, mode)}` : { T: s.c.root === tonic % 12 ? 'at rest' : 'close to home', S: 'moving away', D: 'wanting to go home' }[s.c.fn];
const keep = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };

/** The address always holds what is playing, so any copy of it is the same piece. */
const address = (p: Player) => { const i = Object.entries(p.picks).flatMap(([r, id]) => (id ? [`${r}.${id}`] : [])).join(','); window.history.replaceState(window.history.state, '', `#l=${encode(p.line)}&b=${p.band.id}${p.reply ? `&r=${encode(p.reply)}` : ''}${i ? `&i=${i}` : ''}`); };
const families = [...new Set(INSTRUMENTS.map((x) => x.family))];

export default function Room() {
  const ink = useRef<HTMLCanvasElement>(null), world = useRef<World | null>(null), player = useRef<Player | null>(null);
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
  const [picks, setPicks] = useState<Picks>(first.picks);
  const [open, setOpen] = useState<Role | null>(null);
  const chosen = useRef<Picks>(first.picks), sheetRef = useRef<HTMLDivElement>(null), back = useRef<Element | null>(null);
  const it = bandOf(band);
  useEffect(() => { if (!open) return; back.current = document.activeElement; (sheetRef.current?.querySelector<HTMLElement>('[aria-current]') ?? sheetRef.current?.querySelector('button'))?.focus(); return () => (back.current as HTMLElement | null)?.focus?.(); }, [open]);

  useEffect(() => {
    const root = document.documentElement.style; root.setProperty('--room-font', face.style.fontFamily);
    let last = '';
    const w = new World(ink.current!, () => player.current, bandOf(first.band), reducedMotion, face.style.fontFamily, {
      drawn: (l, pts) => play(l, pts),
      reply: (l) => { player.current?.answer(l); setReply(true); save(); },
      bend: (l) => { player.current?.bend(l); save(); },
      tap: (r) => setOpen(r),
      hold: (on) => { const p = player.current; if (p) { p.thin = on; p.listen(on ? 0.12 : 0.05); } },
      frame: (beat) => {
        const p = player.current; if (!p?.pieces.length || beat < -8) return;
        const b = Math.max(0, beat), s = p.pieceAt(b), say = p.sayAt(b), slot = p.slotAt(b); if (!say || !slot) return;
        const dawn = b > 330 && s.kind === 'intro', name = `${pcName(s.tonic, s.tonic, s.mode)} ${MODE_NAME[s.mode]}`, next: Now = { head: dawn ? 'It is getting light' : say.head, tail: dawn ? `Now in ${name}. It will go on until you stop it.` : say.tail, facts: `${name}, bar ${Math.floor(b / 4) + 1}. ${slot.c.name}, ${does(slot, s.tonic, s.mode)}.`, band: p.bandAt(b).id };
        const key = next.head + next.facts + next.band; if (key !== last) { last = key; setNow(next); }
      },
    });
    if (first.line) w.examples = [first.line];
    w.picks = chosen.current;
    world.current = w;
    const save = () => { if (player.current) address(player.current); setNote(''); };
    const play = (l: Line, pts: Pt[] | null) => {
      player.current?.dispose();
      const p = (player.current = new Player(l, w.band, first.line === l ? first.reply : null, () => setPlaying(player.current?.playing ?? false)));
      p.picks = chosen.current; w.go(pts); setPhase('play'); setNow(null); setReply(!!p.reply); setMuted([]); setSolo(null); setNote(''); save(); void p.start(reducedMotion() ? 0.3 : 1.55);
    };
    start.current = () => play(w.examples[w.ghost], null);
    return () => { w.dispose(); player.current?.dispose(); player.current = null; world.current = null; root.removeProperty('--room-font'); };
  }, [first]);
  const start = useRef<() => void>(() => {});

  const toggle = () => { const p = player.current; if (p?.playing) p.pause(); else p?.resume(); };
  const again = () => { player.current?.dispose(); player.current = null; if (world.current) { world.current.examples = READY; world.current.ghost = 0; world.current.back(); } window.history.replaceState(window.history.state, '', window.location.pathname); setPhase('draw'); setShared(false); setNow(null); setPlaying(false); setNote(''); };
  // A band is a whole line-up, so choosing one sends every guest home.
  const choose = (id: string) => { setBand(id); setPicks({}); chosen.current = {}; setOpen(null); const b = bandOf(id), p = player.current; if (world.current) world.current.picks = {}; if (p) { for (const r of CHOOSABLE) if (p.picks[r]) p.pick(r, undefined); p.swap(b); address(p); } else world.current?.paint(b); setNote(''); };
  const hush = (m: readonly Role[], s: Role | null) => { setMuted(m); setSolo(s); const p = player.current; if (p) { p.muted = new Set(m); p.solo = s; p.listen(); } };
  const choosePart = (r: Role, id: string | undefined) => {
    const next = { ...chosen.current, [r]: id }, p = player.current; chosen.current = next; setPicks(next);
    if (world.current) world.current.picks = next;
    if (p) { p.pick(r, id); address(p); if (r === 'answer' && !p.reply) { p.answer(READY[(READY.indexOf(p.line) + 2) % READY.length]); setReply(true); address(p); } if (muted.includes(r) || (solo && solo !== r)) hush(muted.filter((x) => x !== r), null); }
    setOpen(null); setNote('');
  };
  const silence = (r: Role) => { hush(muted.includes(r) ? muted.filter((x) => x !== r) : [...muted, r], null); setOpen(null); };
  const alone = (r: Role) => { hush(muted.filter((x) => x !== r), solo === r ? null : r); setOpen(null); };
  const nameOf = (r: Role) => { const id = picks[r]; if (!id) return it.players[r]; return r === 'pulse' ? KITS[id as keyof typeof KITS].name : INSTRUMENTS.find((x) => x.id === id)!.name; };
  const copy = async () => { try { await navigator.clipboard.writeText(window.location.href); setNote('Link copied'); } catch { setNote('Copy it from the address bar'); } };
  const sound = async () => {
    const p = player.current; if (!p || busy) return; setBusy(true); setNote('Saving sound, 0%');
    let shown = 0;
    try { const audio = await bounce(p.line, p.reply, p.band, (r) => (p.solo ? r === p.solo : !p.muted.has(r)), p.picks, p.bank, (x) => { const n = Math.floor(x * 100); if (n > shown) setNote(`Saving sound, ${(shown = n)}%`); }); keep(wav(audio), `one-line-${p.band.id}.wav`); setNote('Sound saved'); } catch { setNote('That did not work. Try again'); } setBusy(false);
  };
  const sheet = async () => { const p = player.current; if (!p) return; const b = await poster(p.line, score(p.line, p.reply, p.band), p.band, 60 / spbOf(p.band, p.line, { kind: 'theme', bars: 8 }, 1), face.style.fontFamily, mono.style.fontFamily); if (b) { keep(b, `one-line-${p.band.id}.png`); setNote('Score saved'); } };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(null); setHelp(false); return; }
    const p = player.current; if (phase === 'draw' && e.key === 'Enter') { start.current(); return; } if (!p) return;
    if (e.key === ' ') { e.preventDefault(); toggle(); }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && p.playing && world.current) { e.preventDefault(); p.bend(world.current.bent(p, Math.max(0, p.beat()) + 2, e.key === 'ArrowUp' ? 0.14 : -0.14)); address(p); }
  };

  return (
    <div className={`ol ${face.className}`} data-phase={phase} style={{ '--sky': it.look.sky, '--line': it.look.ribbon, '--two': it.look.second, '--mono': mono.style.fontFamily } as React.CSSProperties}>
      <canvas ref={ink} tabIndex={0} role="application" onKeyDown={keys} aria-label={phase === 'draw' ? 'A night sky to draw one line across, with the players asleep below. Press Enter to use the line that is drawing itself.' : 'The players standing on your line as it scrolls past, each moving when its note sounds. Space pauses, the up and down arrows bend the line that is coming.'} />

      {phase === 'draw' ? (
        <div className="ol-ask">
          <p className="ol-big">{shared ? 'Somebody drew this' : 'Draw one line'}</p>
          <p>{shared ? 'Play it, or draw your own over it.' : 'Any shape, left to right, in one go. A band will play it and keep going.'}</p>
          <button type="button" className="ol-go" onClick={() => start.current()}>Play this one</button>
        </div>
      ) : (
        <div className="ol-say" aria-live="polite">
          <p className="ol-big" key={now?.head}>{now?.head ?? 'Listening to your line'}</p>
          <p>{now?.tail ?? ' '}</p>
          <p className="ol-facts" aria-live="off">{now?.facts ?? ' '}</p>
        </div>
      )}

      <div className="ol-foot" onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(null); setHelp(false); } }}>
        {phase === 'play' && (
          <div className="ol-players" role="group" aria-label={`Players in ${it.name}. Press one to change its instrument.`}>
            {CHOOSABLE.map((r) => {
              const waiting = r === 'answer' && !reply, off = !waiting && (solo ? solo !== r : muted.includes(r));
              return <button key={r} type="button" aria-haspopup="dialog" aria-expanded={open === r} data-off={off || undefined} data-solo={solo === r || undefined} onClick={() => { setOpen(open === r ? null : r); setHelp(false); }}><small>{PART[r]}</small> <span>{waiting ? 'add one' : nameOf(r)}</span></button>;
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
          <button type="button" aria-expanded={help} onClick={() => { setHelp(!help); setOpen(null); }}>How it works</button>
          <span role="status">{note}</span>
        </div>
        <p className="ol-hint">{phase === 'play' ? 'Press a player to swap its instrument. Pull the line to bend it. Draw another for an answer.' : 'Claude Opus 5.6 wrote the code that composes. No model runs while you listen. Instruments are public domain recordings and synth voices.'}</p>
      </div>

      {open && (
        <div className="ol-sheet" ref={sheetRef} role="dialog" aria-label={`Who plays the ${PART[open].toLowerCase()}`} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(null); }}>
          <div className="ol-sheet-head">
            <p>{PART[open]}</p>
            {phase === 'play' && (open !== 'answer' || reply) && <>
              <button type="button" aria-pressed={muted.includes(open)} onClick={() => silence(open)}>{muted.includes(open) ? 'Bring back' : 'Silence'}</button>
              <button type="button" aria-pressed={solo === open} onClick={() => alone(open)}>{solo === open ? 'Hear everyone' : 'Only this one'}</button>
            </>}
            <button type="button" onClick={() => setOpen(null)}>Close</button>
          </div>
          <button type="button" className="ol-own" aria-current={!picks[open] || undefined} onClick={() => choosePart(open, undefined)}>As the band has it: {it.players[open]}</button>
          {open === 'pulse' ? (
            <div className="ol-family"><p>Percussion</p>{Object.entries(KITS).map(([id, k]) => <button key={id} type="button" aria-current={picks.pulse === id || undefined} onClick={() => choosePart('pulse', id)}>{k.name}</button>)}</div>
          ) : (
            families.map((f) => <div key={f} className="ol-family"><p>{f}</p>{INSTRUMENTS.filter((x) => x.family === f).map((x) => <button key={x.id} type="button" aria-current={picks[open] === x.id || undefined} onClick={() => choosePart(open, x.id)}>{x.name}</button>)}</div>)
          )}
        </div>
      )}

      {help && (
        <div className="ol-help" role="note">
          <p>Height becomes pitch, the speed of your hand becomes rhythm, and a pause becomes a rest. Code picks a key and chords, writes a bass line and a second melody to fit, then keeps developing your first bar. Instruments are recordings from VSCO 2 Community Edition and the Versilian Community Sample Library, both public domain (CC0); guitars, electronic voices and the drum machine are synthesised.</p>
          <p>Claude Opus 5.6 wrote the engine. No model runs while you listen.</p>
          <button type="button" onClick={() => setHelp(false)}>Close</button>
        </div>
      )}
    </div>
  );
}
