import type { Metadata } from 'next';
import { RoomIntent } from '@/components/room/RoomIntent';
import { CurrentNow, EarlierVersions, NowLog } from '@/components/now/NowLog';
import { Seismograph } from '@/components/now/Seismograph';
import { LOG, NOW, currentNow } from '@/content/now';
import { site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

const description = 'A dated, versioned record of what Priyanshu Mishra is working on, with a source for every entry.';

export const metadata: Metadata = {
  title: 'Now',
  description,
  alternates: { canonical: '/now' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/now', title: `Now · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Now · ${site.name}`, description, images: [shareImage] },
};

/** Only entries dated to the day become marks; month and year entries are not placed on a daily axis. */
const marks = LOG.filter((e) => e.date.length === 10).map((e) => ({
  date: e.date,
  ...(e.end && e.end.length === 10 && { end: e.end }),
  label: e.text.split(/[,;(]/)[0],
}));

export default function Now() {
  return (
    <main id="main-content" tabIndex={-1} className="room" data-world="about">
      <RoomIntent world="about" shape={4} />
      <article className="tufte"><div className="flow">
        <header className="room-head">
          <p className="mono">Lab notebook</p>
          <h1 className="d">Now</h1>
        </header>
        <p>
          This is a dated record of what I am working on and what I have done.
          When the current line changes I add a new version and keep the old one, rather than editing it.
        </p>

        <CurrentNow version={currentNow} />

        <Seismograph marks={marks} />

        <h2>Log</h2>
        <NowLog entries={LOG} />

        <EarlierVersions versions={NOW} />
      </div></article>
    </main>
  );
}
