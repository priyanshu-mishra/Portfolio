import type { ThreadId } from '@/lib/threads';
import type { ToyId } from './side';

/**
 * The side quests: finished things, one page each at /side/<slug>. Every room has its own look, type and
 * canvas (components/rooms/<slug>/). `paper` and `ink` are the room's first paint, so a page never flashes.
 * `toy` (or `thread`) is the interest it grew from, for the hero's network.
 */
export interface SideRoom { slug: string; title: string; kind: string; line: string; paper: string; ink: string; acc: string; toy?: ToyId; thread?: ThreadId }

export const ROOMS = [
  { slug: 'one-line', title: 'One line', kind: 'Music generator', line: 'Draw a line. A band plays it, and keeps going.', paper: '#0B1038', ink: '#F5EFE0', acc: '#FF9EC7', toy: 'music' },
  { slug: 'tells', title: 'Tells', kind: 'Fighting game', line: 'A fight against something that is learning your habits.', paper: '#FF6A1A', ink: '#140A06', acc: '#FFF1DC', toy: 'jiu-jitsu' },
  { slug: 'sympathetic', title: 'Sympathetic', kind: 'Instrument', line: 'Pluck one string and the related ones answer.', paper: '#1A0D0A', ink: '#F3DFC1', acc: '#D9902F', toy: 'music' },
  { slug: 'loud-letters', title: 'Loud letters', kind: 'Type tool', line: 'Type something, make it move, take the poster.', paper: '#FFFFFF', ink: '#0A0A0A', acc: '#0038FF', toy: 'interfaces' },
  { slug: 'darkroom', title: 'Darkroom', kind: 'Photography', line: 'Take a frame, then develop it by hand under the red light.', paper: '#120202', ink: '#FFB4A2', acc: '#FF2A12', toy: 'photography' },
  { slug: 'bank-run', title: 'Bank run', kind: 'Strategy game', line: 'One bank fails. You can only save a few.', paper: '#E7D9E8', ink: '#2A1240', acc: '#B3124F', thread: 'networks' },
  { slug: 'small-rules', title: 'Small rules', kind: 'Simulation', line: 'Thousands of dots, a few likes and dislikes, and something that looks alive.', paper: '#04070A', ink: '#DDF5EE', acc: '#5CFFC9', toy: 'interfaces' },
  { slug: 'window-seat', title: 'Window seat', kind: 'Endless view', line: 'A train with no timetable. You choose the weather.', paper: '#22303C', ink: '#F3E9D8', acc: '#F2A65A', toy: 'photography' },
  { slug: 'offbeat', title: 'Offbeat', kind: 'Groovebox', line: 'A pocket studio about the space between the notes.', paper: '#D8D6CC', ink: '#17181A', acc: '#FF4B1F', toy: 'music' },
  { slug: 'marbling', title: 'Marbling', kind: 'Print studio', line: 'Drop ink on water, comb it, lift the print.', paper: '#D3E6EA', ink: '#10243A', acc: '#B5301F', toy: 'photography' },
  { slug: 'careful', title: 'Careful what you ask for', kind: 'Lab', line: 'Write a reward. Watch small agents find the loophole.', paper: '#F5F26B', ink: '#1B1B1B', acc: '#E8308A', toy: 'teaching' },
  { slug: 'crease', title: 'Crease', kind: 'Paper folding', line: 'One sheet, folded by hand, that remembers every fold.', paper: '#F7B5A8', ink: '#3A0F1E', acc: '#1F3FC4', toy: 'interfaces' },
  { slug: 'the-record', title: 'The record', kind: 'Listening', line: '1,741 days of market risk, pressed to vinyl.', paper: '#C8372D', ink: '#FBF1DE', acc: '#111111', toy: 'music' },
  { slug: 'slingshot', title: 'Slingshot', kind: 'Physics game', line: 'One push, a few planets, and a long way home.', paper: '#2B1055', ink: '#F4EBFF', acc: '#FFCF5C', thread: 'realtime' },
  { slug: 'every-book', title: 'Every book', kind: 'Library', line: 'Type a sentence. It is already on a shelf here.', paper: '#1B2A22', ink: '#F0E6CF', acc: '#E2B04A', toy: 'reading-room' },
  { slug: 'what-time', title: 'What time is it', kind: 'Clocks', line: 'Twelve clocks that agree on the time and nothing else.', paper: '#BFE3D0', ink: '#0C2A20', acc: '#C93A14', thread: 'realtime' },
] as const satisfies readonly SideRoom[];
export type RoomSlug = (typeof ROOMS)[number]['slug'];
