'use client';

import { Anton, Barlow } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { Sound } from './audio';
import { Brain, Model, context, idleInput, newWorld, readout, step, type Input, type Press, type World } from './logic';
import { Scene, type View } from './scene';
import './room.css';

const display = Anton({ subsets: ['latin'], weight: '400' });
const small = Barlow({ subsets: ['latin'], weight: ['500', '600', '700'] });
const STORE = 'tells:model';
const KEYS: Record<string, string> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'hop', ArrowUp: 'hop', KeyS: 'down', ArrowDown: 'down', KeyJ: 'strike', KeyK: 'kick', KeyL: 'throw', KeyI: 'heavy', Space: 'guard' };
const WORD = ['one', 'two', 'three'];

type Mode = 'attract' | 'fight' | 'ko' | 'read';
interface Panel { title: string; lines: string[]; over: boolean }

/** The whole game, outside React: the loop, the match and the hand. */
function createGame(canvas: HTMLCanvasElement, hud: HTMLElement, ui: { mode: (m: Mode) => void; panel: (p: Panel | null) => void; say: (s: string) => void; pause: () => void }) {
  const scene = new Scene(canvas), sound = new Sound(), you = new Model(), ghostA = new Model(), ghostB = new Model();
  const el = (k: string) => hud.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
  const bars = [el('hp0'), el('hp1')], clock = el('time'), pips = [el('pips0'), el('pips1')], banner = el('banner');
  const brains: [Brain, Brain] = [new Brain(ghostA, 5), new Brain(ghostB, 9)];
  let w: World = newWorld(), mode: Mode = 'attract';
  let round = 0, wins = [0, 0], ticks = 0, intro = 0, koAt = 0, paused = false, mirror = false, soundOn = false, seed = 1, fooled = 0;
  let guess = { act: 0, sure: 0 }, expected = { act: -1, sure: 0 }, roundStart = 0, raf = 0, last = 0, acc = 0, shown = '';
  const held = new Set<string>(), used = new Set<string>(), tapped: Record<string, number> = {};
  const queue: Press[] = [];
  const touch = matchMedia('(pointer: coarse)').matches;
  const view: View = { round: 0, fighting: false, title: 1, reduced: reducedMotion(), winner: -1, act: 0, sure: 0, shadowOn: false, eyes: true, keys: null, font: small.style.fontFamily, display: display.style.fontFamily };

  try { if (you.load(JSON.parse(localStorage.getItem(STORE) ?? 'null'))) shown = 'remembered'; } catch { /* nothing kept */ }
  const remember = () => { try { if (localStorage.getItem(STORE) !== null) localStorage.setItem(STORE, JSON.stringify(you.save())); } catch { /* full or private */ } };

  const newRound = () => {
    w = newWorld(); koAt = 0; view.winner = -1; queue.length = 0;
    roundStart = you.log.length;
    if (mode !== 'attract') {
      brains[1] = new Brain(you, ++seed * 31); brains[1].mirror = mirror;
      intro = 70; banner.textContent = `Round ${WORD[round]}`; banner.dataset.on = 'yes'; ui.say(`Round ${WORD[round]}.`);
      sound.play('bell');
    }
  };
  const newMatch = (asMirror: boolean) => { mirror = asMirror; round = 0; wins = [0, 0]; fooled = 0; scene.clearInk(); mode = 'fight'; ui.mode(mode); ui.panel(null); newRound(); };

  const take = () => { if (mode === 'attract') { newMatch(false); return true; } return false; };

  const down = (k: string) => {
    if (paused || mode === 'read') return;
    if (take()) return;
    held.add(k); used.add(k === 'left' || k === 'right' ? 'move' : k);
    if (k === 'strike' || k === 'kick' || k === 'throw' || k === 'heavy' || k === 'hop') queue.push(k);
    if (k === 'left' || k === 'right') {
      if (ticks - (tapped[k] ?? -99) < 15) queue.push((k === 'right') === (w.f[0].face === 1) ? 'dashF' : 'dashB');
      tapped[k] = ticks;
    }
  };
  const up = (k: string) => held.delete(k);

  const inp = idleInput();
  const mine = (): Input => {
    inp.x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    inp.down = held.has('down'); inp.guard = held.has('guard'); inp.heavy = held.has('heavy'); inp.press = queue.shift() ?? null;
    return inp;
  };

  const finish = () => {
    const winner = w.winner;
    if (winner >= 0) wins[winner]++;
    remember();
    const over = wins[0] === 2 || wins[1] === 2 || round === 2;
    const log = you.log.slice(roundStart);
    const title = !over ? (winner === 0 ? 'Your round' : winner === 1 ? 'Its round' : 'Level')
      : wins[0] > wins[1] ? (mirror ? 'You beat your own habits' : 'You took the match') : wins[1] > wins[0] ? (mirror ? 'Your habits took it' : 'It took the match') : 'A drawn match';
    const lines = readout(log);
    if (fooled) lines.push(`You fooled it ${fooled} ${fooled === 1 ? 'time' : 'times'}: it was fairly sure, and you did something else.`);
    mode = 'read'; ui.mode(mode); held.clear();
    ui.panel({ title, lines, over });
  };

  const tick = () => {
    ticks++;
    const slow = mode === 'ko' && !view.reduced && ticks - koAt < 90;
    if (intro > 0) { intro--; if (!intro) { banner.dataset.on = 'no'; } }
    if (mode !== 'read' && !(slow && ticks % 4) && !(view.reduced && mode === 'attract')) {
      const freeze = intro > 25;
      const a = mode === 'attract' ? brains[0].think(w, 0) : freeze || mode === 'ko' ? idleInput() : mine();
      const b = freeze || mode === 'ko' ? idleInput() : brains[1].think(w, 1);
      step(w, a, b);
      scene.events(w, view.reduced);
      for (const e of w.ev) {
        if (e.type === 'act') {
          if (mode === 'attract') (e.who ? ghostB : ghostA).learn(e.ctx!, e.act);
          else if (e.who === 0) {
            if (expected.sure > 0.3 && expected.act !== e.act) fooled++;
            you.learn(e.ctx!, e.act);
          }
          continue;
        }
        if (mode === 'attract') continue;
        if (e.type === 'swing') sound.play('whoosh', e.power);
        else if (e.type === 'grab') sound.play('block', 1);
        else sound.play(e.type, e.power);
        if (e.type === 'parry') ui.say(e.who ? 'It parried you.' : 'Parried. It is open.');
        if (e.type === 'break') ui.say('Guard broken.');
      }
      if (w.over && !koAt) {
        koAt = ticks; view.winner = w.winner;
        if (mode !== 'attract') {
          mode = 'ko'; ui.mode(mode);
          banner.textContent = w.f[0].hp && w.f[1].hp ? 'Time' : 'Down'; banner.dataset.on = 'yes';
          ui.say(w.winner === 0 ? 'You won the round.' : w.winner === 1 ? 'It won the round.' : 'The round is level.');
        }
      }
    }
    if (koAt && ticks - koAt > 170) {
      koAt = 0; banner.dataset.on = 'no';
      if (mode === 'attract') { newRound(); scene.clearInk(); } else finish();
    }
    // what it thinks you are about to do, a few times a second
    if (ticks % 6 === 0) {
      guess = mode === 'attract' ? ghostA.guess(context(w, 0)) : you.guess(context(w, 0));
      expected = guess;
    }
    view.act = guess.act; view.sure += (guess.sure - view.sure) * 0.1;
    view.fighting = mode !== 'attract';
    view.round = mode === 'attract' ? 0 : 2; //NIGHT
    view.title += ((mode === 'attract' ? 1 : 0) - view.title) * (view.reduced ? 1 : 0.07);
    view.shadowOn = mode === 'fight' && !mirror;
    view.keys = !touch && mode === 'fight' ? used : null;
    if (mode !== 'read') scene.update(w, view);
    if (soundOn && mode === 'fight') sound.bed(1 - Math.min(w.f[0].hp, w.f[1].hp) / 100);
  };

  const paint = () => {
    scene.draw(w, view);
    bars[0].style.transform = `scaleX(${w.f[0].hp / 100})`; bars[1].style.transform = `scaleX(${w.f[1].hp / 100})`;
    const secs = String(Math.ceil(w.time / 60));
    if (clock.textContent !== secs) clock.textContent = secs;
    for (let i = 0; i < 2; i++) pips[i].dataset.won = String(wins[i]);
    hud.dataset.sure = String(Math.round(view.sure * 100));
    if (scene.night !== (hud.parentElement!.dataset.night === 'yes')) hud.parentElement!.dataset.night = scene.night ? 'yes' : 'no';
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    acc += Math.min(100, now - (last || now)); last = now;
    if (paused || document.hidden) { acc = 0; return; }
    let n = 0;
    while (acc >= 1000 / 60 && n < 5) { tick(); acc -= 1000 / 60; n++; }
    if (n) paint();
  };

  const ro = new ResizeObserver(() => { scene.resize(); scene.update(w, view); paint(); });
  ro.observe(canvas);
  scene.resize();
  // one quiet exchange already under way, so the first frame is mid-fight
  for (let i = 0; i < 45; i++) tick();
  if (view.reduced) { w = newWorld(); for (let i = 0; i < 40; i++) scene.update(w, view); }
  paint();
  raf = requestAnimationFrame(loop);

  return {
    down, up, take,
    remembered: shown === 'remembered',
    next: () => { round++; mode = 'fight'; ui.mode(mode); ui.panel(null); newRound(); },
    rematch: newMatch,
    setPaused(p: boolean) { paused = p; held.clear(); queue.length = 0; if (p) sound.off(); else if (soundOn) sound.on(); else sound.off(); },
    setSound(on: boolean) { soundOn = on; if (on) { sound.on(); sound.play('bell'); } else sound.off(); },
    setRemember(on: boolean) { try { if (on) localStorage.setItem(STORE, JSON.stringify(you.save())); else localStorage.removeItem(STORE); } catch { /* private mode */ } },
    forget() { you.reset(); roundStart = 0; fooled = 0; view.sure = 0; guess = { act: 0, sure: 0 }; remember(); },
    sheet(on: boolean) { if (on) scene.sheet(small.style.fontFamily); else paint(); },
    card(panel: Panel) {
      const c = document.createElement('canvas'), x = c.getContext('2d')!;
      c.width = 1080; c.height = 1350;
      x.fillStyle = '#140A06'; x.fillRect(0, 0, 1080, 1350);
      const k = Math.max(1080 / canvas.width, 760 / canvas.height);
      x.save(); x.beginPath(); x.rect(0, 0, 1080, 760); x.clip();
      x.drawImage(canvas, (1080 - canvas.width * k) / 2, (760 - canvas.height * k) / 2, canvas.width * k, canvas.height * k);
      x.restore();
      x.fillStyle = '#FF6A1A'; x.font = `400 150px ${display.style.fontFamily}`; x.fillText('Tells', 64, 920);
      x.fillStyle = '#FFF1DC'; x.font = `600 40px ${small.style.fontFamily}`;
      let y = 990;
      for (const line of panel.lines) {
        let row = '';
        for (const word of line.split(' ')) { if (x.measureText(`${row} ${word}`).width > 950) { x.fillText(row, 64, y); y += 52; row = word; } else row = row ? `${row} ${word}` : word; }
        x.fillText(row, 64, y); y += 74;
      }
      c.toBlob((b) => {
        if (!b) return;
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'tells.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); sound.close(); },
  };
}

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useRef<HTMLDivElement>(null), sheetRef = useRef<HTMLDivElement>(null);
  const game = useRef<ReturnType<typeof createGame> | null>(null);
  const [mode, setMode] = useState<Mode>('attract');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [keep, setKeep] = useState(() => { try { return localStorage.getItem(STORE) !== null; } catch { return false; } });
  const [said, say] = useState('');
  const [forgot, setForgot] = useState(false);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    const g = createGame(canvas.current!, hud.current!, { mode: setMode, panel: setPanel, say, pause: () => setPaused(true) });
    game.current = g;
    const hidden = () => { if (document.hidden) setPaused(true); };
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) { setSheet(false); setPaused((p) => !p); } return; }
      const onControl = e.target instanceof Element && e.target.closest('button, a, input, summary');
      if (e.code === 'Tab' || e.code === 'Enter' || e.key === 'Shift' || (onControl && e.code === 'Space')) return;
      const k = KEYS[e.code];
      if (k) { e.preventDefault(); if (!e.repeat) g.down(k); } else g.take();
    };
    const keyUp = (e: KeyboardEvent) => { const k = KEYS[e.code]; if (k) g.up(k); };
    const blur = () => { for (const k of Object.values(KEYS)) g.up(k); };
    window.addEventListener('keydown', key); window.addEventListener('keyup', keyUp); window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyUp); window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
      g.dispose(); game.current = null;
    };
  }, []);

  // the game starts unpaused; later changes go to it here
  useEffect(() => { game.current?.setPaused(paused); }, [paused]);
  useEffect(() => { game.current?.sheet(sheet); }, [sheet]);
  useEffect(() => { if (panel) sheetRef.current?.focus(); }, [panel]);

  const pad = (k: string, label: string, text: string) => (
    <button type="button" className={`pad-${k}`} aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); game.current?.down(k); }}
      onPointerUp={() => game.current?.up(k)} onPointerCancel={() => game.current?.up(k)} onContextMenu={(e) => e.preventDefault()}>{text}</button>
  );

  return (
    <div className={`arena ${small.className}`} data-mode={mode}>
      <style>{`[data-slug="tells"]{--room-font:${small.style.fontFamily};--tells-display:${display.style.fontFamily}}`}</style>
      <canvas ref={canvas} onPointerDown={() => game.current?.take()} role="img"
        aria-label="Two long-limbed silhouettes, one with a pale sash and one with a red one, fighting on open ground under a low sun. Your shadow takes the shape of the move the opponent expects from you next." />

      <div className="board" ref={hud}>
        <div className="side t-you"><span>You</span><div className="bar"><i data-k="hp0" /></div><span className="pips" data-k="pips0" data-won="0"><i /><i /></span></div>
        <b className="clock" data-k="time">40</b>
        <div className="side t-it"><span>It</span><div className="bar"><i data-k="hp1" /></div><span className="pips" data-k="pips1" data-won="0"><i /><i /></span></div>
        <p className="banner" data-k="banner" data-on="no" />
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>

      {mode === 'attract' && !sheet && <p className="invite">{reducedMotion() ? 'Press a key or tap to fight. It learns your habits.' : 'Two of them are sparring. Press a key or tap to take the left one.'}</p>}

      <div className="tools" hidden={sheet}>
        <button type="button" onClick={(e) => { e.currentTarget.blur(); setPaused(true); }}>Pause</button>
        <button type="button" aria-pressed={sound} onClick={(e) => { e.currentTarget.blur(); const on = !sound; setSound(on); game.current?.setSound(on); }}>{sound ? 'Sound on' : 'Sound off'}</button>
      </div>

      {mode !== 'attract' && mode !== 'read' && !paused && (
        <div className="touch">
          <div className="stick" role="group" aria-label="Move">{pad('hop', 'Hop', '▲')}{pad('left', 'Left', '◀')}{pad('right', 'Right', '▶')}{pad('down', 'Crouch', '▼')}</div>
          <div className="hits" role="group" aria-label="Attack and guard">{pad('heavy', 'Heavy, hold to charge', 'Heavy, hold')}{pad('throw', 'Throw', 'Throw')}{pad('kick', 'Kick', 'Kick')}{pad('guard', 'Guard', 'Guard')}{pad('strike', 'Strike', 'Strike')}</div>
        </div>
      )}

      {panel && !paused && (
        <div className="slip" ref={sheetRef} tabIndex={-1} role="dialog" aria-labelledby="tells-result">
          <h2 id="tells-result">{panel.title}</h2>
          {panel.lines.map((l) => <p key={l}>{l}</p>)}
          <div className="t-row">
            {panel.over ? (
              <>
                <button type="button" className="t-main" onClick={() => game.current?.rematch(false)}>Rematch</button>
                <button type="button" onClick={() => game.current?.rematch(true)}>Fight your own habits</button>
              </>
            ) : <button type="button" className="t-main" onClick={() => game.current?.next()}>Next round</button>}
            <button type="button" onClick={() => game.current?.card(panel)}>Save the card</button>
          </div>
        </div>
      )}

      {paused && !sheet && (
        <div className="slip how" role="dialog" aria-labelledby="tells-paused">
          <h2 id="tells-paused">Paused</h2>
          <p>Strike beats throw, throw beats guard, guard beats strike. A kick goes under a standing guard. A charged heavy breaks any guard. Guard at the last moment to parry.</p>
          <p className="keys">A and D move (tap twice to dash), W hops, S crouches, J strikes (three in a row), K kicks, L throws, I swings heavy, Space guards.</p>
          <h3>How it works</h3>
          <p>A tell is what you do without noticing. The opponent counts what you do next, given the distance, your last two moves, whether the last one landed and who has the advantage. It trusts whichever of those has guessed best so far, answers with the move that beats its guess, and adds a little noise. Your shadow acts out that guess. It starts knowing nothing.</p>
          <label><input type="checkbox" checked={keep} onChange={(e) => { setKeep(e.target.checked); game.current?.setRemember(e.target.checked); }} /> Remember my habits between visits (kept only in this browser)</label>
          <div className="t-row">
            <button type="button" className="t-main" autoFocus onClick={() => setPaused(false)}>Carry on</button>
            <button type="button" onClick={() => { game.current?.forget(); setForgot(true); }}>Forget me</button>
            <button type="button" onClick={() => setSheet(true)}>See every move</button>
          </div>
          <p role="status">{forgot ? 'Forgotten. It knows nothing about you now.' : ''}</p>
        </div>
      )}
      {sheet && <button type="button" className="t-back" autoFocus onClick={() => setSheet(false)}>Back</button>}
    </div>
  );
}
