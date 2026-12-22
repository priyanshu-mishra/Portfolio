import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MDXContent } from '@content-collections/mdx/react';
import { draftNotes, getNote, publishedNotes } from '@/lib/content';
import { mdxComponents } from '@/components/mdx/components';
import { MarginStacker } from '@/components/mdx/MarginStacker';
import { RoomIntent } from '@/components/room/RoomIntent';
import { site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

/** Cache Components needs at least one param; with no notes yet, a placeholder that 404s. */
export function generateStaticParams() {
  const notes = [...publishedNotes(), ...draftNotes()];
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
    alternates: { canonical: url },
    openGraph: { type: 'article', siteName: site.name, locale: 'en_GB', url, title: `${n.title} · ${site.name}`, description: n.summary, publishedTime: n.date, authors: [site.name], images: [shareImage] },
    twitter: { card: 'summary_large_image', title: `${n.title} · ${site.name}`, description: n.summary, images: [shareImage] },
  };
}

export default async function Note({ params }: PageProps<'/writing/[slug]'>) {
  const n = getNote((await params).slug);
  if (!n) notFound();
  return (
    <main id="main-content" tabIndex={-1} className="room" data-world="about">
      <RoomIntent world="about" shape={4} />
      <article className="tufte"><MarginStacker /><div className="flow">
        <header className="room-head">
          <p className="mono">{n.draft && 'Draft, '}<time dateTime={n.date}>{n.date}</time></p>
          <h1 className="d">{n.title}</h1>
          <p className="thesis">{n.summary}</p>
        </header>
        <MDXContent code={n.mdx} components={mdxComponents} />
      </div></article>
    </main>
  );
}
