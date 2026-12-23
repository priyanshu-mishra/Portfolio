import type { CSSProperties } from 'react';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { RoomShell } from '@/components/rooms/RoomShell';
import { ROOMS } from '@/content/rooms';
import { site } from '@/content/site';

const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };
const find = async (params: Promise<{ room: string }>) => { const { room } = await params; return ROOMS.find((r) => r.slug === room); };

export const dynamicParams = false; // unknown slugs are a real 404
export const generateStaticParams = () => ROOMS.map((r) => ({ room: r.slug }));

export async function generateMetadata({ params }: PageProps<'/side/[room]'>): Promise<Metadata> {
  const r = await find(params); if (!r) return {};
  const url = `/side/${r.slug}`, title = `${r.title} · ${site.name}`;
  return {
    title: r.title, description: r.line, alternates: { canonical: url },
    openGraph: { type: 'article', siteName: site.name, locale: 'en_GB', url, title, description: r.line, images: [shareImage] },
    twitter: { card: 'summary_large_image', title, description: r.line, images: [shareImage] },
  };
}
export async function generateViewport({ params }: PageProps<'/side/[room]'>): Promise<Viewport> { return { themeColor: (await find(params))?.paper }; }

export default async function SideRoomPage({ params }: PageProps<'/side/[room]'>) {
  const r = await find(params); if (!r) notFound();
  return (
    <main id="main-content" tabIndex={-1} className="side-quest" data-slug={r.slug} style={{ '--paper': r.paper, '--ink': r.ink, '--room-acc': r.acc } as CSSProperties}>
      <h1 className="sr-only">{r.title}: {r.line}</h1>
      <RoomShell slug={r.slug} />
      <noscript><p style={{ padding: '30vh 24px' }}>{r.title} needs JavaScript to run. {r.line}</p></noscript>
    </main>
  );
}
