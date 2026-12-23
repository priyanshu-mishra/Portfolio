'use client';

import { Anton, Barlow } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { MOVES, MOVE_LIST, STYLES, STYLE_IDS, type Move, type MoveId, type StyleId } from './data';
import { HURT } from './logic';
import { LEVELS } from './ai';
import { KEYS_SOLO, KEYS_TWO, createGame, type Button, type Dummy, type Game, type Info, type Kind, type Mode, type Panel, type Setup } from './game';
import './room.css';

const display = Anton({ subsets: ['latin'], weight: '400', preload: false });
const small = Barlow({ subsets: ['latin'], weight: ['500', '600', '700'], preload: false });
const STORE = 'tells:model';
const HEIGHT: Record<string, string> = { high: 'High', body: 'Middle', rise: 'Rising', low: 'Low', grab: 'Grab' };
const HOW = 'A tell is what you do without noticing. The opponent counts what you do next, given the distance, your last two moves, whether the last one landed and who has the advantage. It trusts whichever of those has guessed best so far, favours the answer that beats its guess, and keeps some noise. Your shadow acts out that guess.';
const DEFENCE: [string, string][] = [
  ['Walk', 'A and D'], ['Step in or out', 'Tap A or D twice'], ['Sidestep, off the line of straight attacks', 'E'],
  ['Slip your head under high shots', 'W'], ['Duck under high shots and throws', 'Hold S'],
  ['Guard high (stops high, middle and rising)', 'Hold Space'], ['Guard low (stops low and middle)', 'S + Space'],
  ['Parry', 'Guard just before it lands'], ['Feint', 'Space just after starting a strike'],
  ['Break a throw', 'Grab as it takes hold'], ['Sprawl under a takedown', 'S + Space'],
  ['In a clinch', 'Kick knees, Punch elbows, Grab throws, step leaves'],
  ['Held in a clinch', 'Space covers, Grab reverses just after a knee, hold back to break'],
  ['On top', 'Punch strikes, Grab holds, Kick stands up'], ['Underneath', 'Space covers, Grab bridges while they swing, Kick up-kicks'],
  ['Getting up', 'Punch or Kick to rise, hold back to roll, hold Space to wait'],
];

/** grabs and clinch or ground strikes leave no frame advantage to speak of */
const framed = (m: Move) => m.fam !== 'grab' && !/^(clinch|ground)/.test(m.id);
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function MoveList({ onClose }: { onClose: () => void }) {
  return (
    <div className="slip moves" role="dialog" aria-labelledby="tells-moves">
      <div className="moves-head">
        <h2 id="tells-moves">Every move</h2>
        <button type="button" className="t-main" autoFocus onClick={onClose}>Close</button>
      </div>
      <p>Keys are for one player, facing right. Frames are sixtieths of a second. “On hit” and “on block” are how many frames sooner you can act than they can; a minus means they move first. Pressing Punch or Kick again after contact continues a string.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Frame data">
        <table>
          <thead><tr>{['Move', 'Keys', 'Start', 'Active', 'Recover', 'Reach', 'Height', 'Damage', 'Stamina', 'On hit', 'On block'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {MOVE_LIST.map((m) => (
              <tr key={m.id}>
                <th scope="row">{m.name}</th><td>{m.keys}</td><td>{m.startup}</td><td>{m.active}</td><td>{m.rec}</td><td>{m.reach}</td><td>{HEIGHT[m.height]}</td><td>{+(m.dmg * HURT).toFixed(1)}</td><td>{m.stam}</td>
                <td>{framed(m) ? signed(m.onHit) : ''}</td><td>{framed(m) ? signed(m.onBlock) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Defence and grappling</h3>
      <dl>{DEFENCE.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      <h3>Two players, one keyboard</h3>
      <p>Player one: A D walk, W slip, S duck, F punch, G kick, H grab, T power, R guard, E sidestep.</p>
      <p>Player two: arrows to walk, slip and duck, K punch, L kick, ; grab, O power, I guard, P sidestep.</p>
      <p>Gamepad: the left stick or d-pad moves, X punch, A kick, B grab, Y power, right bumper or trigger guards, left bumper or trigger sidesteps.</p>
      <h3>How it works</h3>
      <p>{HOW}</p>
    </div>
  );
}

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useRef<HTMLDivElement>(null), sheetRef = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const [mode, setMode] = useState<Mode>('attract');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [info, setInfo] = useState<Info>({ kind: 'quick', you: 'You', it: 'It' });
  const [setup, setSetup] = useState<Setup>({ style: 'boxer', rival: 'kickboxer', level: 'fair' });
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [list, setList] = useState(false);
  const [keep, setKeep] = useState(() => { try { return localStorage.getItem(STORE) !== null; } catch { return false; } });
  const [said, say] = useState('');
  const [forgot, setForgot] = useState(false);
  const [dummy, setDummy] = useState<Dummy>('stands');
  const [boxes, setBoxes] = useState(true);
  const [lab, setLab] = useState<{ move: MoveId | null; combo: string }>({ move: null, combo: '' });
  const latest = useRef(setup);
  useEffect(() => { latest.current = setup; }, [setup]);

  const start = (k: Kind) => { (document.activeElement as HTMLElement | null)?.blur(); setLab({ move: null, combo: '' }); game.current?.start(k, latest.current); };

  useEffect(() => {
    let now: Mode = 'attract', kind: Kind = 'quick';
    const g = createGame(canvas.current!, hud.current!, { small: small.style.fontFamily, display: display.style.fontFamily }, reducedMotion(), {
      mode: (m) => { now = m; setMode(m); }, panel: setPanel, say, sound: setSound,
      info: (i) => { kind = i.kind; setInfo(i); },
      lab: (move, combo) => setLab({ move, combo }),
    });
    g.setHitboxes(true);
    game.current = g;
    const hidden = () => { if (document.hidden && now !== 'attract') setPaused(true); };
    const bound = (code: string): [0 | 1, Button] | null => (kind === 'versus' ? KEYS_TWO[code] ?? null : KEYS_SOLO[code] ? [0, KEYS_SOLO[code]] : null);
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (e.repeat) return;
        if (document.querySelector('[data-slug="tells"] .moves')) setList(false);
        else if (now !== 'attract') setPaused((p) => !p);
        return;
      }
      // inside a dialog the keys belong to the dialog: scrolling, ticking, pressing
      if (e.target instanceof Element && e.target.closest('.slip')) return;
      const onControl = e.target instanceof Element && e.target.closest('button, a, input, select, summary');
      if (onControl && (now !== 'fight' || e.code === 'Space' || e.code === 'Enter')) return;
      if (now === 'attract') {
        // the two attack keys start a fight straight away
        if ((e.code === 'KeyJ' || e.code === 'KeyK') && !e.repeat) { e.preventDefault(); g.start('quick', latest.current); }
        return;
      }
      const b = bound(e.code);
      if (b && now !== 'read') { e.preventDefault(); if (!e.repeat) g.down(...b); }
    };
    const keyUp = (e: KeyboardEvent) => { const b = bound(e.code); if (b) g.up(...b); };
    const blur = () => { for (const k of Object.values(KEYS_SOLO)) { g.up(0, k); g.up(1, k); } };
    window.addEventListener('keydown', key); window.addEventListener('keyup', keyUp); window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyUp); window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
      g.dispose(); game.current = null;
    };
  }, []);

  useEffect(() => { game.current?.setPaused(paused || list); }, [paused, list]);
  useEffect(() => { if (panel) sheetRef.current?.focus(); }, [panel]);

  const pad = (k: Button, label: string, text: string) => (
    <button type="button" className={`pad-${k}`} aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); game.current?.down(0, k); }}
      onPointerUp={() => game.current?.up(0, k)} onPointerCancel={() => game.current?.up(0, k)} onContextMenu={(e) => e.preventDefault()}>{text}</button>
  );
  const styles = (name: 'style' | 'rival', legend: string) => (
    <fieldset>
      <legend>{legend}</legend>
      {STYLE_IDS.map((s: StyleId) => (
        <label key={s}><input type="radio" name={`tells-${name}`} checked={setup[name] === s} onChange={() => setSetup({ ...setup, [name]: s })} /><span>{STYLES[s].name}</span></label>
      ))}
    </fieldset>
  );
  const row = lab.move ? MOVES[lab.move] : null;
  const fighting = mode === 'fight' || mode === 'ko';

  return (
    <div className={`arena ${small.className}`} data-mode={mode}>
      <style>{`[data-slug="tells"]{--room-font:${small.style.fontFamily};--tells-display:${display.style.fontFamily}}`}</style>
      <canvas ref={canvas} role="img"
        aria-label="Two clothed fighters trading punches and kicks in front of a crowd, under a low sun. In a match your shadow takes the shape of the move the opponent expects from you next." />

      <div className="board" ref={hud}>
        {[0, 1].map((i) => (
          <div key={i} className={`side ${i ? 't-it' : 't-you'}`}>
            <span className="name">{i ? info.it : info.you}</span>
            <span className="bar hp"><i data-k={`hp${i}`} /></span>
            <span className="bar st" title="Stamina"><i data-k={`st${i}`} /></span>
            <span className="bar gd" title="Guard"><i data-k={`gd${i}`} /></span>
            <span className="pips" data-k={`pips${i}`} data-won="0"><i /><i /></span>
          </div>
        ))}
        <b className="clock" data-k="time">60</b>
        <p className="banner" data-k="banner" data-on="no" />
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>

      {mode === 'attract' && !list && (
        <div className="start">
          <p>A fight against something that learns your habits. Pick a style and fight.</p>
          {styles('style', 'You')}
          {styles('rival', 'Opponent')}
          <fieldset>
            <legend>Level</legend>
            {LEVELS.map((l) => (
              <label key={l.id}><input type="radio" name="tells-level" checked={setup.level === l.id} onChange={() => setSetup({ ...setup, level: l.id })} /><span>{l.name}</span></label>
            ))}
          </fieldset>
          <p className="blurb">{STYLES[setup.style].fighter}. {STYLES[setup.style].blurb}</p>
          <div className="t-row">
            <button type="button" className="t-main" onClick={() => start('quick')}>Fight</button>
            <button type="button" onClick={() => start('ladder')}>Ladder</button>
            <button type="button" className="t-two" onClick={() => start('versus')}>Two players</button>
            <button type="button" onClick={() => start('training')}>Training</button>
            <button type="button" onClick={() => setList(true)}>Moves</button>
          </div>
        </div>
      )}

      {mode !== 'attract' && !list && (
        <div className="tools">
          <button type="button" onClick={(e) => { e.currentTarget.blur(); setPaused(true); }}>Pause</button>
          <button type="button" aria-pressed={sound} onClick={(e) => { e.currentTarget.blur(); setSound(!sound); game.current?.setSound(!sound); }}>{sound ? 'Sound on' : 'Sound off'}</button>
        </div>
      )}

      {info.kind === 'training' && fighting && !paused && !list && (
        <aside className="lab" aria-label="Training">
          <label>Partner
            <select value={dummy} onChange={(e) => { const d = e.target.value as Dummy; setDummy(d); game.current?.setDummy(d); e.target.blur(); }}>
              <option value="stands">Stands still</option><option value="guards">Guards</option><option value="crouches">Crouches</option><option value="fights">Fights back</option>
            </select>
          </label>
          <label><input type="checkbox" checked={boxes} onChange={(e) => { setBoxes(e.target.checked); game.current?.setHitboxes(e.target.checked); e.target.blur(); }} />Hitboxes</label>
          {row ? (
            <p><b>{row.name}</b> start {row.startup}, active {row.active}, recover {row.rec}, reach {row.reach}, {HEIGHT[row.height].toLowerCase()}, damage {+(row.dmg * HURT).toFixed(1)}, stamina {row.stam}{framed(row) && <>, on hit {signed(row.onHit)}, on block {signed(row.onBlock)}</>}. {lab.combo}</p>
          ) : <p>Throw anything to see its numbers. They are before your style’s adjustments.</p>}
        </aside>
      )}

      {fighting && !paused && !list && (
        <div className="touch">
          <div className="stick" role="group" aria-label="Move">{pad('up', 'Slip, or hold with Kick for a high kick', '▲')}{pad('left', 'Left', '◀')}{pad('right', 'Right', '▶')}{pad('down', 'Duck', '▼')}</div>
          <div className="hits" role="group" aria-label="Attack and guard">{pad('power', 'Power, hold with Punch or Kick', 'Power')}{pad('step', 'Sidestep', 'Step')}{pad('grab', 'Grab', 'Grab')}{pad('guard', 'Guard', 'Guard')}{pad('kick', 'Kick', 'Kick')}{pad('punch', 'Punch', 'Punch')}</div>
        </div>
      )}

      {panel && !paused && !list && (
        <div className="slip" ref={sheetRef} tabIndex={-1} role="dialog" aria-labelledby="tells-result">
          <h2 id="tells-result">{panel.title}</h2>
          {panel.lines.map((l) => <p key={l}>{l}</p>)}
          {panel.reports.map((r) => (
            <div key={r.who}>
              <h3>{r.who}</h3>
              {r.habits.map((h) => (
                <div className="habit" key={h.noticed}>
                  <p>{h.noticed}</p>
                  <p>{h.counter} {h.exploit}</p>
                </div>
              ))}
              {r.note && <p>{r.note}</p>}
              {r.score && <p className="score">{r.score}</p>}
            </div>
          ))}
          <div className="t-row">
            <button type="button" className="t-main" onClick={(e) => { e.currentTarget.blur(); game.current?.next(); }}>{panel.next}</button>
            {panel.over && info.kind !== 'versus' && info.kind !== 'ladder' && <button type="button" onClick={(e) => { e.currentTarget.blur(); game.current?.mirror(); }}>Fight your own habits</button>}
            <button type="button" onClick={() => game.current?.card(panel)}>Save the card</button>
            <button type="button" onClick={() => game.current?.quit()}>Menu</button>
          </div>
        </div>
      )}

      {paused && !list && (
        <div className="slip how" role="dialog" aria-labelledby="tells-paused">
          <h2 id="tells-paused">Paused</h2>
          <p>Strikes beat grabs, grabs beat guards, guards beat strikes. Low kicks go under a high guard; uppercuts and knees go through a low one. Hitting someone mid-swing is a counter.</p>
          <p className="keys">A and D move, W slips, S ducks, J punches, K kicks, L grabs, I is power, E sidesteps, Space guards. Escape carries on.</p>
          <h3>How it works</h3>
          <p>{HOW}</p>
          <label><input type="checkbox" checked={keep} onChange={(e) => { setKeep(e.target.checked); game.current?.setRemember(e.target.checked); }} /> Remember my habits between visits (kept only in this browser)</label>
          <div className="t-row">
            <button type="button" className="t-main" autoFocus onClick={() => setPaused(false)}>Carry on</button>
            <button type="button" onClick={() => setList(true)}>Moves</button>
            <button type="button" onClick={() => { game.current?.forget(); setForgot(true); }}>Forget me</button>
            <button type="button" onClick={() => { setPaused(false); game.current?.quit(); }}>Quit to menu</button>
          </div>
          <p role="status">{forgot ? 'Forgotten. It knows nothing about you now.' : ''}</p>
        </div>
      )}
      {list && <MoveList onClose={() => setList(false)} />}
    </div>
  );
}
