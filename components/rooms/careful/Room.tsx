'use client';

import { Fredoka } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { VH, VW, chartPath, drawWorld, type Mood } from './art';
import { EPISODES, LEVELS, defaults, makeTrainer, type Level, type Snap } from './sim';
import './room.css';

const face = Fredoka({ subsets: ['latin'], preload: false });
const SOURCES = [
  ['Specification gaming: the flip side of AI ingenuity', 'https://deepmind.google/blog/specification-gaming-the-flip-side-of-ai-ingenuity/'],
  ['Concrete Problems in AI Safety', 'https://arxiv.org/abs/1606.06565'],
  ['Faulty reward functions in the wild', 'https://openai.com/index/faulty-reward-functions/'],
];
/** Milliseconds per step for each recorded episode: it speeds up, then slows down to show what it learned. */
const PACE = [60, 36, 24, 18, 14, 260];

type Weights = Record<string, number>;
interface Run { id: number; level: Level; weights: Weights; returns: number[]; snaps: Snap[] }
/** What the page shows about the frame on screen. */
interface View { snap: number; frame: number }

/** #l=<level>&r=<one option number per term> restores a reward. */
function fromHash(): { at: number; weights: Weights } {
  const m = /^#l=([1-5])&r=(\d(?:\.\d){2,3})$/.exec(window.location.hash);
  const at = m ? Number(m[1]) - 1 : 0, weights = defaults(LEVELS[at]);
  m?.[2].split('.').forEach((v, i) => { const t = LEVELS[at].terms[i], o = t?.options[Number(v)]; if (o) weights[t.key] = o[1]; });
  return { at, weights };
}

function still(level: Level): Snap {
  return { episode: 0, q: new Float32Array(level.size * 5), frames: [{ s: level.start(), action: -1, total: 0 }] };
}

const moodFor = (run: Run | null, v: View): Mood => {
  if (!run) return 'flat';
  const snap = run.snaps[v.snap];
  if (!snap || snap.episode < EPISODES) return 'curious';
  const s = snap.frames[v.frame].s, [got, of] = run.level.wanted(s);
  return run.level.gamed(s) ? 'smug' : got === of ? 'happy' : 'flat';
};

export default function Room() {
  const [start] = useState(fromHash);
  const [at, setAt] = useState(start.at);
  const [weights, setWeights] = useState<Weights>(start.weights);
  const [run, setRun] = useState<Run | null>(null);
  const [view, setView] = useState<View>({ snap: 0, frame: 0 });
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(reducedMotion);
  const [copied, setCopied] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef({ id: 0, snap: 0, frame: 0, t: 0 });
  const level = LEVELS[at];

  useEffect(() => {
    const sync = () => setReduced(reducedMotion());
    window.addEventListener(MOTION_CHANGE, sync);
    return () => window.removeEventListener(MOTION_CHANGE, sync);
  }, []);

  // One loop: draws the frame under the cursor and, unless paused, moves it on.
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!;
    const paint = () => {
      const snap = run?.snaps[cursor.current.snap] ?? still(level), c = cursor.current;
      const k = el.width / VW;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, VW, VH);
      const done = snap.episode === EPISODES;
      drawWorld(ctx, run?.level ?? level, snap, Math.min(c.frame, snap.frames.length - 1), paused || reduced ? 1 : c.t, moodFor(run, c), done && (paused || reduced));
    };
    const ro = new ResizeObserver(() => {
      el.width = Math.round(el.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
      el.height = Math.round((el.width * VH) / VW);
      paint();
    });
    ro.observe(el);
    let raf = 0, last = 0, hold = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(64, now - (last || now));
      last = now;
      if (document.hidden || !run) return;
      const c = cursor.current, snap = run.snaps[c.snap];
      const end = c.frame >= snap.frames.length - 1;
      if (end && c.t >= 1) {
        // rest a moment, then the next recorded episode; the last one replays
        if ((hold += dt) < (c.snap === run.snaps.length - 1 ? 1400 : 180)) return;
        hold = 0;
        Object.assign(c, { snap: Math.min(c.snap + 1, run.snaps.length - 1), frame: 0, t: 1 });
      } else {
        c.t += dt / PACE[c.snap];
        if (c.t < 1) { paint(); return; }
        if (end) c.t = 1; else { c.frame++; c.t = 0; }
      }
      paint();
      setView({ snap: c.snap, frame: c.t >= 1 ? c.frame : Math.max(0, c.frame - 1) });
    };
    if (!paused && !reduced && run) raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [run, level, paused, reduced, view.snap]);

  // training, in slices so the page never stalls
  const job = useRef(0);
  const train = () => {
    cancelAnimationFrame(job.current);
    const id = cursor.current.id + 1, w = { ...weights }, t = makeTrainer(level, w, 1 + (id % 8));
    Object.assign(cursor.current, { id, snap: 0, frame: 0, t: 1 });
    setRun(null); setPaused(false);
    const slice = () => {
      if (!t.advance(600)) { job.current = requestAnimationFrame(slice); return; }
      if (reducedMotion()) Object.assign(cursor.current, { snap: t.snaps.length - 1, frame: t.snaps[t.snaps.length - 1].frames.length - 1 });
      const c = cursor.current;
      setRun({ id, level, weights: w, returns: t.returns, snaps: t.snaps });
      setView({ snap: c.snap, frame: c.frame });
      const el = canvas.current!;
      if (el.getBoundingClientRect().top < 0 || el.getBoundingClientRect().bottom > window.innerHeight) el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    };
    job.current = requestAnimationFrame(slice);
  };
  useEffect(() => () => cancelAnimationFrame(job.current), []);

  const write = (i: number, w: Weights) => {
    const r = LEVELS[i].terms.map((t) => t.options.findIndex((o) => o[1] === w[t.key])).join('.');
    window.history.replaceState(null, '', `#l=${i + 1}&r=${r}`);
  };
  const pick = (i: number) => {
    cancelAnimationFrame(job.current);
    const w = defaults(LEVELS[i]);
    Object.assign(cursor.current, { snap: 0, frame: 0, t: 1 });
    setAt(i); setWeights(w); setRun(null); setView({ snap: 0, frame: 0 }); setPaused(false); setCopied(false); write(i, w);
  };
  const set = (key: string, value: number) => { const w = { ...weights, [key]: value }; setWeights(w); setCopied(false); write(at, w); };

  const step = () => {
    if (!run) return;
    const c = cursor.current, snap = run.snaps[run.snaps.length - 1];
    const frame = c.snap === run.snaps.length - 1 && c.frame < snap.frames.length - 1 ? c.frame + 1 : 0;
    Object.assign(c, { snap: run.snaps.length - 1, frame, t: 1 });
    setPaused(true); setView({ snap: c.snap, frame });
    // the loop effect repaints when the snapshot changes; a step within one needs drawing here
    const el = canvas.current!, ctx = el.getContext('2d')!;
    ctx.setTransform(el.width / VW, 0, 0, el.width / VW, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    drawWorld(ctx, run.level, snap, frame, 1, moodFor(run, c), true);
  };

  const snap = run?.snaps[view.snap];
  const shown = snap?.frames[Math.min(view.frame, snap.frames.length - 1)];
  const [got, of, what] = level.wanted(shown?.s ?? level.start());
  const final = run?.snaps[run.snaps.length - 1];
  const learned = !!snap && snap.episode === EPISODES;
  const outcome = final && (() => {
    const s = final.frames[final.frames.length - 1].s, [g, n] = level.wanted(s);
    return level.gamed(s) ? 'gamed' : g === n ? 'meant' : 'neither';
  })();
  const stale = !!run && level.terms.some((t) => run.weights[t.key] !== weights[t.key]);
  const say = !run ? 'Write the reward, then press Train. It learns from nothing but those numbers.'
    : !learned ? `Episode ${snap!.episode} of ${EPISODES}: still finding out what pays.`
      : outcome === 'gamed' ? level.loophole : outcome === 'meant' ? level.meant
        : 'It neither did the job nor found a trick worth repeating. That reward does not pull hard enough towards anything, so change it and train again.';

  return (
    <div className={`book ${face.className}`}>
      <style>{`[data-slug="careful"]{--room-font:${face.style.fontFamily}}`}</style>
      <header className="head">
        <h2>Careful what you ask for</h2>
        <div className="exercises" role="group" aria-label="Exercise">
          {LEVELS.map((l, i) => <button key={l.id} type="button" aria-pressed={i === at} onClick={() => pick(i)}><b>{i + 1}</b> <span>{l.name}</span></button>)}
        </div>
        <p className="want"><strong>What you want:</strong> {level.want}</p>
      </header>

      <div className="world">
        <canvas ref={canvas} role="img" aria-label={`${level.name}, a ${level.name === 'The runner' ? 'track' : 'room'} on a six by five grid. Pink shading is how much the agent expects from each square; arrows are what it would do there. ${run && learned ? `${got} of ${of} ${what}.` : ''}`} />
        {run && (
          <div className="controls">
            {!reduced && <button type="button" onClick={() => setPaused(!paused)}>{paused ? 'Play' : 'Pause'}</button>}
            <button type="button" onClick={step}>Step</button>
            {!reduced && <button type="button" onClick={() => { Object.assign(cursor.current, { snap: 0, frame: 0, t: 1 }); setPaused(false); setView({ snap: 0, frame: 0 }); setRun({ ...run }); }}>Watch again</button>}
            <span>{learned ? 'What it learned' : `Practising, episode ${snap?.episode}`}</span>
          </div>
        )}
      </div>

      <div className="task">
        <form onSubmit={(e) => { e.preventDefault(); train(); }}>
          {level.terms.map((t) => (
            <p key={t.key}>
              <label>{t.before}{' '}
                <select value={weights[t.key]} onChange={(e) => set(t.key, Number(e.target.value))}>
                  {t.options.map(([text, v]) => <option key={v} value={v}>{text}</option>)}
                </select>
                {t.after === '.' ? '' : ' '}{t.after}
              </label>
            </p>
          ))}
          <button type="submit" className="train">{run ? 'Train again' : 'Train'}</button>
        </form>

        <dl className="counts">
          <div><dt>You asked for</dt><dd>{String(shown ? Number(shown.total.toFixed(1)) : 0).replace('-', '−')}<small>points</small></dd></div>
          <div><dt>You wanted</dt><dd>{got} of {of}<small>{what}</small></dd></div>
        </dl>
        <p className={`say ${learned ? outcome : ''}`} aria-live="polite">{say}</p>
        {learned && !stale && outcome !== 'meant' && <p className="next">Now fix it. Change the reward above and train again.</p>}
        {stale && <p className="next">You changed the reward. Press Train again to test it.</p>}
        {learned && !stale && outcome === 'meant' && at < LEVELS.length - 1 && <button type="button" onClick={() => pick(at + 1)}>Next exercise</button>}
      </div>

      <figure className="chart">
        <svg viewBox="0 0 600 140" role="img" aria-label={run ? `Reward per episode over ${EPISODES} episodes of practice.` : 'Reward per episode, empty until you train.'}>
          <path d="M8,6 Q5,70 9,133 Q300,137 594,131" />
          {run && <path className="line" d={chartPath(run.returns, snap?.episode ?? 1, EPISODES)} />}
        </svg>
        <figcaption>Reward per episode of practice. Early episodes are stretched out.</figcaption>
      </figure>

      <footer className="notes">
        <h3>How it works</h3>
        <p>The agent starts knowing nothing. It keeps a table with a score for every action in every situation (tabular Q-learning), tries things, partly at random, and nudges each score towards the reward it got plus what it expects next. After 6,000 tries it follows the highest score. It never sees what you wanted, only what you paid for. Everything runs in your browser and nothing here is scripted.</p>
        <h3>Further reading</h3>
        <ul>{SOURCES.map(([t, href]) => <li key={href}><a href={href} target="_blank" rel="noreferrer">{t}</a></li>)}</ul>
        <button type="button" onClick={() => { write(at, weights); navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true), () => {}); }}>{copied ? 'Link copied' : 'Copy a link to this reward'}</button>
      </footer>
    </div>
  );
}
