'use client';

import { useEffect, useRef } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { live, verb } from '@/components/stage/bridge';
import { ROLES } from './roles';


const HOLD = 2600;       // ms a phrase rests before the next roll starts
const ROLL = 700;        // ms per character
const STAGGER = 22;      // ms between characters
const EASE = 'cubic-bezier(.16,1,.3,1)'; // expo-out
const FALLBACK = 4000;   // start anyway if no intro announces itself
const SHIFT = '-1.5em';  // incoming glyph waits 1.5em below (.rr-in), outside the clip
const ZW = '\u200b';    // keeps an emptied cell on the baseline

/** One glyph cell per character, grouped into non-breaking words so the phrase wraps only at spaces. */
function Phrase({ text }: { text: string }) {
  return text.split(' ').map((word, w, all) => (
    <span key={w} className="rr-w">
      {[...word].map((ch, i) => <span key={i} className="rr-c"><span className="rr-g">{ch}</span></span>)}
      {w < all.length - 1 && <span className="rr-c rr-sp"><span className="rr-g">{' '}</span></span>}
    </span>
  ));
}

/**
 * The second line of the hero: a slot roll through the roles. Each character sits in a clipped cell;
 * the outgoing glyph rises out while the incoming one rises in, staggered, and each cell's width eases
 * from the old glyph to the new so the line never jumps. Driven imperatively (Web Animations), so React
 * never re-renders while it runs. Reduced motion: the first role stays put.
 */
export function RoleRotator() {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let idx = 0;
    let timer = 0;
    let started = false;
    let rolling = false;
    let onScreen = true;
    let alive = true;
    const hero = el.closest('section') ?? el;

    const can = () => alive && started && onScreen && !document.hidden && !reducedMotion();

    /** Splits a phrase into words, each keeping its trailing space, so cells map word to word. */
    const words = (t: string) => t.split(' ').map((w, i, all) => [...w, ...(i < all.length - 1 ? [' '] : [])]);
    const glyph = (ch: string, extra = '') => {
      const g = document.createElement('span');
      g.className = `rr-g${extra}`;
      g.textContent = ch;
      return g;
    };

    /**
     * Rebuilds the line with each cell holding [outgoing, incoming], matched word to word so a glyph
     * rolls out where it stood; returns the running animations.
     */
    const roll = (from: string, to: string) => {
      const oldW = [...el.querySelectorAll<HTMLElement>('.rr-w')].map((g) =>
        [...g.querySelectorAll<HTMLElement>('.rr-c')].map((c) => c.getBoundingClientRect().width));
      const a = words(from), b = words(to);
      el.textContent = '';
      const cells: { cell: HTMLElement; w0: number }[] = [];
      for (let w = 0; w < Math.max(a.length, b.length); w++) {
        const group = document.createElement('span');
        group.className = 'rr-w';
        const ow = a[w] ?? [], nw = b[w] ?? [];
        for (let i = 0; i < Math.max(ow.length, nw.length); i++) {
          const cell = document.createElement('span');
          cell.className = nw[i] === ' ' ? 'rr-c rr-sp' : 'rr-c';
          cell.append(glyph(ow[i] ?? ZW), glyph(nw[i] ?? '', ' rr-in'));
          group.append(cell);
          cells.push({ cell, w0: oldW[w]?.[i] ?? 0 });
        }
        el.append(group);
      }
      const anims: Animation[] = [];
      cells.forEach(({ cell, w0 }, i) => {
        const inc = cell.querySelector<HTMLElement>('.rr-in')!;
        const w1 = inc.textContent ? inc.getBoundingClientRect().width : 0;
        const opts: KeyframeAnimationOptions = { duration: ROLL, delay: i * STAGGER, easing: EASE, fill: 'both' };
        anims.push(cell.animate([{ width: `${w0}px` }, { width: `${w1}px` }], opts));
        cell.querySelectorAll<HTMLElement>('.rr-g').forEach((g) => {
          anims.push(g.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${SHIFT})` }], opts));
        });
      });
      return anims;
    };

    const settle = (text: string) => {
      el.textContent = '';
      words(text).forEach((chars) => {
        const group = document.createElement('span');
        group.className = 'rr-w';
        chars.forEach((ch) => {
          const cell = document.createElement('span');
          cell.className = ch === ' ' ? 'rr-c rr-sp' : 'rr-c';
          cell.append(glyph(ch));
          group.append(cell);
        });
        el.append(group);
      });
    };

    // If any role needs two lines at this width, every role takes two (one word per line), so the
    // hero keeps one shape while it rotates; otherwise each stays on one line.
    const reserve = () => {
      const probe = el.cloneNode(false) as HTMLElement;
      probe.removeAttribute('data-role');
      probe.classList.remove('stack');
      Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', left: '0', top: '0', width: `${el.offsetWidth}px`, minHeight: '0' });
      el.parentElement!.append(probe);
      probe.textContent = 'M';
      const line = probe.getBoundingClientRect().height;
      let max = 0;
      for (const r of ROLES) {
        probe.textContent = r;
        max = Math.max(max, probe.getBoundingClientRect().height);
      }
      probe.remove();
      el.classList.toggle('stack', max > line * 1.5);
    };
    let lastW = -1;
    const ro = new ResizeObserver(() => { if (el.offsetWidth !== lastW) { lastW = el.offsetWidth; reserve(); } });
    ro.observe(el.closest('h1') ?? el);
    document.fonts?.ready.then(() => { if (alive) reserve(); });

    const next = async () => {
      timer = 0;
      if (!can() || rolling) return;
      rolling = true;
      const from: string = ROLES[idx];
      idx = (idx + 1) % ROLES.length;
      const to: string = ROLES[idx];
      el.dataset.role = String(idx);
      if (live.mode === 'hub' && live.shotsMode !== 'legacy') {
        verb('splash', { strength: 0.42, duration: 0.75 });
      }
      const anims = roll(from, to);
      try { await Promise.all(anims.map((a) => a.finished)); } catch { /* cancelled */ }
      if (!alive) return;
      anims.forEach((a) => a.cancel());
      settle(to);
      rolling = false;
      schedule();
    };

    const schedule = () => {
      if (timer || rolling || !can()) return;
      timer = window.setTimeout(next, HOLD);
    };
    const halt = () => { if (timer) { clearTimeout(timer); timer = 0; } };

    const refresh = () => { if (can()) schedule(); else halt(); };

    const start = () => {
      if (started) return;
      started = true;
      refresh();
    };

    // Begin once the intro finishes, or after a fallback if there is no intro.
    if (document.documentElement.dataset.intro === 'done') start();
    const onIntro = () => start();
    window.addEventListener('intro:done', onIntro);
    const fallback = window.setTimeout(start, FALLBACK);

    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; refresh(); });
    io.observe(hero);
    const onVis = () => refresh();
    document.addEventListener('visibilitychange', onVis);
    const onMotion = () => {
      if (reducedMotion() && !rolling && idx !== 0) { idx = 0; el.dataset.role = '0'; settle(ROLES[0]); }
      refresh();
    };
    window.addEventListener(MOTION_CHANGE, onMotion);

    return () => {
      alive = false;
      halt();
      clearTimeout(fallback);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('intro:done', onIntro);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener(MOTION_CHANGE, onMotion);
    };
  }, []);

  return (
    <span ref={root} className="roles" data-role="0">
      <Phrase text={ROLES[0]} />
    </span>
  );
}
