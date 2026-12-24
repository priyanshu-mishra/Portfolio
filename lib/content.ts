import { allNotes, allProjects } from 'content-collections';
import { SHOW_DRAFTS } from '@/lib/drafts';
import { PLACES, type Place } from '@/content/path';
import { THREADS, type ThreadId } from '@/lib/threads';

export type Project = (typeof allProjects)[number];
export type Note = (typeof allNotes)[number];

export const projectsInOrder = (): Project[] => [...allProjects].sort((a, b) => a.order - b.order);
/** Oldest first, for the thread in Work. */
export const projectsByDate = (): Project[] => [...allProjects].sort((a, b) => b.began.localeCompare(a.began));
export const getProject = (slug: string) => allProjects.find((p) => p.slug === slug);

/** Published notes, newest first. Drafts stay out of the hub, the sitemap and the palette. */
export const publishedNotes = (): Note[] => allNotes.filter((n) => !n.draft).sort((a, b) => b.date.localeCompare(a.date));
/** Placeholder notes, listed on /writing and labelled there. Empty in a production build. */
export const draftNotes = (): Note[] => (SHOW_DRAFTS ? allNotes.filter((n) => n.draft).sort((a, b) => b.date.localeCompare(a.date)) : []);
/** Everything a reader can open here: published notes, plus drafts outside production. Newest first. */
export const visibleNotes = (): Note[] => [...publishedNotes(), ...draftNotes()].sort((a, b) => b.date.localeCompare(a.date));
export const getNote = (slug: string) => visibleNotes().find((n) => n.slug === slug);

export const threadLabel = (id: ThreadId) => THREADS.find((t) => t.id === id)?.label ?? id;

const shared = (a: readonly ThreadId[], b: readonly ThreadId[]) => a.filter((t) => b.includes(t));

/** Other rooms that share at least one thread with this project, most shared first. */
export function relatedRooms(p: Project) {
  return projectsInOrder()
    .filter((o) => o.slug !== p.slug)
    .map((o) => ({ project: o, threads: shared(p.threads, o.threads) }))
    .filter((r) => r.threads.length > 0)
    .sort((a, b) => b.threads.length - a.threads.length || a.project.order - b.project.order);
}

/** Path entries (by place) that share a thread with this project. */
export function relatedPlaces(p: Project) {
  return PLACES.flatMap((place: Place) =>
    place.entries
      .map((e) => ({ place, entry: e, threads: shared(p.threads, e.threads) }))
      .filter((r) => r.threads.length > 0),
  );
}
