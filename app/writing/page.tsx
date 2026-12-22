import type { Metadata } from 'next';
import Link from 'next/link';
import { draftNotes, publishedNotes } from '@/lib/content';
import { RoomIntent } from '@/components/room/RoomIntent';
import { site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

const description = 'Notes by Priyanshu Mishra on financial risk, networks, real-time systems and interfaces.';

export const metadata: Metadata = {
  title: 'Writing',
  description,
  alternates: { canonical: '/writing' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/writing', title: `Writing · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Writing · ${site.name}`, description, images: [shareImage] },
};

export default function Writing() {
  const notes = publishedNotes(), drafts = draftNotes();
  return (
    <main id="main-content" tabIndex={-1} className="room" data-world="about">
      <RoomIntent world="about" shape={4} />
      <article className="tufte"><div className="flow">
        <header className="room-head">
          <p className="mono">Writing</p>
          <h1 className="d">Notes</h1>
        </header>
        {notes.length === 0 ? (
          <p className="empty">Nothing published yet.</p>
        ) : (
          <ul className="index">
            {notes.map((n) => (
              <li key={n.slug}>
                <span className="mono">{n.date}</span>
                <Link href={`/writing/${n.slug}`}><b>{n.title}</b></Link>
                <span>{n.summary}</span>
              </li>
            ))}
          </ul>
        )}
        {drafts.length > 0 && (
          <>
            <h2>Drafts</h2>
            <p>Placeholder writing. These appear only while the site is being built.</p>
            <ul className="index">
              {drafts.map((n) => <li key={n.slug}><span className="mono">Draft</span><Link href={`/writing/${n.slug}`}><b>{n.title}</b></Link><span>{n.summary}</span></li>)}
            </ul>
          </>
        )}
      </div></article>
    </main>
  );
}
