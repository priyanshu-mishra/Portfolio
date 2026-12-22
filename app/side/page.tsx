import type { Metadata } from 'next';
import { RoomIntent } from '@/components/room/RoomIntent';
import { ContactSheet } from '@/components/room/ContactSheet';
import { SideRooms } from '@/components/side/Playground';
import { listPhotos } from '@/lib/photos';
import { site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

const description = 'Six toys by Priyanshu Mishra: a drum machine, a belt under pressure, a working lens, a table of thirty, a book and a page you can restyle.';

export const metadata: Metadata = {
  title: 'Playground',
  description,
  alternates: { canonical: '/side' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/side', title: `Playground · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Playground · ${site.name}`, description, images: [shareImage] },
};

export default function Side() {
  return (
    <main id="main-content" tabIndex={-1} className="room side-room" data-world="side">
      <RoomIntent world="side" shape={3} />
      <header className="side-open"><h1 className="d">The playground</h1><p className="lede">Six things I do when nobody has asked me to. Each one has something to play with.</p></header>
      <SideRooms sheet={listPhotos().length ? <ContactSheet /> : null} />
    </main>
  );
}
