'use client';

import { useEffect } from 'react';

const GAP = 12;

/**
 * Desktop margin notes (floated sidenotes, absolutely placed figure captions) are laid out independently,
 * so a caption can land on a sidenote. This nudges each one below the previous one's bottom edge with the
 * `translate` property (no layout effect, so no feedback loop). On phones nothing floats or is absolute: no-op.
 */
export function MarginStacker() {
  useEffect(() => {
    const root = document.querySelector('.tufte');
    if (!root) return;
    let raf = 0;
    const run = () => {
      const notes = [...root.querySelectorAll<HTMLElement>('.sidenote, .fig figcaption')];
      for (const el of notes) el.style.translate = '';
      const inMargin = notes.filter((el) => {
        const cs = getComputedStyle(el);
        return cs.float === 'right' || cs.position === 'absolute';
      });
      const items = inMargin.map((el) => {
        const r = el.getBoundingClientRect();
        return { el, top: r.top + window.scrollY, h: r.height };
      }).sort((a, b) => a.top - b.top);
      let bottom = -Infinity;
      for (const it of items) {
        const shift = Math.max(0, bottom + GAP - it.top);
        if (shift > 0) it.el.style.translate = `0 ${Math.round(shift)}px`;
        bottom = it.top + shift + it.h;
      }
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run); };
    const ro = new ResizeObserver(schedule);
    ro.observe(root);
    root.querySelectorAll('.flow > *').forEach((c) => ro.observe(c));
    window.addEventListener('resize', schedule);
    document.fonts?.ready.then(schedule);
    schedule();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', schedule); };
  }, []);
  return null;
}
