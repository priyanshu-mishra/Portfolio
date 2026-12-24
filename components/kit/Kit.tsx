'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';
import { live } from '@/components/stage/bridge';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { PANELS, SHELF, USED, type Tool } from '@/content/kit';
import type { Kit as Scene } from './scene';
import './kit.css';

const features = () => import('./features').then((f) => f.default), EASE = [0.22, 1, 0.36, 1] as const, clamp = (v: number) => Math.min(1, Math.max(0, v));

/** A heading that comes into focus word by word, after Aceternity's text generate effect. */
function Words({ text }: { text: string }) {
  return <m.span initial="far" whileInView="near" viewport={{ once: true, amount: 0.6 }} transition={{ staggerChildren: 0.07 }}>
    {text.split(' ').map((w, i) => <span key={i}>{i > 0 && ' '}<m.span className="kit-word" variants={{ far: { opacity: 0.15, filter: 'blur(9px)' }, near: { opacity: 1, filter: 'blur(0px)', transition: { duration: 0.7, ease: EASE } } }}>{w}</m.span></span>)}
  </m.span>;
}

/** The kit: a list of devices and tools in plain text, and behind it the desk they are on (scene.ts). */
export function Kit({ log }: { log: string[] }) {
  const root = useRef<HTMLElement>(null), view = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null);
  const [tool, setTool] = useState<Tool | null>(null), [over, setOver] = useState<string | null>(null), [ready, setReady] = useState(false), [calm, setCalm] = useState(false);

  useEffect(() => {
    const el = root.current, c = canvas.current;
    if (!el || !c) return;
    let dead = false, asked = false; const panels = [...el.querySelectorAll<HTMLElement>('.kit-panel')];
    const where = () => {
      const box = el.getBoundingClientRect(), vh = innerHeight, arrive = clamp((0.8 * vh - box.top) / (1.15 * vh)), leave = clamp((1.2 * vh - box.bottom) / (0.95 * vh));
      scene.current?.dots(arrive, leave); view.current?.style.setProperty('--shade', String(Math.min(clamp((arrive - 0.6) / 0.4), 1 - clamp(leave / 0.3))));
      const covered = arrive > 0.74 && leave < 0.24; if (live.hold !== covered && scene.current) live.hold = covered; if (view.current) view.current.dataset.live = String(covered);
      // which panel is in the middle of the screen, with the part of the way to the next; on a phone the picture sits above the text, so a stop starts with its panel
      const upright = innerWidth <= 1000, mid = upright ? vh * 0.1 : vh * 0.5, c2 = panels.map((p) => { const r = p.getBoundingClientRect(); return upright ? r.top : r.top + r.height / 2; }); let i = c2.findLastIndex((y) => y <= mid);
      if (i < 0) i = 0; const d = i + 1 < c2.length ? (mid - c2[i]) / (c2[i + 1] - c2[i]) : 0; scene.current?.go(i + Math.max(0, d));
    };
    const start = async () => {
      if (asked) return; asked = true; setCalm(reducedMotion());
      try {
        const { createKit } = await import('./scene'); if (dead) return;
        // the dots take the colour of the text above the desk on their way in, and below it on their way out
        const made = await createKit(c, log, { pick: (name) => setTool(SHELF.flatMap((r) => r.tools).find((t) => t.name === name) ?? null), ink: [getComputedStyle(document.body).color, '#0E0E0E'] }, reducedMotion());
        if (dead) { made.dispose(); return; }
        scene.current = made; setReady(true); where();
      } catch (e) { console.warn('The desk needs WebGL 2; the list works without it.', e); }
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void start(); }, { rootMargin: '160% 0px' }); io.observe(el);
    const again = () => { scene.current?.dispose(); scene.current = null; asked = false; void start(); };
    addEventListener('scroll', where, { passive: true }); addEventListener('resize', where); addEventListener(MOTION_CHANGE, again);
    return () => { dead = true; io.disconnect(); removeEventListener('scroll', where); removeEventListener('resize', where); removeEventListener(MOTION_CHANGE, again); scene.current?.dispose(); scene.current = null; live.hold = false; };
  }, [log]);
  useEffect(() => { scene.current?.pick(over ?? tool?.name ?? null); }, [over, tool, ready]);

  return (
    <section id="kit" ref={root} data-world="kit" data-ready={ready || undefined} aria-label="My kit">
      <div className="kit-back"><div className="kit-view" ref={view}><canvas ref={canvas} aria-hidden="true" /></div></div>
      <LazyMotion features={features} strict><MotionConfig reducedMotion={calm ? 'always' : 'never'}>
        {PANELS.map((p, i) => (
          <div className="kit-panel" key={p.title}><div>
            {i ? <h3><Words text={p.title} /></h3> : <h2 className="d"><Words text={p.title} /></h2>}
            <p className="lede">{p.lede}</p>
            {p.things && <dl>{p.things.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{t.text}</dd></div>)}</dl>}
            {p.rows?.map((r) => {
              const row = SHELF[r], picked = tool && row.tools.includes(tool) ? tool : null, lit = row.tools.some((t) => t.name === over) ? over : picked?.name;
              return (
                <div className="kit-row" key={r} style={{ '--c': row.color, '--ink': r % 3 ? '#FFF4E6' : '#1B1008' } as React.CSSProperties} onPointerLeave={() => setOver(null)}>
                  <h4>{row.title}</h4>
                  <ul>{row.tools.map((t) => <li key={t.name}><button type="button" aria-pressed={picked === t} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(t.name); }} onClick={() => setTool(picked === t ? null : t)}>
                    {lit === t.name && <m.span className="kit-tab" layoutId={`tab-${r}`} transition={{ type: 'spring', duration: 0.4, bounce: 0.14 }} />}<span>{t.name}</span></button></li>)}</ul>
                  <div className="kit-use" aria-live="polite"><AnimatePresence mode="wait" initial={false}>{picked && <m.p key={picked.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                    {picked.for}. Used in {picked.at.map((u, k) => <span key={u}>{k > 0 && (k === picked.at.length - 1 ? ' and ' : ', ')}<Link href={USED[u][1]}>{USED[u][0]}</Link></span>)}.</m.p>}</AnimatePresence></div>
                </div>
              );
            })}
          </div></div>
        ))}
      </MotionConfig></LazyMotion>
    </section>
  );
}
