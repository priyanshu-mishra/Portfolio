import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { ROOMS, type RoomSlug } from '@/content/rooms';
import OneLine from './spines/one-line';
import Tells from './spines/tells';
import Hum from './spines/hum';
import LoudLetters from './spines/loud-letters';
import Darkroom from './spines/darkroom';
import BankRun from './spines/bank-run';
import SmallRules from './spines/small-rules';
import WindowSeat from './spines/window-seat';
import Offbeat from './spines/offbeat';
import Marbling from './spines/marbling';
import Careful from './spines/careful';
import Crease from './spines/crease';
import TheRecord from './spines/the-record';
import Slingshot from './spines/slingshot';
import EveryBook from './spines/every-book';
import WhatTime from './spines/what-time';
import './shelf.css';

/**
 * The way into the side quests: shelves of spines, each in its room's own paper, type and drawing
 * (spines/<slug>.tsx). The drawings are 560 by 700 and centred on 280,330, so opening a spine uncovers more of
 * the picture instead of stretching it. They hold still until someone reaches for them.
 */
const ART: Record<RoomSlug, ReactNode> = { 'one-line': OneLine, 'tells': Tells, 'hum': Hum, 'loud-letters': LoudLetters, 'darkroom': Darkroom, 'bank-run': BankRun, 'small-rules': SmallRules, 'window-seat': WindowSeat, 'offbeat': Offbeat, 'marbling': Marbling, 'careful': Careful, 'crease': Crease, 'the-record': TheRecord, 'slingshot': Slingshot, 'every-book': EveryBook, 'what-time': WhatTime };

/** The home page shows these; /side has them all. Different kinds of thing, so six say as much as sixteen. */
const PICKS: readonly RoomSlug[] = ['one-line', 'tells', 'hum', 'darkroom', 'careful', 'the-record'];

export function Shelf({ picks = false }: { picks?: boolean }) {
  const half = Math.ceil(ROOMS.length / 2), rows = picks ? [ROOMS.filter((r) => PICKS.includes(r.slug))] : [ROOMS.slice(0, half), ROOMS.slice(half)];
  return rows.map((row, k) => (
    <ul key={k} className="shelf" aria-label={picks ? 'Six side quests' : k ? 'Side quests, second shelf' : 'Side quests, first shelf'}>
      {row.map((r) => (
        <li key={r.slug} style={{ background: r.paper, color: r.ink, '--spine': r.paper } as CSSProperties}>
          <Link href={`/side/${r.slug}`} data-spine={r.slug} prefetch={false}>
            <svg viewBox="0 0 560 700" aria-hidden="true">{ART[r.slug]}</svg>
            <span className="spine-text" style={{ background: `linear-gradient(to top, ${r.paper} 22%, ${r.paper}CC 48%, ${r.paper}00 88%)` }}>
              <b>{r.title}</b><span>{r.line}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  ));
}
