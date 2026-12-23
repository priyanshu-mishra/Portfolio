import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { allProjects } from 'content-collections';
import { MDXContent } from '@content-collections/mdx/react';
import { getProject, relatedPlaces, relatedRooms, threadLabel } from '@/lib/content';
import { mdxComponents } from '@/components/mdx/components';
import { MarginStacker } from '@/components/mdx/MarginStacker';
import { RoomIntent } from '@/components/room/RoomIntent';
import { Shade } from '@/components/room/Shade';
import { TryIt } from '@/components/room/TryIt';
import { WorkDeck } from '@/components/stage/WorkDeck';
import { site } from '@/content/site';
import '@/components/room/room.css';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

export const dynamicParams = false; // unknown slugs are a real 404

export function generateStaticParams() {
  return allProjects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<'/work/[slug]'>): Promise<Metadata> {
  const p = getProject((await params).slug);
  if (!p) return {};
  const url = `/work/${p.slug}`;
  return {
    title: p.title,
    description: p.thesis,
    alternates: { canonical: url },
    openGraph: { type: 'article', siteName: site.name, locale: 'en_GB', url, title: `${p.title} · ${site.name}`, description: p.thesis, authors: [site.name], images: [shareImage] },
    twitter: { card: 'summary_large_image', title: `${p.title} · ${site.name}`, description: p.thesis, images: [shareImage] },
  };
}

export default async function Room({ params }: PageProps<'/work/[slug]'>) {
  const p = getProject((await params).slug);
  if (!p) notFound();
  const rooms = relatedRooms(p);
  const places = relatedPlaces(p);

  return (
    <main id="main-content" tabIndex={-1} className="room" data-world="work">
      <RoomIntent world="work" shape={2} proj={p.terrainIndex} />
      <Shade />
      <article className="tufte"><MarginStacker /><div className="flow">
        <header className="room-head">
          <p className="mono">Work · {String(p.order).padStart(2, '0')} · {p.label}</p>
          <h1 className="d">{p.title}</h1>
          <p className="thesis">{p.thesis}</p>
          <p className="ribbon mono">{p.ribbon}</p>
          <p className="links mono">
            {p.live && <a href={p.live}>Live {p.slug === 'aegis' ? 'study' : 'demo'} ↗</a>}
            {p.code && <a href={p.code}>Code on GitHub ↗</a>}
            {!p.live && !p.code && <span>No public demo or code.</span>}
          </p>
          {p.live && <TryIt url={p.live} title={p.title} />}
          <WorkDeck proj={p.terrainIndex} />
        </header>

        <MDXContent code={p.mdx} components={mdxComponents} />

        <section className="connected" aria-labelledby="connected">
          <h2 id="connected">Connected</h2>
          <p className="mono">By shared thread: {p.threads.map(threadLabel).join(' · ')}</p>
          <ul>
            {rooms.map(({ project: o, threads }) => (
              <li key={o.slug}>
                <Link href={`/work/${o.slug}`}><b>{o.title}</b></Link> <span className="mono">room · {threads.map(threadLabel).join(', ')}</span>
              </li>
            ))}
            {places.map(({ place, entry, threads }) => (
              <li key={`${place.id}-${entry.title}`}>
                <Link href={`/#place-${place.id}`}><b>{place.name}</b></Link> {place.tier === 'orbit' ? entry.text : entry.title} <span className="mono">path · {threads.map(threadLabel).join(', ')}</span>
              </li>
            ))}
          </ul>
        </section>
      </div></article>
    </main>
  );
}
