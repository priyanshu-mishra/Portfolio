'use client';

import { Bricolage_Grotesque } from 'next/font/google';
import { useCallback, useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { between, paint, poster, VIEW, type Frame } from './draw';
import { INK } from './figure';
import { EDGES, flip, movesFrom, node, NODES, type Side } from './graph';
import { account, clockText, newGame, options, play, replay, REST, type Game } from './game';
import './room.css';

const face = Bricolage_Grotesque({ subsets: ['latin'], axes: ['wdth', 'opsz'] });

const freshSeed = () => 1000 + Math.floor(Math.random() * 9000);
/** #r=<seed>.<picks> replays a round. Anything else starts a new one. */
function fromHash(): Game {
  const m = /^#r=(\d{1,9})\.([0-3]{0,80})$/.exec(window.location.hash);
  return m ? replay(Number(m[1]), [...m[2]].map(Number)) : newGame(freshSeed());
}

interface Step { from: Frame; to: Frame; ms: number; nudge?: boolean }
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function Stage({ frame, steps, label }: { frame: Frame; steps: { n: number; list: Step[] }; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);
  useEffect(() => {
    const c = ref.current!;
    const ro = new ResizeObserver(() => {
      const w = Math.round(c.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
      c.width = w; c.height = Math.round((w * VIEW.h) / VIEW.w);
      setSize(w);
    });
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  const played = useRef(0);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    const show = (from: Frame, to: Frame, t: number) => {
      const k = ctx.canvas.width / VIEW.w;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(k, 0, 0, k, -VIEW.x * k, -VIEW.y * k);
      ctx.fillStyle = INK; ctx.fillRect(VIEW.x + 24, 441, VIEW.w - 48, 3);
      paint(ctx, between(from, to, t));
    };
    const list = steps.n === played.current || reducedMotion() ? [] : steps.list;
    played.current = steps.n;
    if (!list.length) { show(frame, frame, 1); return; }
    let raf = 0, i = 0, start = 0;
    const tick = (now: number) => {
      const s = list[i];
      start ||= now;
      const t = Math.min(1, (now - start) / s.ms);
      // a failed move lunges a quarter of the way and comes back
      show(s.from, s.to, s.nudge ? Math.sin(Math.PI * t) * 0.24 : ease(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else if (++i < list.length) { start = 0; raf = requestAnimationFrame(tick); }
      else show(frame, frame, 1);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [frame, steps, size]);
  return <canvas ref={ref} className="stage-canvas" role="img" aria-label={label} />;
}

const PAIRS = [...new Set(EDGES.map((e) => [e.from, e.to].sort().join(' ')))].filter((p) => p.split(' ')[0] !== p.split(' ')[1]);

function MapChart({ here, route, onPick }: { here: string; route: string[]; onPick: (id: string) => void }) {
  const at = (id: string) => node(id);
  return (
    <svg className="map" viewBox="0 0 600 720" role="group" aria-label="Map of positions">
      {PAIRS.map((p) => { const [a, b] = p.split(' ').map(at); return <line key={p} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="edge" />; })}
      {route.slice(1).map((id, i) => { const a = at(route[i]), b = at(id); return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={i === route.length - 2 ? 'walked last' : 'walked'} />; })}
      {NODES.map((n) => (
        <g key={n.id} role="button" tabIndex={0} aria-label={`Look at ${n.name}`} aria-current={n.id === here ? 'true' : undefined}
          className={`spot${n.finish ? ' finish' : ''}${route.includes(n.id) ? ' seen' : ''}`}
          onClick={() => onPick(n.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(n.id); } }}>
          <circle cx={n.x} cy={n.y} r={38} className="hit" />
          {n.finish
            ? <rect x={n.x - 11} y={n.y - 11} width={22} height={22} transform={`rotate(45 ${n.x} ${n.y})`} className="mark" />
            : <circle cx={n.x} cy={n.y} r={14} className="mark" />}
          <text x={n.x} y={n.y + 38}>{n.name}</text>
        </g>
      ))}
    </svg>
  );
}

const Meter = ({ who, energy, grips, score }: { who: string; energy: number; grips: number; score: number }) => (
  <div className="meter">
    <b>{who}</b>
    <span className="bar" role="meter" aria-label={`${who}: energy`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={energy}><i style={{ transform: `scaleX(${energy / 100})` }} /></span>
    <span className="num">{energy} energy</span>
    <span className="num">{grips} {grips === 1 ? 'grip' : 'grips'}</span>
    <span className="num">{score} points</span>
  </div>
);

const roleOf = (pos: string, side: Side) => (pos === 'standing' || pos === 'guillotine' ? null : node(pos).roles[side === 'a' ? 0 : 1]);
const title = (pos: string, side: Side) => { const r = roleOf(pos, side); return r ? `You: ${r}` : pos === 'standing' ? 'On the feet' : side === 'a' ? 'Your neck attack' : 'Your head is caught'; };

export default function Room() {
  const [game, setGame] = useState<Game>(fromHash);
  const [walk, setWalk] = useState<{ frame: Frame; route: string[] } | null>(null);
  const [steps, setSteps] = useState<{ n: number; list: Step[] }>({ n: 0, list: [] });
  const [copied, setCopied] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const frame: Frame = walk ? walk.frame : { pos: game.pos, you: game.you };
  const here = node(frame.pos);
  const moves = walk ? [] : options(game);
  const last = walk ? [] : game.log.slice(game.log.length - (game.log.length && game.log[game.log.length - 1].who === 1 ? 2 : 1)).filter(Boolean);
  const route = walk ? walk.route : game.log.reduce((r, e) => (r[r.length - 1] === e.pos ? r : [...r, e.pos]), ['standing']);

  const animate = (list: Step[]) => setSteps((s) => ({ n: s.n + 1, list }));

  const choose = useCallback((i: number) => {
    const next = play(game, i);
    if (next === game) return;
    let from: Frame = { pos: game.pos, you: game.you };
    const list = next.log.slice(game.log.length).map((e) => {
      const to = { pos: e.pos, you: e.you };
      const tried = EDGES.find((x) => x.from === from.pos && x.name === e.move);
      const stayed = to.pos === from.pos && to.you === from.you;
      const goal = stayed && !e.ok && tried ? { pos: tried.to, you: e.who === 0 ? tried.toSide : flip(tried.toSide) } : to;
      const s: Step = { from, to: goal, ms: stayed ? 520 : 900, nudge: stayed && goal !== to };
      from = to;
      return s;
    });
    animate(list);
    setGame(next);
    setCopied(false);
    window.history.replaceState(null, '', `#r=${next.seed}.${next.choices.join('')}`);
  }, [game]);

  const look = (pos: string, side: Side = 'a') => {
    animate([{ from: frame, to: { pos, you: side }, ms: 700 }]);
    setWalk({ frame: { pos, you: side }, route: walk ? [...walk.route.slice(-11), pos] : [pos] });
    stageRef.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  const walkMoves = walk ? movesFrom(frame.pos, frame.you) : [];
  const walkTo = (i: number) => { const e = walkMoves[i]; if (e) look(e.to, e.toSide); };

  const rollAgain = () => {
    const g = newGame(freshSeed());
    animate([{ from: frame, to: { pos: 'standing', you: 'a' }, ms: 700 }]);
    setGame(g); setWalk(null); setCopied(false);
    window.history.replaceState(null, '', window.location.pathname);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || !/^[1-9]$/.test(e.key)) return;
      if (walk) walkTo(Number(e.key) - 1); else choose(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const savePoster = async () => {
    const family = getComputedStyle(stageRef.current!).fontFamily;
    await document.fonts.load(`800 100px ${family}`);
    poster(game, family).toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = `position-round-${game.seed}.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  };
  const copyLink = () => { navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true), () => setCopied(false)); };

  const caption = `${here.name}. ${title(frame.pos, frame.you)}.`;

  return (
    <div className={`mat ${face.className}`}>
      <style>{`[data-slug="position"]{--room-font:${face.style.fontFamily}}`}</style>
      <div className="play" ref={stageRef}>
        <header className="now">
          <h2>{here.name}</h2>
          <p>{title(frame.pos, frame.you)}. The solid figure is you.</p>
        </header>
        <div className="diagram">
          <Stage frame={frame} steps={steps} label={`Diagram: ${caption} Two jointed figures, you solid, your opponent outlined.`} />
        </div>

        <p className="said" aria-live="polite">
          {walk ? here.line : game.over ? account(game) : last.length
            ? last.map((e) => `${e.who ? 'Them' : 'You'}: ${e.move.toLowerCase()}${e.move === REST ? '' : e.ok ? ', it works' : ', stopped'}.`).join(' ')
            : 'Pick a move. Press 1 to 4, or tap one.'}
        </p>

        {walk ? (
          <>
            {frame.pos !== 'standing' && (
              <div className="sides" role="group" aria-label="Which side are you">
                {(['a', 'b'] as const).map((s) => <button key={s} type="button" aria-pressed={frame.you === s} onClick={() => look(frame.pos, s)}>{node(frame.pos).roles[s === 'a' ? 0 : 1]}</button>)}
              </div>
            )}
            <ol className="moves">
              {walkMoves.map((e, i) => (
                <li key={e.name}><button type="button" onClick={() => walkTo(i)}><kbd>{i + 1}</kbd><strong>{e.name}</strong><span>to {node(e.to).name.toLowerCase()}</span></button></li>
              ))}
              {!walkMoves.length && <li className="none">{here.finish ? 'The round ends here.' : 'No moves from this side.'} <button type="button" className="text" onClick={() => look('standing')}>Back to standing</button></li>}
            </ol>
          </>
        ) : game.over ? (
          <div className="ending">
            <button type="button" className="solid" onClick={rollAgain}>Roll again</button>
            <button type="button" onClick={savePoster}>Save the poster</button>
            <button type="button" onClick={copyLink}>{copied ? 'Link copied' : 'Copy replay link'}</button>
          </div>
        ) : (
          <ol className="moves">
            {moves.map((m, i) => (
              <li key={m.name}>
                <button type="button" onClick={() => choose(i)}>
                  <kbd>{i + 1}</kbd><strong>{m.name}</strong>
                  <span>{m.edge ? `costs ${m.cost}, about ${Math.round(m.chance * 20) * 5} in 100` : 'recover energy, win a grip'}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>

      <aside className="chart">
        <div className="modes" role="group" aria-label="Mode">
          <button type="button" aria-pressed={!walk} onClick={() => { if (walk) { animate([{ from: frame, to: { pos: game.pos, you: game.you }, ms: 700 }]); setWalk(null); } }}>Play a round</button>
          <button type="button" aria-pressed={!!walk} onClick={() => { if (!walk) setWalk({ frame, route: [frame.pos] }); }}>Explore the map</button>
        </div>
        {!walk && (
          <div className="score">
            <p className="clock"><span role="timer" aria-label="Mat clock">{clockText(game.clock)}</span> <small>on the mat clock</small></p>
            <Meter who="You" energy={game.energy[0]} grips={game.grips[0]} score={game.score[0]} />
            <Meter who="Them" energy={game.energy[1]} grips={game.grips[1]} score={game.score[1]} />
          </div>
        )}
        <MapChart here={frame.pos} route={route} onPick={(id) => look(id)} />
        {!walk && game.log.length > 0 && (
          <details className="sheet">
            <summary>{`Score sheet, ${game.log.length} moves`}</summary>
            <ol>{game.log.map((e, i) => <li key={i}>{e.who ? 'Them' : 'You'}: {e.move}{e.ok ? '' : ' (stopped)'}</li>)}</ol>
          </details>
        )}
        <section className="how">
          <h2>How it works</h2>
          <p>Positions are points on the map and techniques are the lines between them. Each turn you pick one move, then your opponent answers. Energy, grips and position set the odds, which are this game’s own and not real statistics. Takedowns, sweeps and passes score as they roughly do in IBJJF competition. A round is five minutes of mat clock or a tap. I’m a blue belt; this is a sketch of the game, not instruction.</p>
          {!walk && !game.over && <button type="button" className="text" onClick={rollAgain}>Start a new round</button>}
        </section>
      </aside>
    </div>
  );
}
