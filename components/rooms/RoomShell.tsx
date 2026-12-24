'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, type ComponentType } from 'react';
import { ownSite, ROOMS, type RoomSlug, type SideRoom } from '@/content/rooms';
import { site } from '@/content/site';
import { live } from '@/components/stage/bridge';
import './shell.css';

/** Each room is its own chunk and runs only in the browser; the page around it is static. */
const LOAD: Record<RoomSlug, ComponentType> = {
  'one-line': dynamic(() => import('./one-line/Room'), { ssr: false }),
  'tells': dynamic(() => import('./tells/Room'), { ssr: false }),
  'hum': dynamic(() => import('./hum/Room'), { ssr: false }),
  'loud-letters': dynamic(() => import('./loud-letters/Room'), { ssr: false }),
  'darkroom': dynamic(() => import('./darkroom/Room'), { ssr: false }),
  'bank-run': dynamic(() => import('./bank-run/Room'), { ssr: false }),
  'small-rules': dynamic(() => import('./small-rules/Room'), { ssr: false }),
  'window-seat': dynamic(() => import('./window-seat/Room'), { ssr: false }),
  'offbeat': dynamic(() => import('./offbeat/Room'), { ssr: false }),
  'marbling': dynamic(() => import('./marbling/Room'), { ssr: false }),
  'careful': dynamic(() => import('./careful/Room'), { ssr: false }),
  'crease': dynamic(() => import('./crease/Room'), { ssr: false }),
  'the-record': dynamic(() => import('./the-record/Room'), { ssr: false }),
  'slingshot': dynamic(() => import('./slingshot/Room'), { ssr: false }),
  'every-book': dynamic(() => import('./every-book/Room'), { ssr: false }),
  'what-time': dynamic(() => import('./what-time/Room'), { ssr: false }),
};

/** The thin frame every room shares: a way back, a way on, and the site's own stage put to sleep. */
export function RoomShell({ slug }: { slug: RoomSlug }) {
  const i = ROOMS.findIndex((r) => r.slug === slug), room: SideRoom = ROOMS[i], next = ROOMS[(i + 1) % ROOMS.length], Room = LOAD[slug];
  useEffect(() => {
    document.body.dataset.room = slug; live.hold = true;
    return () => { delete document.body.dataset.room; live.hold = false; };
  }, [slug]);
  return (
    <>
      <nav className="room-nav" aria-label="Side quests"><span><Link href="/side">Side quests</Link>{room.repo && <><a href={ownSite(room.repo)}>Own site</a><a href={`${site.github}/${room.repo}`}>Code</a></>}</span><Link href={`/side/${next.slug}`}>Next<span>: {next.title}</span></Link></nav>
      <Room />
    </>
  );
}
