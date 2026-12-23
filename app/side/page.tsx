import type { Metadata } from 'next';
import { RoomIntent } from '@/components/room/RoomIntent';
import { ContactSheet } from '@/components/room/ContactSheet';
import { Shelf } from '@/components/side/Shelf';
import { SideRooms } from '@/components/side/Playground';
import { listPhotos } from '@/lib/photos';
import { site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: builder and MSc FinTech student at Frankfurt School` };

const description = 'Sixteen small games, instruments and tools by Priyanshu Mishra that run in your browser, from a fighting game to a paper-folding table.';

export const metadata: Metadata = {
  title: 'Side quests',
  description,
  alternates: { canonical: '/side' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/side', title: `Side quests · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Side quests · ${site.name}`, description, images: [shareImage] },
};

export default function Side() {
  return (
    <main id="main-content" tabIndex={-1} className="room side-room" data-world="side">
      <RoomIntent world="side" shape={3} />
      <header className="side-open"><h1 className="d">Side quests</h1><p className="lede">Games, instruments and tools I made because I wanted to see if they would work. The sixteen on the shelf open full screen. The five below are small enough to play with right here.</p></header>
      <Shelf />
      <SideRooms sheet={listPhotos().length ? <ContactSheet /> : null} />
    </main>
  );
}
