/**
 * Server-side props for the "since your last visit" line. Imports lib/content, so it must only be
 * imported from server components; the client component receives these as small serialisable props.
 */
import activity from '@/content/data/activity.json';
import { LOG } from '@/content/now';
import { projectsInOrder, publishedNotes } from '@/lib/content';

export type LabChange = { kind: 'log' | 'note' | 'project'; added: string; title: string; href: string };

export function labChanges(): LabChange[] {
  return [
    ...LOG.map((e): LabChange => ({ kind: 'log', added: e.added, title: e.text, href: '/now' })),
    ...publishedNotes().map((n): LabChange => ({ kind: 'note', added: n.date, title: n.title, href: `/writing/${n.slug}` })),
    ...projectsInOrder().flatMap((p): LabChange[] => (p.added ? [{ kind: 'project', added: p.added, title: p.title, href: `/work/${p.slug}` }] : [])),
  ];
}

/** Flattened [day, commit count] pairs across all repos. */
export function commitDays(): [string, number][] {
  return activity.repos.flatMap((r) => r.days as [string, number][]);
}

export const activitySnapshot: string = activity.snapshot;
