import type { ThreadId } from '@/lib/threads';
import type { FormId } from '@/components/stage/forms';

/**
 * The playground. Each toy recolours the page, reshapes the particles and has one thing to do.
 * `draft` is placeholder writing for the longer page at /side: edit or delete it, and it stays labelled until then.
 */
export type ToyId = 'music' | 'jiu-jitsu' | 'photography' | 'teaching' | 'reading-room' | 'interfaces';
export interface ToyCopy { id: ToyId; form: FormId; title: string; line: string; how: string; draft: string; threads: ThreadId[] }

export const TOYS: ToyCopy[] = [
  { id: 'music', form: 'waves', title: 'Music', threads: [], line: 'I write and produce. Timing matters more than notes.', how: 'Place a few sounds, press play, then push the swing. The notes stay the same. The feel does not.',
    draft: 'Swing delays every second step and changes nothing else. One of my own tracks will go here, with a note on how it was made.' },
  { id: 'jiu-jitsu', form: 'belt', title: 'Jiu-jitsu', threads: ['risk'], line: 'Blue belt. A weekly lesson in what pressure does to a plan.', how: 'Press and hold to put weight on the knot. Let go and it finds its shape again.',
    draft: 'The shape is a trefoil, the simplest knot that cannot be undone without cutting it. A few lines on what training has changed about how I work will go here.' },
  { id: 'photography', form: 'iris', title: 'Photography', threads: ['interfaces'], line: 'Framing is deciding what to leave out.', how: 'Open the lens for a thin slice of focus, close it to keep everything sharp. Then take a picture.',
    draft: 'A wide lens gives a thin plane of focus, a narrow one keeps near and far sharp. My own contact sheet will go here.' },
  { id: 'teaching', form: 'table', title: 'Teaching AI safety', threads: ['risk'], line: 'I lead a 30-person cohort at Lens Academy. Explaining it is how I find what I don’t know.', how: 'Thirty seats, one question. Ask it.',
    draft: 'The question we keep coming back to, and the best answer anyone in the cohort has given, will go here.' },
  { id: 'reading-room', form: 'pages', title: 'Reading', threads: [], line: 'A public list of what I’m reading and why.', how: 'Turn the page.',
    draft: 'A few books I go back to, and what each one changed, will go here.' },
  { id: 'interfaces', form: 'frame', title: 'Interfaces', threads: ['interfaces'], line: 'I design what I build, including this site.', how: 'This page is the toy. Change its colour and its type.',
    draft: 'Everything on this page reads the same three numbers you are moving. Notes on how the site is designed will go here.' },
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
