import type { Metadata } from 'next';
import Link from 'next/link';
import { projectsInOrder } from '@/lib/content';
import { RoomIntent } from '@/components/room/RoomIntent';
import './not-found.css';

export const metadata: Metadata = {
  title: 'Not found',
  description: 'This address is not part of the site. The start, the five project rooms, writing and side rooms are linked from here.',
  robots: { index: false, follow: true },
};

/** A dotted globe outline: the limb, an equator and one meridian, as points. */
const GLOBE: { x: number; y: number; o: number }[] = (() => {
  const cx = 60, cy = 60, r = 46;
  const ring = (n: number, rx: number, ry: number, dx: number, dy: number, o: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return { x: cx + dx + rx * Math.cos(a), y: cy + dy + ry * Math.sin(a), o };
    });
  return [...ring(40, r, r, 0, 0, 0.9), ...ring(28, r, r * 0.32, 0, 4, 0.4), ...ring(28, r * 0.42, r, -6, 0, 0.4)];
})();

export default function NotFound() {
  const rooms = projectsInOrder();
  return (
    <main id="main-content" tabIndex={-1} className="room nf" data-world="path">
      <RoomIntent world="path" shape={4} />
      <article className="tufte"><div className="flow">
        <header className="room-head">
          <p className="mono">404 · Off the path</p>
          <h1 className="d">This place isn’t on the path.</h1>
          <p>The address may be mistyped, or the page has moved. Everything on the site is reachable from the links below.</p>
        </header>

        <svg className="nf-globe" viewBox="0 0 240 120" role="img" aria-label="A dotted globe with a dashed route that ends at an empty ring: a missing pin.">
          <g fill="currentColor">
            {GLOBE.map((d, i) => (
              <circle key={i} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r="1" opacity={d.o} />
            ))}
          </g>
          <path className="nf-arc" d="M78 38 Q 150 -6 214 64" fill="none" />
          <circle className="nf-pin" cx="78" cy="38" r="3.2" />
          <circle className="nf-missing" cx="214" cy="70" r="5.5" fill="none" />
        </svg>

        <nav className="nf-links" aria-label="Where to go instead">
          <p className="mono">Go back</p>
          <ul>
            <li><Link href="/">Back to the start</Link></li>
          </ul>
          <p className="mono">Project rooms</p>
          <ul>
            {rooms.map((p) => (
              <li key={p.slug}><Link href={`/work/${p.slug}`}>{p.title}</Link> <span className="mono">{p.label}</span></li>
            ))}
          </ul>
          <p className="mono">Elsewhere</p>
          <ul>
            <li><Link href="/writing">Writing</Link></li>
            <li><Link href="/side">Side quests</Link></li>
          </ul>
        </nav>
      </div></article>
    </main>
  );
}
