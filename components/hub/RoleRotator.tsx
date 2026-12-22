'use client';

import { useEffect, useRef } from 'react';
import { reducedMotion } from '@/lib/prefs';
import { GLIMPSES } from '@/content/hero';

const ROLL = 700;        // ms per character
const STAGGER = 22;      // ms between characters
const EASE = 'cubic-bezier(.16,1,.3,1)'; // expo-out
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
 * The second line of the hero: a slot roll from one role to the next. Each character sits in a clipped cell;
 * the outgoing glyph rises out while the incoming one rises in, staggered, and each cell's width eases
 * from the old glyph to the new so the line never jumps. Driven imperatively (Web Animations), so React
 * never re-renders while it runs. Reduced motion: the text simply changes.
 */
export function RoleRotator({ role }: { role: string }) {
  const root = useRef<HTMLSpanElement>(null);
  const show = useRef<((text: string) => Promise<void>) | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let shown = GLIMPSES[0].role, wanted = shown;
    let rolling = false, alive = true;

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
      probe.classList.remove('stack');
      Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', left: '0', top: '0', width: `${el.offsetWidth}px`, minHeight: '0' });
      el.parentElement!.append(probe);
      probe.textContent = 'M';
      const line = probe.getBoundingClientRect().height;
      let max = 0;
      for (const { role: r } of GLIMPSES) {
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

    const to = async (text: string) => {
      wanted = text;
      if (rolling || !alive || text === shown) return;
      if (reducedMotion()) { settle(text); shown = text; return; }
      rolling = true;
      const anims = roll(shown, text);
      try { await Promise.all(anims.map((a) => a.finished)); } catch { /* cancelled */ }
      if (!alive) return;
      anims.forEach((a) => a.cancel());
      settle(text);
      shown = text; rolling = false;
      if (wanted !== shown) void to(wanted); // picked again mid-roll: go straight to the latest
    };
    show.current = to;

    return () => { alive = false; show.current = null; ro.disconnect(); };
  }, []);

  useEffect(() => { void show.current?.(role); }, [role]);

  return (
    <span ref={root} className="roles">
      <Phrase text={GLIMPSES[0].role} />
    </span>
  );
}
