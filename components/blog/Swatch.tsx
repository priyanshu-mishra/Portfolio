'use client';
import { useEffect, useRef } from 'react';
import { TOPICS, WARP, weave, type Topic } from './cloth';

/** A post's own cloth, 3 by 2. Decorative: the link beside it says the same in words. */
export function Swatch({ cloth, topic }: { cloth: string; topic: Topic }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, x = c?.getContext('2d');
    if (!c || !x) return;
    const W = Math.round((c.clientWidth || 200) * Math.min(2, devicePixelRatio)), H = Math.round((W * 2) / 3);
    c.width = W; c.height = H;
    let s = Math.sqrt((W * H) / cloth.length);
    while (Math.ceil(cloth.length / Math.floor(W / s)) * s > H) s *= 0.985;
    const cols = Math.floor(W / s); s = W / cols;
    x.fillStyle = WARP; x.fillRect(0, 0, W, H);
    weave(cloth, cols, s, { ...TOPICS[topic], warp: WARP }, (color, a, b, w, h) => { x.fillStyle = color; x.fillRect(a, b, w, h); }, 0, cloth.length, Math.ceil(H / s));
  }, [cloth, topic]);
  return <canvas ref={ref} aria-hidden="true" className="swatch" />;
}
