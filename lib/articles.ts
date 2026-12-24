/**
 * The blog lives in its own repository (priyanshu-mishra/loose-threads). `saved` is a copy of its list, kept here so the
 * site works without it; articles() asks the blog for the newest list, at most once an hour. Refresh the copy with
 * `npm run snapshot:articles`.
 */
import { z } from 'zod';
import copy from '@/content/articles.json';

export const BLOG = 'https://priyanshu-mishra.github.io/loose-threads/';
const list = z.array(z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/), url: z.url().startsWith(BLOG), title: z.string().min(1), summary: z.string(), date: z.iso.date(), mended: z.iso.date().nullable(),
  topics: z.array(z.enum(['safety', 'ai', 'risk', 'music', 'building'])).min(1), minutes: z.number(), words: z.number(), sources: z.number(), cloth: z.string().regex(/^[a-lA-L0-9]+$/),
}));
export type Article = z.infer<typeof list>[number];

export const saved: Article[] = list.parse(copy);

export async function articles(): Promise<Article[]> {
  try {
    const r = await fetch(`${BLOG}articles.json`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
    const now = list.parse(await r.json());
    return now.length ? now : saved;
  } catch { return saved; } // offline, or the list changed shape: show the saved copy rather than fail
}

const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const facts = (a: Article) => `${fmt.format(new Date(a.date))}, ${a.minutes} minute read${a.sources ? `, ${a.sources} sources` : ''}`;
