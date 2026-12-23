import { StageRest } from '@/components/writing/StageRest';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MDXContent } from '@content-collections/mdx/react';
import { getNote, threadLabel, visibleNotes } from '@/lib/content';
import { MarginStacker } from '@/components/mdx/MarginStacker';
import { RoomIntent } from '@/components/room/RoomIntent';
import { CiteThis } from '@/components/writing/CiteThis';
import { noteComponents } from '@/components/writing/mdx';
import { headings } from '@/components/writing/text';
import { longDate } from '@/components/writing/date';
import { site } from '@/content/site';
import '@/components/writing/writing.css';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

/** Cache Components needs at least one param; with no notes yet, a placeholder that 404s. */
export function generateStaticParams() {
  const notes = visibleNotes();
  return notes.length ? notes.map((n) => ({ slug: n.slug })) : [{ slug: '__none__' }];
}

export async function generateMetadata({ params }: PageProps<'/writing/[slug]'>): Promise<Metadata> {
  const n = getNote((await params).slug);
  // The '__none__' placeholder (no notes yet) and unknown slugs: keep them out of the index.
  if (!n) return { title: 'Not found', robots: { index: false, follow: true } };
  const url = `/writing/${n.slug}`;
  return {
    title: n.title,
    description: n.summary,
    ...(n.draft && { robots: { index: false, follow: false } }),
    alternates: { canonical: url, types: { 'application/rss+xml': '/feed.xml' } },
    openGraph: { type: 'article', siteName: site.name, locale: 'en_GB', url, title: `${n.title} · ${site.name}`, description: n.summary, publishedTime: n.date, modifiedTime: n.updated, authors: [site.name], tags: n.threads.map(threadLabel), images: [shareImage] },
    twitter: { card: 'summary_large_image', title: `${n.title} · ${site.name}`, description: n.summary, images: [shareImage] },
  };
}

export default async function Note({ params }: PageProps<'/writing/[slug]'>) {
  const n = getNote((await params).slug);
  if (!n) notFound();
  const all = visibleNotes(), i = all.findIndex((x) => x.slug === n.slug);
  const newer = all[i - 1], older = all[i + 1];
  const contents = headings(n.content);
  const url = `${site.url}/writing/${n.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: n.title,
    description: n.summary,
    datePublished: n.date,
    dateModified: n.updated ?? n.date,
    author: { '@type': 'Person', name: site.name, url: site.url },
    mainEntityOfPage: url,
    image: `${site.url}${shareImage.url}`,
    citation: n.sources.map((s) => s.url),
  };
  return (
    <main id="main-content" tabIndex={-1} className="room writing" data-world="about">
      <StageRest />
      <RoomIntent world="about" shape={4} />
      <div className="progress" aria-hidden="true" />
      {!n.draft && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
      <article className="tufte essay">
        <MarginStacker />
        <header className="essay-head">
          {n.draft && <p className="draft-note">Draft. Not yet published, and not yet checked by me.</p>}
          <h1>{n.title}</h1>
          <p className="standfirst">{n.summary}</p>
          <p className="dateline">
            <time dateTime={n.date}>{longDate(n.date)}</time>
            {n.updated && <span>Updated <time dateTime={n.updated}>{longDate(n.updated)}</time></span>}
            <span>{n.minutes} min read</span>
            {n.threads.map((t) => <Link key={t} href={`/writing#${t}`}>{threadLabel(t)}</Link>)}
          </p>
        </header>
        {contents.length >= 4 && (
          <nav className="toc" aria-label="Contents">
            <ol>{contents.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}</ol>
          </nav>
        )}
        <div className="flow">
          <MDXContent code={n.mdx} components={noteComponents(n.sources)} />
          {n.sources.length > 0 && (
            <section className="sources" aria-labelledby="sources">
              <h2 id="sources">Sources</h2>
              <ol>
                {n.sources.map((s) => {
                  const uses = n.content.split(new RegExp(`<Cite id="${s.id}"\\s*/>`)).length - 1;
                  return (
                    <li key={s.id} id={`src-${s.id}`}>
                      {s.author} ({s.year}). <a href={s.url}>{s.title}</a>.{' '}
                      {Array.from({ length: uses }, (_, k) => (
                        <a key={k} className="back-ref" href={`#cite-${s.id}-${k + 1}`} aria-label={`Back to citation ${k + 1}`}>↑{uses > 1 ? k + 1 : ''}</a>
                      ))}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
          {!n.draft && <CiteThis citation={`${site.name}, “${n.title}”, ${longDate(n.date)}. ${url}`} />}
          <nav className="next" aria-label="Other writing">
            {older && <Link href={`/writing/${older.slug}`}><span>Previous</span>{older.title}</Link>}
            {newer && <Link href={`/writing/${newer.slug}`}><span>Next</span>{newer.title}</Link>}
            <Link href="/writing"><span>Index</span>All writing</Link>
          </nav>
        </div>
      </article>
    </main>
  );
}
