import type { Metadata } from 'next';
import { StageRest } from '@/components/blog/StageRest';
import { Swatch } from '@/components/blog/Swatch';
import { RoomIntent } from '@/components/room/RoomIntent';
import { articles, BLOG, facts } from '@/lib/articles';
import { site } from '@/content/site';
import './writing.css';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: builder and MSc FinTech student at Frankfurt School` };
const description = 'Notes by Priyanshu Mishra on AI safety, AI agents, risk, music and building things, with sources.';

export const metadata: Metadata = {
  title: 'Blog',
  description,
  alternates: { canonical: '/writing', types: { 'application/rss+xml': `${BLOG}feed.xml` } },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/writing', title: `Blog · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Blog · ${site.name}`, description, images: [shareImage] },
};

export default async function Writing() {
  const all = await articles();
  return (
    <main id="main-content" tabIndex={-1} className="room writing" data-world="about">
      <StageRest />
      <RoomIntent world="about" shape={4} />
      <header className="top">
        <h1>Blog</h1>
        <div>
          <p>I write about AI safety, what AI agents can really do, risk, music and the things I build. The posts live on their own site, Loose threads, where each one is woven into cloth from its own words.</p>
          <a href={BLOG}>Open Loose threads</a><a href={`${BLOG}feed.xml`}>RSS</a>
        </div>
      </header>
      <ul>
        {all.map((a) => (
          <li key={a.slug}><a href={a.url}><Swatch cloth={a.cloth} topic={a.topics[0]} /><div><h2>{a.title}</h2><p>{a.summary}</p><span>{facts(a)}</span></div></a></li>
        ))}
      </ul>
    </main>
  );
}
