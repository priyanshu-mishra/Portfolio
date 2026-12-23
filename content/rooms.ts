import type { ToyId } from './side';

/**
 * The side quests: finished things, one page each at /side/<slug>. Every room has its own look, type and
 * canvas (components/rooms/<slug>/). `paper` and `ink` are the room's first paint, so a page never flashes.
 * `toy` is the small version of the same interest on the hub.
 */
export interface SideRoom { slug: string; title: string; kind: string; line: string; paper: string; ink: string; acc: string; toy?: ToyId }

export const ROOMS = [
  { slug: 'sympathetic', title: 'Sympathetic', kind: 'Instrument', line: 'Pluck one string and the related ones answer.', paper: '#1A0D0A', ink: '#F3DFC1', acc: '#D9902F', toy: 'music' },
  { slug: 'offbeat', title: 'Offbeat', kind: 'Groovebox', line: 'A pocket studio about the space between the notes.', paper: '#D8D6CC', ink: '#17181A', acc: '#FF4B1F', toy: 'music' },
  { slug: 'the-record', title: 'The record', kind: 'Listening', line: '1,741 days of market risk, pressed to vinyl.', paper: '#C8372D', ink: '#FBF1DE', acc: '#111111', toy: 'music' },
  { slug: 'darkroom', title: 'Darkroom', kind: 'Photography', line: 'Take a frame, then develop it by hand under the red light.', paper: '#120202', ink: '#FFB4A2', acc: '#FF2A12', toy: 'photography' },
  { slug: 'position', title: 'Position', kind: 'Game', line: 'Jiu-jitsu as a graph, played one move at a time.', paper: '#EFEBE1', ink: '#14161C', acc: '#1F4FD8', toy: 'jiu-jitsu' },
  { slug: 'careful', title: 'Careful what you ask for', kind: 'Lab', line: 'Write a reward. Watch small agents find the loophole.', paper: '#F5F26B', ink: '#1B1B1B', acc: '#E8308A', toy: 'teaching' },
  { slug: 'small-rules', title: 'Small rules', kind: 'Simulation', line: 'Thousands of dots, a few likes and dislikes, and something that looks alive.', paper: '#04070A', ink: '#DDF5EE', acc: '#5CFFC9', toy: 'interfaces' },
  { slug: 'every-book', title: 'Every book', kind: 'Library', line: 'Type a sentence. It is already on a shelf here.', paper: '#1B2A22', ink: '#F0E6CF', acc: '#E2B04A', toy: 'reading-room' },
] as const satisfies readonly SideRoom[];
export type RoomSlug = (typeof ROOMS)[number]['slug'];
