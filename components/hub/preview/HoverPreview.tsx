'use client';

import { useEffect, useRef, useState } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import { address, attachVideo, recordedOn, type Preview } from './media';
import './preview.css';

type Layer = { slug: string; key: number; wipe: '' | 'down' | 'up' };
const POINTER = '(hover: hover) and (pointer: fine) and (min-width: 861px)';

/**
 * A loose print that follows the pointer over the scene and shows the project under it. Decorative:
 * everything it says is also in the project's row. It never covers the text column, so no link is hidden.
 */
export function HoverPreview({ items }: { items: Preview[] }) {
  const [layers, setLayers] = useState<Layer[]>([]);
  const [open, setOpen] = useState(false);
  const [still, setStill] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia(POINTER);
    let shown = '', key = 0, fixed = false, raf = 0, last = 0, timer = 0;
    let mx = -1, my = -1, x = 0, y = 0, vx = 0, vy = 0;

    /** Where the print wants to be. Null when the window is too narrow to hold it beside the text. */
    const goal = () => {
      const el = box.current, col = document.querySelector('#work .wide')?.getBoundingClientRect();
      if (!el || !col) return null;
      const free = window.innerWidth - col.right - 56, w = Math.min(440, free);
      if (w < 260) return null;
      el.style.setProperty('--w', `${Math.round(w)}px`);
      const h = el.offsetHeight || w * 0.7, clampY = (v: number) => Math.max(92, Math.min(window.innerHeight - h - 80, v));
      if (fixed) return { x: window.innerWidth - w - 40, y: clampY((window.innerHeight - h) / 2) };
      return { x: col.right + 24 + Math.max(0, Math.min(1, mx / col.right)) * (free - w), y: clampY(my - h * 0.45) };
    };

    const place = () => {
      const el = box.current;
      if (!el) return;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) perspective(900px) rotateX(${clamp(-vy * 0.005, 6)}deg) rotateY(${clamp(vx * 0.008, 9)}deg) rotate(${clamp(vx * 0.003, 4)}deg)`;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      const g = goal();
      if (!g) return hide();
      if (reducedMotion()) { x = g.x; y = g.y; vx = vy = 0; }
      else {
        // damped spring, a touch under critical so it settles with one small overshoot
        vx += ((g.x - x) * 170 - vx * 22) * dt; vy += ((g.y - y) * 170 - vy * 22) * dt;
        x += vx * dt; y += vy * dt;
      }
      place();
    };

    const show = (slug: string, keyboard: boolean) => {
      clearTimeout(timer); timer = 0;
      const el = box.current;
      if (!el || (slug === shown && fixed === keyboard)) return;
      fixed = keyboard;
      const g = goal();
      if (!g) return;
      const order = (s: string) => items.findIndex((i) => i.slug === s);
      const wipe = !shown || reducedMotion() ? '' : order(slug) > order(shown) ? 'down' : 'up';
      if (!shown) {
        // opens out of the pointer: start a little toward it, scale from the side it is on
        x = g.x - (keyboard ? 0 : 28); y = g.y; vx = vy = 0;
        el.style.setProperty('--origin', keyboard ? '100% 50%' : `0% ${Math.max(0, Math.min(100, ((my - y) / (el.offsetHeight || 300)) * 100))}%`);
        place();
        last = performance.now();
        cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      }
      shown = slug; key += 1;
      const next: Layer = { slug, key, wipe };
      setStill(reducedMotion());
      setLayers((l) => (wipe ? [...l.slice(-1), next] : [next]));
      setOpen(true);
    };

    function hide() {
      clearTimeout(timer); timer = 0;
      if (!shown) return;
      shown = '';
      cancelAnimationFrame(raf);
      setOpen(false);
      // unmounting the layers is what pauses and unloads the video; wait for the fade
      timer = window.setTimeout(() => setLayers([]), 180);
    }

    const slugOf = (t: EventTarget | Element | null) => {
      const el = t instanceof Element ? t.closest<HTMLElement>('#work .row[data-proj], #work [data-jump]') : null;
      const slug = el?.getAttribute('href')?.replace(/^#work-|^\/work\//, '') ?? '';
      // a project without a recording keeps its scene in full view
      return el && items.some((i) => i.slug === slug) ? { el, slug } : null;
    };
    const under = (el: Element | null) => {
      const hit = slugOf(el);
      if (hit) show(hit.slug, false);
      else if (shown && !fixed && !timer) timer = window.setTimeout(hide, 90);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !fine.matches) return;
      mx = e.clientX; my = e.clientY;
      under(e.target as Element);
    };
    // the page scrolls under a resting pointer
    const scroll = () => { if (!fixed && mx >= 0 && fine.matches) under(document.elementFromPoint(mx, my)); };
    const focus = (e: FocusEvent) => {
      const hit = slugOf(e.target);
      if (hit && hit.el.matches(':focus-visible') && window.matchMedia('(min-width: 861px)').matches) show(hit.slug, true);
    };
    const blur = () => { if (fixed) hide(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('keydown', esc);
    window.addEventListener(MOTION_CHANGE, hide);
    window.addEventListener('blur', hide);
    document.addEventListener('pointerleave', hide);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', blur);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('keydown', esc);
      window.removeEventListener(MOTION_CHANGE, hide);
      window.removeEventListener('blur', hide);
      document.removeEventListener('pointerleave', hide);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', blur);
    };
  }, [items]);

  return (
    <div ref={box} className="peek" data-open={open || undefined} aria-hidden="true">
      <div className="peek-print">
        {layers.map((l) => {
          const p = items.find((i) => i.slug === l.slug);
          if (!p) return null;
          return (
            <figure key={l.key} className="peek-layer" data-wipe={l.wipe || undefined}>
              {// eslint-disable-next-line @next/next/no-img-element -- a ready-made 960px webp, loaded only on hover
                still ? <img src={`/previews/${p.slug}.webp`} alt="" />
                : <video ref={attachVideo} data-src={`/previews/${p.slug}.mp4`} poster={`/previews/${p.slug}.webp`} loop muted playsInline preload="auto" />}
              <figcaption><span>{address(p.live)}</span><span>recorded {recordedOn(p.slug)}</span></figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}

const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v)).toFixed(2);
