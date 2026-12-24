import type { ThreadId } from '@/lib/threads';
import type { ToyId } from './side';

/**
 * The side quests: finished things, one page each at /side/<slug>. Every room has its own look, type and
 * canvas (components/rooms/<slug>/). `paper` and `ink` are the room's first paint, so a page never flashes.
 * `repo` is its own repository on GitHub, made by scripts/export-rooms.mjs, which also publishes it at ownSite(repo).
 * `toy` (or `thread`) is the interest it grew from, for the hero's network.
 */
export interface SideRoom { slug: string; title: string; kind: string; line: string; paper: string; ink: string; acc: string; repo?: string; toy?: ToyId; thread?: ThreadId }

export const ROOMS = [
  { slug: 'one-line', title: 'One line', kind: 'Music generator', line: 'Draw a line and a band plays it.', paper: '#0B1038', ink: '#F5EFE0', acc: '#FF9EC7', repo: 'one-line', toy: 'music' },
  { slug: 'tells', title: 'Tells', kind: 'Fighting game', line: 'A fighting game where your opponent learns your habits.', paper: '#FF6A1A', ink: '#140A06', acc: '#FFF1DC', repo: 'tells', toy: 'teaching' },
  { slug: 'hum', title: 'Hum it', kind: 'Orchestra', line: 'Hum a few bars. An orchestra works out the rest.', paper: '#F4F6F5', ink: '#101114', acc: '#D00F3C', repo: 'hum-it', toy: 'music' },
  { slug: 'loud-letters', title: 'Loud letters', kind: 'Type tool', line: 'Type a word, make it move, keep the poster.', paper: '#FFFFFF', ink: '#0A0A0A', acc: '#0038FF', repo: 'loud-letters', toy: 'interfaces' },
  { slug: 'darkroom', title: 'Darkroom', kind: 'Photography', line: 'Take a photo, then develop it by hand under a red light.', paper: '#120202', ink: '#FFB4A2', acc: '#FF2A12', repo: 'darkroom-simulator', toy: 'photography' },
  { slug: 'bank-run', title: 'Bank run', kind: 'Strategy game', line: 'One bank fails and the rest start to wobble. You can only save a few.', paper: '#E7D9E8', ink: '#2A1240', acc: '#B3124F', repo: 'bank-run', thread: 'networks' },
  { slug: 'small-rules', title: 'Small rules', kind: 'Simulation', line: 'Give thousands of dots a few likes and dislikes. They start to look alive.', paper: '#04070A', ink: '#DDF5EE', acc: '#5CFFC9', repo: 'small-rules', toy: 'interfaces' },
  { slug: 'window-seat', title: 'Window seat', kind: 'Endless view', line: 'A train ride with no destination. You choose the weather.', paper: '#22303C', ink: '#F3E9D8', acc: '#F2A65A', repo: 'window-seat', toy: 'photography' },
  { slug: 'offbeat', title: 'Offbeat', kind: 'Groovebox', line: 'A pocket drum machine for finding a groove.', paper: '#D8D6CC', ink: '#17181A', acc: '#FF4B1F', repo: 'offbeat', toy: 'music' },
  { slug: 'marbling', title: 'Marbling', kind: 'Print studio', line: 'Drop ink on water, comb it, lift off a print.', paper: '#D3E6EA', ink: '#10243A', acc: '#B5301F', repo: 'marbling', toy: 'photography' },
  { slug: 'careful', title: 'Careful what you ask for', kind: 'Lab', line: 'Tell small agents what to want. Watch them find the loophole.', paper: '#F5F26B', ink: '#1B1B1B', acc: '#E8308A', repo: 'careful-what-you-ask-for', toy: 'teaching' },
  { slug: 'crease', title: 'Crease', kind: 'Paper folding', line: 'Fold one sheet of paper by hand. It remembers every fold.', paper: '#F7B5A8', ink: '#3A0F1E', acc: '#1F3FC4', repo: 'crease', toy: 'interfaces' },
  { slug: 'the-record', title: 'The record', kind: 'Listening', line: 'Nearly seven years of market jitters, pressed onto a vinyl record.', paper: '#C8372D', ink: '#FBF1DE', acc: '#111111', repo: 'the-record', toy: 'music' },
  { slug: 'slingshot', title: 'Slingshot', kind: 'Physics game', line: 'One push, a few planets, and gravity does the rest.', paper: '#2B1055', ink: '#F4EBFF', acc: '#FFCF5C', repo: 'slingshot', thread: 'realtime' },
  { slug: 'every-book', title: 'Every book', kind: 'Library', line: 'A library of every possible page. Whatever you type is already in it.', paper: '#1B2A22', ink: '#F0E6CF', acc: '#E2B04A', repo: 'every-book', toy: 'reading-room' },
  { slug: 'what-time', title: 'What time is it', kind: 'Clocks', line: 'Twelve clocks that agree on the time and nothing else.', paper: '#BFE3D0', ink: '#0C2A20', acc: '#C93A14', repo: 'what-time-is-it', thread: 'realtime' },
] as const satisfies readonly SideRoom[];
export type RoomSlug = (typeof ROOMS)[number]['slug'];
/** The same thing on a page of its own, published from its repository by GitHub Pages. */
export const ownSite = (repo: string) => `https://priyanshu-mishra.github.io/${repo}/`;
