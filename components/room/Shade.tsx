'use client';

import { useEffect, useRef } from 'react';

/** Blocks closer than this belong to one patch of shade; chapter gaps are wider, so the scene shows between them. */
const JOIN = 90;

/**
 * A soft shade that hugs each run of text in a project room. Drawn as one layer of opaque, feathered
 * patches with the opacity on the layer, so overlapping patches never add up into a darker band.
 */
export function Shade() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const layer = ref.current, main = layer?.closest('main'), flow = main?.querySelector('.flow');
    if (!layer || !main || !flow) return;
    let raf = 0;
    const run = () => {
      const o = main.getBoundingClientRect(), runs: { top: number; bottom: number; right: number }[] = [];
      for (const el of flow.querySelectorAll(':scope > :not(.room-head), :scope > .room-head > *')) {
        const r = el.getBoundingClientRect();
        if (!r.height) continue;
        const last = runs.at(-1), top = r.top - o.top, bottom = r.bottom - o.top, right = r.right - o.left;
        if (last && top - last.bottom < JOIN) { last.bottom = Math.max(last.bottom, bottom); last.right = Math.max(last.right, right); }
        else runs.push({ top, bottom, right });
      }
      layer.replaceChildren(...runs.map((r) => {
        const patch = document.createElement('i');
        patch.style.cssText = `top:${r.top - 48}px;height:${r.bottom - r.top + 96}px;width:${r.right + 128}px`;
        return patch;
      }));
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run); };
    const ro = new ResizeObserver(schedule);
    ro.observe(main);
    for (const el of flow.querySelectorAll(':scope > *, :scope > .room-head > *')) ro.observe(el);
    document.fonts?.ready.then(schedule);
    schedule();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); layer.replaceChildren(); };
  }, []);
  return <div ref={ref} className="shade" aria-hidden="true" />;
}
