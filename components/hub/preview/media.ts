import recorded from './recorded.json';

/** `live` is the project's own address; without one the recording is of the scene on its page here, and the caption says so. */
export type Preview = { slug: string; title: string; live?: string };

const SCENE: Record<string, string> = {
  veritas: 'An invented story, told five ways', 'naval-telemetry': 'A made-up ship and made-up readings',
  kodu: 'Made-up transfers between two ledgers', 'data-centre-finance': 'Thirteen made-up financings',
};
export const caption = (p: Preview) => p.live?.replace(/^https:\/\//, '').replace(/\/$/, '') ?? SCENE[p.slug];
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
