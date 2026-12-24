import { shareImage, size } from '@/lib/share';
import { getNote, visibleNotes } from '@/lib/content';

export { size };
export const alt = 'The title of this page, by Priyanshu Mishra';
export const contentType = 'image/png';

export function generateStaticParams() { return visibleNotes().map((x) => ({ slug: x.slug })); }

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const p = getNote((await params).slug);
  return shareImage(p && { title: p.title, line: p.summary });
}
