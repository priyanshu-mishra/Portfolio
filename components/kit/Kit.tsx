'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { live } from '@/components/stage/bridge';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { PANELS, SHELF, USED, type Tool } from '@/content/kit';
import { sharp } from './optics';
import type { Kit as Scene } from './scene';
import './kit.css';

const metres = (d: number) => (d > 90 ? '∞' : d >= 1 ? `${d.toFixed(1)} m` : `${Math.round(d * 100)} cm`);
const depth = (a: number, b: number) => (b === Infinity ? `${metres(a)} to ∞` : b - a < 0.1 ? `${((b - a) * 1000).toFixed(b - a < 0.01 ? 1 : 0)} mm` : `${Math.round((b - a) * 100)} cm`);
const LONGEST = 1 / 0.3; // the ring runs from 30 cm to infinity, evenly in 1 / distance, as a focus ring roughly does

/** The kit: a list of devices and tools in plain text, and behind it the same desk seen through a lens (scene.ts). */
export function Kit({ log }: { log: string[] }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), ring = useRef<HTMLInputElement>(null), read = useRef<HTMLParagraphElement>(null), scene = useRef<Scene | null>(null), held = useRef(false);
  const [lens, setLens] = useState<'prime' | 'zoom'>('prime'), [tool, setTool] = useState<Tool | null>(null), [ready, setReady] = useState(false);

  useEffect(() => {
    const el = root.current, c = canvas.current;
    if (!el || !c) return;
    let dead = false, asked = false; const panels = [...el.querySelectorAll<HTMLElement>('.kit-panel')];
    const where = () => { // which panel is in the middle of the screen, with the part of the way to the next
      const box = el.getBoundingClientRect(), covered = box.top <= 0 && box.bottom >= innerHeight; if (live.hold !== covered && scene.current) live.hold = covered;
      // on a phone the picture sits above the text, so a stop starts with its panel
      const upright = innerWidth <= 1000, mid = upright ? innerHeight * 0.1 : innerHeight * 0.5, c2 = panels.map((p) => { const r = p.getBoundingClientRect(); return upright ? r.top : r.top + r.height / 2; }); let i = c2.findLastIndex((y) => y <= mid);
      if (i < 0) i = 0; const d = i + 1 < c2.length ? (mid - c2[i]) / (c2[i + 1] - c2[i]) : 0; scene.current?.go(i + Math.max(0, d));
    };
    const start = async () => {
      if (asked) return; asked = true;
      try {
        const { createKit } = await import('./scene'); if (dead) return;
        scene.current = createKit(c, log, {
          pick: (name) => setTool(SHELF.flatMap((r) => r.tools).find((t) => t.name === name) ?? null),
          read: ({ focus, f, n }) => {
            const [a, b] = sharp({ f, n, near: 0 }, focus);
            if (read.current) read.current.textContent = `${Math.round(f * 1000)} mm, f/${n.toFixed(1)}. Focus ${metres(focus)}. Sharp: ${depth(a, b)}`;
            if (ring.current && !held.current) { const v = 1 - Math.min(1, 1 / focus / LONGEST); ring.current.value = String(v); ring.current.style.setProperty('--v', String(v)); }
          },
        }, reducedMotion());
        setReady(true); where();
      } catch (e) { console.warn('The desk needs WebGL 2; the list works without it.', e); }
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void start(); }, { rootMargin: '120% 0px' }); io.observe(el);
    const again = () => { scene.current?.dispose(); scene.current = null; asked = false; void start(); };
    addEventListener('scroll', where, { passive: true }); addEventListener(MOTION_CHANGE, again);
    return () => { dead = true; io.disconnect(); removeEventListener('scroll', where); removeEventListener(MOTION_CHANGE, again); scene.current?.dispose(); scene.current = null; live.hold = false; };
  }, [log]);
  useEffect(() => { scene.current?.lens(lens); }, [lens, ready]);
  useEffect(() => { scene.current?.pick(tool?.name ?? null); }, [tool, ready]);

  return (
    <section id="kit" ref={root} data-world="kit" aria-label="My kit">
      <div className="kit-back"><div className="kit-view"><canvas ref={canvas} aria-hidden="true" data-on={ready || undefined} /></div></div>
      {PANELS.map((p, i) => (
        <div className="kit-panel" key={p.title}><div>
          {i ? <h3>{p.title}</h3> : <h2 className="d">{p.title}</h2>}
          <p className="lede">{p.lede}</p>
          {p.things && <dl>{p.things.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{t.text}</dd></div>)}</dl>}
          {p.rows?.map((r) => (
            <div className="kit-row" key={r} style={{ '--c': SHELF[r].color } as React.CSSProperties}>
              <h4>{SHELF[r].title}</h4>
              <ul>{SHELF[r].tools.map((t) => <li key={t.name}><button type="button" aria-pressed={tool?.name === t.name} onClick={() => setTool(tool?.name === t.name ? null : t)}>{t.name}</button></li>)}</ul>
              <p aria-live="polite">{tool && SHELF[r].tools.includes(tool) && <>{tool.for}. Used in {tool.at.map((u, k) => <span key={u}>{k > 0 && (k === tool.at.length - 1 ? ' and ' : ', ')}<Link href={USED[u][1]}>{USED[u][0]}</Link></span>)}.</>}</p>
            </div>
          ))}
        </div></div>
      ))}
      <div className="kit-lens" hidden={!ready}>
        <p ref={read} className="mono" />
        <label className="kit-ring"><span>Focus</span><input ref={ring} type="range" min={0} max={0.9999} step={0.0001} defaultValue={0.5} aria-valuetext="Focus distance"
          onPointerDown={() => { held.current = true; }} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}
          onInput={(e) => { const v = Number(e.currentTarget.value), d = 1 / ((1 - v) * LONGEST); e.currentTarget.style.setProperty('--v', String(v)); e.currentTarget.setAttribute('aria-valuetext', metres(d)); scene.current?.focus(d); }} /></label>
        <fieldset aria-label="Lens">{([['prime', '50mm f/1.8'], ['zoom', '24–105mm f/4']] as const).map(([k, t]) => <label key={k}><input type="radio" name="kit-lens" checked={lens === k} onChange={() => setLens(k)} />{t}</label>)}</fieldset>
      </div>
    </section>
  );
}
