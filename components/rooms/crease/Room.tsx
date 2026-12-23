'use client';

import { Zen_Antique, Zen_Kaku_Gothic_New } from 'next/font/google';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { GRID, build, checks, decode, encode, gridPoint, lineEdges, type Drawing, type Id, type Model, type P } from './pattern';
import { savePng, saveSvg } from './print';
import { Paper } from './sound';
import { Stage } from './view';
import './room.css';

const antique = Zen_Antique({ subsets: ['latin'], weight: '400', preload: false });
const gothic = Zen_Kaku_Gothic_New({ subsets: ['latin'], weight: ['400', '700'], preload: false });

const PATTERNS: { id: Id; name: string; fact: string; source?: [string, string] }[] = [
  { id: 'miura', name: 'Miura-ori', fact: 'It opens in one pull. Japan’s Space Flyer Unit deployed a flat array folded this way.', source: ['Miura fold', 'https://en.wikipedia.org/wiki/Miura_fold'] },
  { id: 'waterbomb', name: 'Waterbomb', fact: 'Zhong You and Kaori Kuribayashi used the waterbomb fold to design a stent that goes into an artery folded and opens there.', source: ['Physics World', 'https://physicsworld.com/a/flat-pack-physics-where-art-meets-science-in-the-third-dimension/'] },
  { id: 'yoshimura', name: 'Yoshimura', fact: 'Thin tubes crushed end to end can buckle into a mesh of triangles like this. It is named after Yoshimaru Yoshimura, who studied it.', source: ['Yoshimura buckling', 'https://en.wikipedia.org/wiki/Yoshimura_buckling'] },
  { id: 'twist', name: 'Square twist', fact: 'It cannot fold with stiff panels. They have to bend on the way, and it can snap between two states.', source: ['Silverberg and others, 2015', 'https://doi.org/10.1038/nmat4232'] },
  { id: 'bird', name: 'Bird base', fact: 'The crane and the flapping bird both begin from this one base.', source: ['how the base is folded', 'https://origami-instructions.com/origami-bird-base.html'] },
  { id: 'circles', name: 'Circles', fact: 'Creased circles twist the paper into a saddle. Students in Josef Albers’s Bauhaus course were folding them by the late 1920s.', source: ['history of curved folding', 'https://erikdemaine.org/curved/history/'] },
  { id: 'hypar', name: 'Hypar', fact: 'In 2009 it was proved that the pleated saddle cannot exist with only these creases. Real paper quietly adds more.', source: ['Demaine and others', 'https://arxiv.org/abs/0906.4747'] },
  { id: 'own', name: 'Your own', fact: 'At every inner point, mountains and valleys must differ by two, and every other angle must add to 180°.' },
];

/** a waterbomb in the middle of the grid: a first drawing that folds */
function starter(): Drawing {
  const m = build('own'), d: Drawing = new Map();
  const line = (a: [number, number], b: [number, number], t: 'M' | 'V') => lineEdges(m, gridPoint(...a), gridPoint(...b)).forEach((i) => d.set(i, t));
  line([0, 0], [8, 8], 'M'); line([8, 0], [0, 8], 'M'); line([0, 4], [8, 4], 'V');
  return d;
}

function fromHash() {
  const s = decode(window.location.hash);
  return s ?? { id: 'miura' as Id, fold: 0.65, flips: new Set<number>(), drawing: new Map() as Drawing };
}

export default function Room() {
  const [start] = useState(fromHash);
  const [id, setId] = useState<Id>(start.id);
  const [goal, setGoal] = useState(start.fold);
  const [flips, setFlips] = useState<Set<number>>(start.flips);
  const [drawing, setDrawing] = useState<Drawing>(() => (start.id === 'own' ? start.drawing : starter()));
  const [print, setPrint] = useState(false);
  const [light, setLight] = useState(0.3);
  const [sound, setSound] = useState(true);
  const [about, setAbout] = useState(false);
  const [copied, setCopied] = useState(false);
  const [touched, setTouched] = useState(false);
  const [crease, setCrease] = useState(-1);
  const [reduced, setReduced] = useState(reducedMotion);
  const [failed, setFailed] = useState(false);
  const gl = useRef<HTMLCanvasElement>(null), over = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const paper = useRef<Paper | null>(null);
  const loaded = useRef<Id | null>(null);
  const soundOn = useRef(true);
  const flipRef = useRef<(edge: number) => void>(() => {});

  const model = useMemo(() => build(id, flips, drawing), [id, flips, drawing]);
  const broken = useMemo(() => (id === 'circles' || id === 'hypar' ? 0 : checks(model).filter((c) => !(c.maekawa && c.kawasaki)).length), [model, id]);
  const info = PATTERNS.find((p) => p.id === id)!;

  const press = () => { if (soundOn.current) paper.current?.wake(); };
  const touch = () => { setTouched(true); press(); stage.current?.setAttract(false); };
  const fold = (f: number) => { touch(); setPrint(false); stage.current?.setPrint(false); setGoal(f); stage.current?.setGoal(f); };

  const flipCrease = (edge: number) => {
    touch(); setCopied(false);
    if (id === 'own') {
      setDrawing((d) => new Map(d).set(edge, d.get(edge) === 'M' ? 'V' : 'M'));
      return;
    }
    const n = model.creases.indexOf(edge);
    if (n < 0) return;
    setFlips((f) => { const next = new Set(f); if (!next.delete(n)) next.add(n); return next; });
  };
  useEffect(() => { flipRef.current = flipCrease; });

  useEffect(() => {
    const p = (paper.current = new Paper());
    let s: Stage;
    try {
      s = new Stage(gl.current!, over.current!, p, {
        onFold: (f) => setGoal(Math.round(f * 100) / 100),
        onFlip: (e) => flipRef.current(e),
        onTouch: () => { setTouched(true); if (soundOn.current) p.wake(); },
      });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser can say there is no WebGL
      setFailed(true);
      return;
    }
    stage.current = s;
    const still = reducedMotion();
    s.setReduced(still);
    s.setGoal(start.fold);
    s.setAttract(!window.location.hash && !still);
    const sync = () => { setReduced(reducedMotion()); s.setReduced(reducedMotion()); };
    window.addEventListener(MOTION_CHANGE, sync);
    return () => { window.removeEventListener(MOTION_CHANGE, sync); s.dispose(); p.dispose(); stage.current = null; paper.current = null; loaded.current = null; };
  }, [start]);

  useEffect(() => {
    stage.current?.load(model, loaded.current === id, id === 'own' ? 'all' : id === 'circles' || id === 'hypar' ? 'none' : 'broken');
    loaded.current = id;
  }, [model, id]);

  // the link keeps the pattern, the fold, the flips and the drawing
  useEffect(() => {
    if (!touched) return;
    const t = window.setTimeout(() => window.history.replaceState(null, '', encode({ id, fold: goal, flips, drawing })), 250);
    return () => window.clearTimeout(t);
  }, [id, goal, flips, drawing, touched]);

  const pick = (next: Id) => {
    touch(); setCopied(false); setFlips(new Set()); setCrease(-1); setPrint(false); stage.current?.setPrint(false); setId(next);
    // a fresh sheet folds itself up on arrival
    setGoal(0.7); stage.current?.setGoal(0.7);
  };
  const unfold = () => {
    touch();
    const on = !print, f = on ? 0 : 0.7;
    setPrint(on); setGoal(f);
    stage.current?.setPrint(on); stage.current?.setGoal(f);
    stage.current?.highlight(-1);
    paper.current?.flap(1);
  };
  const copy = () => {
    touch();
    const hash = encode({ id, fold: goal, flips, drawing });
    window.history.replaceState(null, '', hash);
    void navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true), () => {});
  };
  const title = `Crease, ${id === 'own' ? 'drawn by hand' : info.name}`;
  const file = `crease-${id}`;

  const keys = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowDown') fold(Math.max(0, Math.min(1, goal + (k === 'ArrowUp' ? 0.05 : -0.05))));
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { touch(); stage.current?.turn(k === 'ArrowLeft' ? -0.12 : 0.12); }
    else if (k === '[' || k === ']') {
      touch();
      const n = model.creases.length;
      if (!n) return;
      const next = (crease + (k === ']' ? 1 : n - 1) + (crease < 0 && k === '[' ? 1 : 0)) % n;
      setCrease(next); stage.current?.highlight(model.creases[next]);
    } else if ((k === 'f' || k === 'Enter') && crease >= 0 && !print) {
      flipCrease(model.creases[crease]);
      const edge = model.creases[crease];
      window.setTimeout(() => stage.current?.highlight(edge), 0);
    } else if (k === 'u') unfold();
    else return;
    e.preventDefault();
  };

  return (
    <div className={`cr ${gothic.className}${print ? ' printing' : ''}${id === 'own' ? ' drawing' : ''}`}>
      <style>{`[data-slug="crease"]{--room-font:${gothic.style.fontFamily};--display:${antique.style.fontFamily}}`}</style>
      <header>
        <h2>Crease</h2>
        <p>{print ? 'The same sheet, flat. Solid lines are mountains, dashed are valleys.' : 'Take hold of the paper and pull. Tap a crease to turn it over.'}</p>
      </header>

      <div className="cr-table">
        <canvas
          ref={gl} tabIndex={0} onKeyDown={keys} role="application"
          aria-label={`A sheet creased as ${info.name}, ${print ? 'unfolded flat' : `${Math.round(goal * 100)}% folded`}. Up and down fold it, left and right turn it, square brackets choose a crease, F turns it over, U unfolds.`}
        />
        <canvas ref={over} className="over" aria-hidden="true" />
        {failed && <p className="failed">This room draws with WebGL, which this browser has switched off.</p>}
      </div>

      <nav aria-label="Crease patterns">
        {PATTERNS.map((p) => <button key={p.id} type="button" aria-pressed={p.id === id} onClick={() => pick(p.id)}>{p.name}</button>)}
      </nav>

      <aside>
        {id === 'own' && !print && <Grid drawing={drawing} onDraw={(d) => { touch(); setCopied(false); setDrawing(d); }} />}
        <p className="fact" key={id}>{info.fact} {info.source && <a href={info.source[1]} target="_blank" rel="noreferrer">Source: {info.source[0]}</a>}</p>
      </aside>

      <div className="controls">
        <p className="cr-status" role="status">
          {broken > 0 && !print ? <>{broken === 1 ? 'One point' : `${broken} points`} cannot lie flat now. {flips.size > 0 && <button type="button" onClick={() => { touch(); setFlips(new Set()); }}>Turn them back</button>}</>
            : crease >= 0 && !print ? `Crease ${crease + 1} of ${model.creases.length}, ${model.edges[model.creases[crease]]?.kind === 'M' ? 'mountain' : 'valley'}.` : ''}
        </p>
        {!print && (
          <label className="fold">
            <span>Fold</span>
            <input type="range" min={0} max={100} value={Math.round(goal * 100)} onChange={(e) => fold(Number(e.target.value) / 100)} />
            <output>{Math.round(goal * 100)}%</output>
          </label>
        )}
        <div className="cr-row">
          <button type="button" className="main" onClick={unfold}>{print ? 'Fold it again' : 'Unfold'}</button>
          {print && <button type="button" onClick={() => savePng(model, title, file, stage.current?.wear)}>Save PNG</button>}
          {print && <button type="button" onClick={() => saveSvg(model, title, file, stage.current?.wear)}>Save SVG</button>}
          <button type="button" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>
          <button type="button" aria-pressed={sound} onClick={() => { const on = !sound; setSound(on); soundOn.current = on; if (on) paper.current?.wake(); else paper.current?.mute(); }}>{sound ? 'Sound on' : 'Sound off'}</button>
          <button type="button" aria-expanded={about} onClick={() => setAbout(!about)}>How it works</button>
          <label className="light">
            <span>Light</span>
            <input type="range" min={-100} max={100} value={Math.round(light * 100)} onChange={(e) => { const v = Number(e.target.value) / 100; setLight(v); stage.current?.setLight(v); }} />
          </label>
        </div>
      </div>

      {about && (
        <div className="about" role="dialog" aria-label="How it works">
          <p>Every edge of the triangles is a stiff bar. Every crease is a small spring that wants to turn, and every face a spring that wants to stay flat. On Miura-ori each crease gets the angle rigid panels would take. The method is from <a href="https://erikdemaine.org/papers/OrigamiSimulator_Origami7/paper.pdf" target="_blank" rel="noreferrer">Ghassaei, Demaine and Gershenfeld (2018)</a>. It is simplified: the paper has no thickness and can pass through itself, so folding stops short of flat. Creases whiten as you work them, and the print remembers.{reduced ? ' With reduced motion the sheet jumps between states.' : ''}</p>
          <button type="button" onClick={() => setAbout(false)}>Close</button>
        </div>
      )}
    </div>
  );
}

const S = 320, PAD = 16, CELL = (S - PAD * 2) / GRID;
const px = ([x, y]: P): [number, number] => [PAD + ((x + 1) / 2) * GRID * CELL, S - PAD - ((y + 1) / 2) * GRID * CELL];

/** The drawing board: two taps make a crease, a tap on a crease changes it. */
function Grid({ drawing, onDraw }: { drawing: Drawing; onDraw: (d: Drawing) => void }) {
  const [pen, setPen] = useState<'M' | 'V'>('M');
  const [from, setFrom] = useState<[number, number] | null>(null);
  const [cursor, setCursor] = useState<[number, number]>([4, 4]);
  const [keyboard, setKeyboard] = useState(false);
  const [mesh] = useState<Model>(() => build('own'));
  const marks = useMemo(() => checks(build('own', new Set(), drawing)), [drawing]);

  const point = (i: number, j: number) => {
    if (!from) return setFrom([i, j]);
    const edges = lineEdges(mesh, gridPoint(...from), gridPoint(i, j));
    if (!edges.length) return setFrom(from[0] === i && from[1] === j ? null : [i, j]);
    const d = new Map(drawing), erase = edges.every((e) => d.get(e) === pen);
    for (const e of edges) if (erase) d.delete(e); else d.set(e, pen);
    setFrom(null); onDraw(d);
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * S, y = ((e.clientY - r.top) / r.height) * S;
    const i = Math.max(0, Math.min(GRID, Math.round((x - PAD) / CELL))), j = Math.max(0, Math.min(GRID, Math.round((S - PAD - y) / CELL)));
    setKeyboard(false); setCursor([i, j]);
    const [gx, gy] = px(gridPoint(i, j));
    if (Math.hypot(x - gx, y - gy) < CELL * 0.36) return point(i, j);
    // otherwise the nearest crease under the finger goes mountain, valley, gone
    let best = -1, near = CELL * 0.3;
    for (const k of drawing.keys()) {
      const a = px(mesh.nodes[mesh.edges[k].a]), b = px(mesh.nodes[mesh.edges[k].b]);
      const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)));
      const d = Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1]));
      if (d < near) { near = d; best = k; }
    }
    if (best < 0) return point(i, j);
    const d = new Map(drawing);
    if (d.get(best) === 'M') d.set(best, 'V'); else d.delete(best);
    onDraw(d);
  };

  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (step) setCursor(([i, j]) => [Math.max(0, Math.min(GRID, i + step[0])), Math.max(0, Math.min(GRID, j + step[1]))]);
    else if (e.key === 'Enter' || e.key === ' ') point(...cursor);
    else if (e.key === 'Escape') setFrom(null);
    else return;
    setKeyboard(true); e.preventDefault();
  };

  return (
    <div className="board">
      <div className="pens" role="group" aria-label="Pen">
        <button type="button" aria-pressed={pen === 'M'} onClick={() => setPen('M')}><i className="m" />Mountain</button>
        <button type="button" aria-pressed={pen === 'V'} onClick={() => setPen('V')}><i className="v" />Valley</button>
        <button type="button" onClick={() => { setFrom(null); onDraw(new Map()); }}>Clear</button>
      </div>
      <svg viewBox={`0 0 ${S} ${S}`} tabIndex={0} role="application" onPointerDown={down} onKeyDown={keys}
        aria-label={`Drawing grid. Arrows move, Enter marks the two ends of a crease. Now at column ${cursor[0] + 1}, row ${cursor[1] + 1}. ${marks.filter((m) => !(m.maekawa && m.kawasaki)).length} points break a rule.`}>
        <rect x={PAD} y={PAD} width={S - PAD * 2} height={S - PAD * 2} fill="#FBF1EA" />
        {Array.from({ length: (GRID + 1) ** 2 }, (_, k) => { const [x, y] = px(gridPoint(k % (GRID + 1), Math.floor(k / (GRID + 1)))); return <circle key={k} cx={x} cy={y} r="1.6" fill="#3A0F1E" />; })}
        {[...drawing].map(([k, t]) => { const a = px(mesh.nodes[mesh.edges[k].a]), b = px(mesh.nodes[mesh.edges[k].b]); return <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={t === 'M' ? '#1F3FC4' : '#3A0F1E'} strokeWidth="3.5" strokeDasharray={t === 'V' ? '6 4' : undefined} />; })}
        {marks.map((m) => {
          const [x, y] = px(mesh.nodes[m.node]), ok = m.maekawa && m.kawasaki;
          return ok ? <circle key={m.node} cx={x} cy={y} r="4" fill="#F7B5A8" stroke="#3A0F1E" />
            : <g key={m.node}><circle cx={x} cy={y} r="9" fill="none" stroke="#3A0F1E" strokeWidth="2" /><text x={x + 9} y={y - 7} fontSize="14" fontWeight="700" fill="#3A0F1E" stroke="#FBF1EA" strokeWidth="3" paintOrder="stroke">{!m.maekawa && !m.kawasaki ? 'MK' : m.maekawa ? 'K' : 'M'}</text></g>;
        })}
        {from && <circle cx={px(gridPoint(...from))[0]} cy={px(gridPoint(...from))[1]} r="8" fill={pen === 'M' ? '#1F3FC4' : '#3A0F1E'} />}
        {keyboard && <rect x={px(gridPoint(...cursor))[0] - 9} y={px(gridPoint(...cursor))[1] - 9} width="18" height="18" fill="none" stroke="#1F3FC4" strokeWidth="2.5" />}
      </svg>
      <p className="key">A ringed M breaks Maekawa’s rule, K breaks Kawasaki’s.</p>
    </div>
  );
}
