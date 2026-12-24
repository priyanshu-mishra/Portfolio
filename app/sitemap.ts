import type { MetadataRoute } from 'next';
import { projectsInOrder, publishedNotes } from '@/lib/content';
import { site } from '@/content/site';
import { currentNow } from '@/content/now';
import { ROOMS } from '@/content/rooms';

/**
 * Every public page. Only published notes are listed, so the '__none__'
 * placeholder that /writing/[slug] generates when there are no notes never appears.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const notes = publishedNotes();
  const at = (path: string) => `${site.url}${path}`;
  return [
    { url: site.url, changeFrequency: 'monthly', priority: 1 },
    ...projectsInOrder().map((p) => ({ url: at(`/work/${p.slug}`), changeFrequency: 'monthly' as const, priority: 0.8 })),
    { url: at('/cv'), changeFrequency: 'monthly', priority: 0.9 },
    { url: at('/writing'), changeFrequency: 'monthly', priority: 0.6, ...(notes[0] && { lastModified: notes[0].date }) },
    ...notes.map((n) => ({ url: at(`/writing/${n.slug}`), lastModified: n.updated ?? n.date, changeFrequency: 'yearly' as const, priority: 0.6 })),
    { url: at('/side'), changeFrequency: 'yearly', priority: 0.4 },
    ...ROOMS.map((r) => ({ url: at(`/side/${r.slug}`), changeFrequency: 'yearly' as const, priority: 0.4 })),
    { url: at('/now'), lastModified: currentNow.asOf, changeFrequency: 'weekly', priority: 0.5 },
    { url: at('/colophon'), changeFrequency: 'yearly', priority: 0.3 },
  ];
}
