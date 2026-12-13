'use client';

import { useEffect, useRef } from 'react';
import { live, on, setIntroPhase, type IntroPhase } from '@/components/stage/bridge';
import { MOTION_CHANGE } from '@/lib/prefs';
import { site } from '@/content/site';
import './intro.css';

const SEEN = 'intro:seen';

/**
 * Runs during HTML parsing, before first paint. Marks the overlay as playing only on `/`, only on the
 * first visit of the session, and never under reduced motion (OS setting or the palette's override).
 * Without JavaScript the overlay stays display: none and the page is simply there.
 */
const BOOT = `(function(){try{var s=document.currentScript,el=s&&s.previousElementSibling;if(!el||location.pathname!=='/'||location.hash)return;var ss=window.sessionStorage;if(ss.getItem('${SEEN}'))return;var m=ss.getItem('motion');if(m==='reduce')return;if(m!=='full'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;el.setAttribute('data-play','');ss.setItem('${SEEN}','1')}catch(e){}})()`;

/** How long the overlay waits for the stage before it simply fades (ms since navigation start). */
const STAGE_BUDGET = 2200;

function markDone() {
  document.documentElement.dataset.intro = 'done';
  window.dispatchEvent(new Event('intro:reveal'));
  window.dispatchEvent(new Event('intro:done'));
}

/**
 * The opening sequence overlay: the name in SVG, centred, with a hairline that fills while the stage
 * loads. The stage (components/stage/engine.ts) then gathers its particles into the name on top of
 * the SVG, holds, and flies the name onto the page's own heading (#about .hero-name) as the camera
 * pulls back to the About pose; the heading fades in under the particles, they release into the
 * body, and the rest of the page rises in.
 * Mount once, as the first child of <body>. Decorative: aria-hidden; the real h1 stays in the page.
 */
export function Intro() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!el.hasAttribute('data-play') || el.hasAttribute('data-done') || live.intro.phase === 'done') {
      if (el.hasAttribute('data-play')) el.setAttribute('data-done', '');
      markDone();
      return;
    }

    let finished = false, revealed = false;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)); };
    const reveal = () => { if (!revealed) { revealed = true; window.dispatchEvent(new Event('intro:reveal')); } };

    const finish = () => {
      if (finished) return;
      finished = true;
      el.setAttribute('data-done', '');
      if (live.intro.phase !== 'done') setIntroPhase('done');
      revealed = true;
      markDone();
      teardown();
    };
    const skip = () => finish();

    const apply = (ph: IntroPhase) => {
      if (finished) return;
      if (ph === 'gather' || ph === 'hold') el.dataset.phase = 'gather';
      else if (ph === 'fly') el.dataset.phase = 'fly';
      else if (ph === 'land') el.dataset.phase = 'land';
      else if (ph === 'settle') { el.dataset.phase = 'settle'; reveal(); }
      else if (ph === 'fallback') { el.dataset.phase = 'fallback'; reveal(); later(finish, 800); }
      else if (ph === 'done') finish();
    };

    const off = on('intro', apply);
    if (live.intro.phase === 'off') setIntroPhase('wait');
    else apply(live.intro.phase);

    // no stage in time (no WebGL2, slow network, slow device): the SVG name just fades
    later(() => { if (live.intro.phase === 'wait') setIntroPhase('fallback'); }, Math.max(0, STAGE_BUDGET - performance.now()));
    // the stage stalled mid-sequence (e.g. hidden tab): never hold the page back
    later(() => { const p = live.intro.phase; if (p !== 'land' && p !== 'settle' && p !== 'fallback') skip(); }, Math.max(1500, 5500 - performance.now()));
    later(finish, Math.max(3000, 8000 - performance.now()));

    // any click, key or wheel skips to the end state; so does a resize (the samples would be stale)
    const w0 = window.innerWidth, h0 = window.innerHeight;
    const onResize = () => { if (Math.abs(window.innerWidth - w0) > 2 || Math.abs(window.innerHeight - h0) > 140) skip(); };
    const opts = { passive: true } as const;
    window.addEventListener('pointerdown', skip, opts);
    window.addEventListener('keydown', skip);
    window.addEventListener('wheel', skip, opts);
    window.addEventListener('touchstart', skip, opts);
    window.addEventListener('resize', onResize);
    window.addEventListener(MOTION_CHANGE, skip);

    function teardown() {
      off();
      timers.forEach((t) => window.clearTimeout(t));
      timers.length = 0;
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('wheel', skip);
      window.removeEventListener('touchstart', skip);
      window.removeEventListener('resize', onResize);
      window.removeEventListener(MOTION_CHANGE, skip);
    }
    return teardown;
  }, []);

  return (
    <>
      <div ref={ref} className="intro" aria-hidden="true" suppressHydrationWarning>
        <div className="intro-bg" />
        <div className="intro-fg">
          <svg className="intro-name" focusable="false">
            <text id="intro-name" x="50%" y="50%" dy=".32em" textAnchor="middle">{site.name}</text>
          </svg>
          <svg className="intro-rule" viewBox="0 0 100 2" preserveAspectRatio="none" focusable="false">
            <line className="track" x1="0" y1="1" x2="100" y2="1" vectorEffect="non-scaling-stroke" />
            <line className="fill" x1="0" y1="1" x2="100" y2="1" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>
      <script
        type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: BOOT }}
      />
    </>
  );
}
