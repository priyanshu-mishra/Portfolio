'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { GLIMPSES } from '@/content/hero';
import { live, verb } from '@/components/stage/bridge';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { NetworkMap } from './NetworkMap';
import { RoleRotator } from './RoleRotator';

const DWELL = 5200;
/** The network is the hero, so the walk rests on it much longer. */
const dwell = (k: number) => (GLIMPSES[k].form === 'network' ? 14000 : DWELL);

/**
 * The hero's index of interests. Pointing at a word reshapes the particles, rolls the role under the name and
 * swaps the caption and its link. Left alone it walks through them; any choice, or the pause button, stops it.
 */
export function Glimpses({ children }: { children: React.ReactNode }) {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const g = GLIMPSES[i];

  useEffect(() => { live.heroForm = GLIMPSES[i].form; }, [i]);
  useEffect(() => () => { live.heroForm = 'network'; }, []);

  // phones: the row scrolls sideways, so it follows the word that is on
  useEffect(() => {
    const ul = row.current, b = ul?.children[i] as HTMLElement | undefined;
    if (ul && b && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: b.offsetLeft - ul.offsetLeft - 20, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [i]);

  // the walk starts once the opening is over
  useEffect(() => {
    const go = () => { setReady(true); if (!reducedMotion()) setAuto(true); };
    const stop = () => { if (reducedMotion()) setAuto(false); };
    window.addEventListener('intro:done', go); window.addEventListener(MOTION_CHANGE, stop);
    const t = window.setTimeout(go, document.documentElement.dataset.intro === 'done' ? 0 : 14500);
    return () => { window.removeEventListener('intro:done', go); window.removeEventListener(MOTION_CHANGE, stop); window.clearTimeout(t); };
  }, []);

  // one step at a time, only while the hero is on screen and the tab is visible
  useEffect(() => {
    if (!auto) return;
    const t = window.setInterval(() => {
      const r = root.current?.getBoundingClientRect();
      if (document.hidden || !r || r.bottom < window.innerHeight * 0.4) return;
      setI((k) => (k + 1) % GLIMPSES.length);
    }, dwell(i));
    return () => window.clearInterval(t);
  }, [auto, i]);

  const pick = (k: number) => { setAuto(false); if (k !== i) { setI(k); verb('splash', { strength: 0.3, duration: 0.7 }); } };

  return (
    <div ref={root} className="hero">
      <div className="col">
        <h1 className="d rv">
          <span className="sr-only">{`Priyanshu Mishra: ${GLIMPSES.map((x) => x.role.replace(/\.$/, '')).join(', ')}.`}</span>
          <span aria-hidden="true">
            <span className="hero-name">Priyanshu Mishra</span>
            <RoleRotator role={g.role} />
          </span>
        </h1>
        {children}
      </div>
      <div className="glimpses rv">
        <p className="glimpse" aria-live={auto ? 'off' : 'polite'}>
          <span key={i} className="glimpse-in">{g.line} {g.href.startsWith('#') ? <a href={g.href}>{g.link}</a> : <Link href={g.href}>{g.link}</Link>}</span>
          <span id="form-note" className="mono" aria-hidden="true" />
        </p>
        <div className="glimpse-row">
          <ul ref={row} aria-label="Interests: each one reshapes the particles">
            {GLIMPSES.map((x, k) => (
              <li key={x.label}>
                <button type="button" aria-pressed={k === i} data-run={auto && k === i ? '' : undefined} style={{ '--dwell': `${dwell(k)}ms` } as React.CSSProperties}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse' && ready) pick(k); }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) pick(k); }} onClick={() => pick(k)}>
                  {x.label}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="glimpse-auto" onClick={() => setAuto((a) => !a)}>{auto ? 'Pause' : 'Play'}<span className="sr-only"> the walk through interests</span></button>
        </div>
      </div>
      <NetworkMap on={g.form === 'network'} onUse={() => setAuto(false)} />
    </div>
  );
}
