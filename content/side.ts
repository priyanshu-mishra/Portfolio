import type { ThreadId } from '@/lib/threads';
import type { FormId } from '@/components/stage/forms';

/**
 * The playground. Each toy recolours the page, reshapes the particles and has one thing to do.
 */
export type ToyId = 'music' | 'photography' | 'teaching' | 'reading-room' | 'interfaces';
export interface ToyCopy { id: ToyId; form: FormId; title: string; line: string; how: string; threads: ThreadId[] }

export const TOYS: ToyCopy[] = [
  { id: 'music', form: 'waves', title: 'Music', threads: [], line: 'I write and produce music. Most of the feel is in the timing.', how: 'Tap in a beat, press play, then turn up the swing. Same notes, different mood.', },
  { id: 'photography', form: 'iris', title: 'Photography', threads: ['interfaces'], line: 'I like deciding what to leave out of the frame.', how: 'Open the lens and only a thin slice stays sharp. Close it and everything does. Then take a picture.', },
  { id: 'teaching', form: 'table', title: 'Teaching AI safety', threads: ['risk'], line: 'I lead a group of 30 people at Lens Academy. Nothing shows you the gaps in what you know like a good question.', how: 'Thirty seats, one question. Go on, ask it.', },
  { id: 'reading-room', form: 'pages', title: 'Reading', threads: [], line: 'I keep a public list of what I’m reading, and why.', how: 'Turn the page.', },
  { id: 'interfaces', form: 'frame', title: 'Interfaces', threads: ['interfaces'], line: 'I design what I build, including this site.', how: 'This page is the toy. Change its colours and its lettering.', },
];

/** Section anchors on /side, for the command palette. */
export const SIDE_ROOMS = TOYS.map(({ id, title }) => ({ id, title }));

/** What the book in the Reading toy says. All three are from this site. */
export const PAGES = [
  'A loss limit should hold as often as it claims to.',
  'An alert is only useful if people still believe it on the hundredth time it fires.',
  'A backtest replays price history. History does not move when your agent trades.',
];

export const READING_ROOM_URL = 'https://priyanshum.notion.site/Priyanshu-Mishra-s-Reading-Room-e42e8da3e9cf4a4c83a5a6da99c96625';
