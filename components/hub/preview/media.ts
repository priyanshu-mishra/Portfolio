import recorded from './recorded.json';

export type Preview = { slug: string; title: string; live: string };

export const address = (url: string) => url.replace(/^https:\/\//, '').replace(/\/$/, '');
export const recordedOn = (slug: string) => (recorded as Record<string, string>)[slug];

/**
 * Ref callback for a preview video: loads and plays on attach, pauses off screen, and on detach drops
 * the source so nothing keeps decoding. The src lives in data-src, so React's double mount restores it.
 */
export function attachVideo(v: HTMLVideoElement | null) {
  if (!v) return;
  v.muted = true;
  v.src = v.dataset.src ?? '';
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); });
  io.observe(v);
  return () => { io.disconnect(); v.pause(); v.removeAttribute('src'); v.load(); };
}
