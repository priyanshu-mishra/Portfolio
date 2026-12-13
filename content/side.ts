import type { ThreadId } from '@/lib/threads';

export interface SideQuest { title: string; text: string; threads: ThreadId[] }

export const SIDE_QUESTS: SideQuest[] = [
  { title: 'Photographs', text: 'Framing is deciding what to leave out. Contact sheet coming.', threads: ['interfaces'] },
  { title: 'Music', text: 'I write and produce. Timing matters more than notes.', threads: [] },
  { title: 'Jiu-jitsu', text: 'Blue belt. A weekly lesson in what pressure does to a plan.', threads: [] },
  { title: 'Teaching AI safety', text: 'I lead a 30-person cohort. Explaining it is how I find what I don’t know.', threads: ['risk'] },
  { title: 'Reading room', text: 'A public list of what I’m reading and why.', threads: [] },
  { title: 'Interfaces', text: 'I design what I build, including this site.', threads: ['interfaces'] },
];

/** The four rooms on /side, in order. Ids are the section anchors. */
export const SIDE_ROOMS = [
  { id: 'photography', title: 'Photography' },
  { id: 'music', title: 'Music' },
  { id: 'reading-room', title: 'Reading room' },
  { id: 'teaching', title: 'Teaching AI safety' },
] as const;

export const READING_ROOM_URL = 'https://priyanshum.notion.site/Priyanshu-Mishra-s-Reading-Room-e42e8da3e9cf4a4c83a5a6da99c96625';
