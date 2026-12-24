'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CLEF_PATH, staffStep } from './files';
import { clamp, noteName, type Note } from './music';

const LENGTHS = [0.5, 1, 1.5, 2, 3, 4];
const spoken = (d: number) => ({ 0.5: 'half a beat', 1: 'one beat', 1.5: 'a beat and a half', 2: 'two beats', 3: 'three beats', 4: 'four beats' })[d] ?? `${d} beats`;

/** Changes one note; the ones after it move along if it grew or shrank. */
export function edit(notes: Note[], i: number, what: { up?: number; longer?: number; drop?: boolean }): Note[] {
  const n = notes[i]; if (!n) return notes;
  if (what.drop) return notes.filter((_, j) => j !== i).map((x, j) => (j >= i ? { ...x, t: x.t - n.d } : x));
  const d = what.longer ? LENGTHS[clamp(LENGTHS.findIndex((l) => l >= n.d) + what.longer, 0, LENGTHS.length - 1)] : n.d;
  return notes.map((x, j) => (j === i ? { ...x, m: clamp(x.m + (what.up ?? 0), 55, 96), d } : j > i ? { ...x, t: x.t + d - n.d } : x));
}

/** The tune on a stave, a few beats to a line. Drag a note, or focus it and use the keys. */
export function Editor({ notes, sel, onSel, onChange, onHear }: { notes: Note[]; sel: number; onSel: (i: number) => void; onChange: (n: Note[]) => void; onHear: (m: number) => void }) {
  const box = useRef<HTMLDivElement>(null), drag = useRef<{ i: number; y: number; m: number; last: number } | null>(null);
  const [per, setPer] = useState(16);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setPer(e.contentRect.width < 560 ? 8 : 16)); ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const end = notes.length ? notes.at(-1)!.t + notes.at(-1)!.d : 0, lines = Math.max(1, Math.ceil(end / per - 1e-6));
  const U = per === 8 ? 40 : 56, W = 56 + per * U;
  const change = (i: number, what: Parameters<typeof edit>[2]) => { const next = edit(notes, i, what); onChange(next); if (next[i] && !what.drop && what.up) onHear(next[i].m); };
  const key = (e: KeyboardEvent, i: number) => {
    const k = e.key;
    if (k === 'ArrowUp') change(i, { up: 1 }); else if (k === 'ArrowDown') change(i, { up: -1 });
    else if (k === '+' || k === '=') change(i, { longer: 1 }); else if (k === '-') change(i, { longer: -1 });
    else if (k === 'Delete' || k === 'Backspace') { change(i, { drop: true }); onSel(Math.max(0, i - 1)); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { const to = clamp(i + (k === 'ArrowLeft' ? -1 : 1), 0, notes.length - 1); onSel(to); box.current?.querySelector<SVGGElement>(`[data-i="${to}"]`)?.focus(); }
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  const move = (e: PointerEvent<SVGGElement>) => {
    const d = drag.current; if (!d) return;
    const scale = W / (e.currentTarget.ownerSVGElement!.getBoundingClientRect().width || W), m = clamp(d.m + Math.round(((d.y - e.clientY) * scale) / 7), 55, 96);
    if (m !== d.last) { d.last = m; onChange(edit(notes, d.i, { up: m - notes[d.i].m })); onHear(m); }
  };
  return (
    <div ref={box} className="hum-staves">
      {Array.from({ length: lines }, (_, line) => (
        <svg key={line} viewBox={`0 0 ${W} 136`} role="group" aria-label={`Your tune, line ${line + 1} of ${lines}`}>
          {[40, 52, 64, 76, 88].map((y) => <line key={y} x1="0" x2={W} y1={y} y2={y} />)}
          <path className="clef" d={CLEF_PATH.treble} transform="translate(24 64) scale(1.5)" />
          {Array.from({ length: per / 4 }, (_, b) => <line key={b} x1={48 + (b + 1) * 4 * U} x2={48 + (b + 1) * 4 * U} y1="40" y2="88" />)}
          {notes.map((n, i) => {
            if (Math.floor(n.t / per + 1e-6) !== line) return null;
            const x = 66 + (n.t - line * per) * U, st = staffStep(n.m), y = 64 - (st.y - 6) * 6, up = y > 64;
            const ledgers = []; for (let l = 100; l <= y; l += 12) ledgers.push(l); for (let l = 28; l >= y; l -= 12) ledgers.push(l);
            const sx = up ? x + 7 : x - 7, sy = up ? y - 36 : y + 36;
            return (
              <g key={i} data-i={i} className="hum-note" data-on={i === sel || undefined} tabIndex={0} role="button" aria-label={`Note ${i + 1} of ${notes.length}: ${noteName(n.m)}, ${spoken(n.d)}. Up and down change pitch, plus and minus change length, delete removes it.`}
                onFocus={() => onSel(i)} onKeyDown={(e) => key(e, i)}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { i, y: e.clientY, m: n.m, last: n.m }; onSel(i); onHear(n.m); }}
                onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
                <rect x={x - 14} y={y - 22} width={Math.max(28, Math.min(48, n.d * U))} height="44" className="pad" />
                {ledgers.map((l) => <line key={l} x1={x - 12} x2={x + 12} y1={l} y2={l} />)}
                {st.sign && <text x={x - 20} y={y + 6}>{st.sign}</text>}
                <ellipse cx={x} cy={y} rx="7.5" ry="5.6" transform={`rotate(-18 ${x} ${y})`} className={n.d >= 2 ? 'open' : undefined} />
                {n.d < 4 && <path className="stem" d={`M${sx} ${y}V${sy}${n.d < 1 ? `q${up ? '3 11 11 17' : '3 -11 11 -17'}` : ''}`} />}
                {(n.d === 1.5 || n.d === 3) && <circle cx={x + 13} cy={y - 3} r="2.4" />}
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}
