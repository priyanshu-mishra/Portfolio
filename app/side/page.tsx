import type { Metadata } from 'next';
import Image from 'next/image';
import { RoomIntent } from '@/components/room/RoomIntent';
import { ContactSheet } from '@/components/room/ContactSheet';
import { SideMixer } from '@/components/room/SideMixer';
import { PLACES } from '@/content/path';
import { READING_ROOM_URL } from '@/content/side';
import { audioSrc, site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

const description = 'Side rooms of Priyanshu Mishra: photography, music, a public reading list and facilitating a 30-person AI safety cohort.';

export const metadata: Metadata = {
  title: 'Side rooms',
  description,
  alternates: { canonical: '/side' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/side', title: `Side rooms · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Side rooms · ${site.name}`, description, images: [shareImage] },
};

export default function Side() {
  return (
    <main id="main-content" tabIndex={-1} className="room side-room" data-world="side">
      <RoomIntent world="side" shape={3} />
      <article className="tufte"><div className="flow">
        <header className="room-head">
          <p className="mono">Side quests</p>
          <h1 className="d">Side rooms</h1>
        </header>

        <section id="photography" aria-labelledby="h-photo">
          <h2 id="h-photo">Photography</h2>
          <ContactSheet />
          <p className="mono" style={{ marginTop: 22 }}>Path city plates · local Depth Anything V2 heightmaps driving the 3D globe dioramas.</p>
          <ul className="sheet">
            {PLACES.map((pl, i) => (
              <li key={pl.id}>
                <div className="frame">
                  <Image src={`/depth/city-${pl.id}-color.webp`} alt={`${pl.name}, ${pl.country}`} fill sizes="(max-width: 860px) 50vw, 20vw" />
                </div>
                <span className="mono">{String(i + 1).padStart(2, '0')} · {pl.name} · {pl.when}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="music" aria-labelledby="h-music">
          <h2 id="h-music">Music</h2>
          <p>The rings and petals in the strip above listen: bass drives the inner rings, mids and highs the outer ones.</p>
          <div className="play">
            <SideMixer src={audioSrc} />
          </div>
        </section>

        <section id="reading-room" aria-labelledby="h-read">
          <h2 id="h-read">Reading room</h2>
          <p>A public list of what I’m reading and why. <a href={READING_ROOM_URL}>Open the reading room ↗</a></p>
        </section>

        <section id="teaching" aria-labelledby="h-teach">
          <h2 id="h-teach">Teaching AI safety</h2>
          <p>I am lead facilitator for a 30-person cohort at Lens Academy, covering model alignment, evaluations and compute verification. I completed BlueDot Impact’s technical AI safety course.</p>
        </section>
      </div></article>
    </main>
  );
}
