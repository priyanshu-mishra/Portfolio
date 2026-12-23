import { StageRest } from '@/components/writing/StageRest';
import type { Metadata } from 'next';
import Link from 'next/link';
import { threadLabel, visibleNotes, type Note } from '@/lib/content';
import { RoomIntent } from '@/components/room/RoomIntent';
import { longDate } from '@/components/writing/date';
import { THREADS, THREAD_IDS } from '@/lib/threads';
import { site } from '@/content/site';
import '@/components/writing/writing.css';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: builder and MSc FinTech student at Frankfurt School` };

const description = 'Notes by Priyanshu Mishra on risk, AI, music and building things, with sources.';

export const metadata: Metadata = {
  title: 'Blog',
  description,
  alternates: { canonical: '/writing', types: { 'application/rss+xml': '/feed.xml' } },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/writing', title: `Blog · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Blog · ${site.name}`, description, images: [shareImage] },
};

const Meta = ({ n }: { n: Note }) => (
  <p className="dateline">
    {n.draft && <b>Draft</b>}
    <time dateTime={n.date}>{longDate(n.date)}</time>
    <span>{n.minutes} min read</span>
    {n.threads.map((t) => <span key={t}>{threadLabel(t)}</span>)}
  </p>
);

/** The thread filter is the URL hash and CSS (:target), so it works with no JavaScript. */
export default function Writing() {
  const notes = visibleNotes();
  // Published work leads; a draft only when there is nothing else.
  const lead = notes.find((n) => !n.draft) ?? notes[0];
  const rest = notes.filter((n) => n !== lead);
  return (
    <main id="main-content" tabIndex={-1} className="room writing" data-world="about">
      <StageRest />
      <RoomIntent world="about" shape={4} />
      <div className="index-page">
        {THREADS.map((t) => <span key={t.id} id={t.id} className="thread-target" />)}
        <header>
          <h1>Blog</h1>
          <p className="standfirst">Longer notes on risk, AI and music, with links to where the facts come from.</p>
          <nav className="filter" aria-label="Filter by thread">
            {THREADS.map((t) => <a key={t.id} href={`#${t.id}`} data-t={t.id}>{t.label}</a>)}
          </nav>
        </header>
        {!lead && <p className="empty">Nothing published yet.</p>}
        {lead && (
          <article className="lead item" data-threads={lead.threads.join(' ')}>
            <h2><Link href={`/writing/${lead.slug}`}>{lead.title}</Link></h2>
            <p>{lead.summary}</p>
            <Meta n={lead} />
          </article>
        )}
        <ul className="list">
          {rest.map((n) => (
            <li key={n.slug} className="item" data-threads={n.threads.join(' ')}>
              <h2><Link href={`/writing/${n.slug}`}>{n.title}</Link></h2>
              <p>{n.summary}</p>
              <Meta n={n} />
            </li>
          ))}
        </ul>
        {THREAD_IDS.filter((t) => !notes.some((n) => n.threads.includes(t))).map((t) => (
          <p key={t} className="empty none" data-t={t}>Nothing in this thread yet.</p>
        ))}
        <p className="follow"><a href="/feed.xml">Follow by RSS</a></p>
      </div>
    </main>
  );
}
