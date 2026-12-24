'use client';

import { useEffect, useRef } from 'react';
import { live, on, setIntroPhase, type IntroPhase } from '@/components/stage/bridge';
import { MOTION_CHANGE } from '@/lib/prefs';
import './intro.css';

const SEEN = 'intro:seen';

/**
 * Runs during HTML parsing, before first paint. Marks the overlay as playing only on `/`, only on the
 * first visit of the session, and never under reduced motion (OS setting or the palette's override).
 * Without JavaScript the overlay stays display: none and the page is simply there.
 */
const BOOT = `(function(){try{var s=document.currentScript,el=s&&s.previousElementSibling;if(!el||location.pathname!=='${process.env.NEXT_PUBLIC_BASE}/'||location.hash)return;var ss=window.sessionStorage;if(ss.getItem('${SEEN}'))return;var m=ss.getItem('motion');if(m==='reduce')return;if(m!=='full'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;el.setAttribute('data-play','');ss.setItem('${SEEN}','1');
var c=el.querySelector('canvas'),x=c.getContext('2d'),d=Math.min(devicePixelRatio||1,2),W=c.width=innerWidth*d,H=c.height=innerHeight*d,S=[],t0=performance.now(),i;
for(i=0;i<900;i++)S.push([(Math.random()*2-1)*15*Math.max(W/H,1),(Math.random()*2-1)*15,Math.random()*46,Math.random()]);
(function f(n){if(el.hasAttribute('data-done')||el.dataset.phase&&n-(f.p=f.p||n)>500){c.width=0;return}
var t=(n-t0)/1000,v=t*1.9;x.clearRect(0,0,W,H);for(var i=0;i<S.length;i++){var s=S[i],z=46-((46-s[2]+v)%46);if(z<.4)continue;var k=H/2/.344/z,X=W/2+s[0]*k,Y=H/2+s[1]*k;if(X<0||X>W||Y<0||Y>H)continue;
x.globalAlpha=Math.min(1,(46-z)/12)*Math.min(1,t*2)*(.25+.75*Math.pow(s[3],4));x.fillStyle=s[3]<.5?'#B4CBFF':s[3]>.92?'#FFC48A':'#FFF';x.beginPath();x.arc(X,Y,Math.max(.55*d,Math.min(4*d,7*d*(.4+s[3])/z)),0,7);x.fill()}
requestAnimationFrame(f)})(t0)}catch(e){}})()`;

/** How long the overlay waits for the stage before it simply fades (ms since navigation start). */
const STAGE_BUDGET = 6000;

function markDone() {
  document.documentElement.dataset.intro = 'done';
  window.dispatchEvent(new Event('intro:reveal'));
  window.dispatchEvent(new Event('intro:done'));
}

/**
 * The opening sequence overlay. A small star flight (in BOOT, plain canvas) runs from the first paint while the
 * stage loads. The stage (components/stage/engine.ts, sky.ts, network.ts) then takes over the same flight,
 * reaches the network and opens it into the white page; some of the dots land on the page's own heading
 * (#about .hero-name), which fades in under them, and the rest of the page rises.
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

    // no stage in time (no WebGL2, slow network, slow device): the night just lifts
    later(() => { if (live.intro.phase === 'wait') setIntroPhase('fallback'); }, Math.max(0, STAGE_BUDGET - performance.now()));
    // the stage stalled mid-sequence (e.g. hidden tab): never hold the page back
    later(() => { const p = live.intro.phase; if (p !== 'land' && p !== 'settle' && p !== 'fallback') skip(); }, Math.max(9500, 15000 - performance.now()));
    later(finish, Math.max(11500, 17000 - performance.now()));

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
        <div className="intro-bg"><canvas className="intro-stars" suppressHydrationWarning /></div>
        <div className="intro-fg">
          <p className="intro-skip">Click or press any key to skip</p>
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
