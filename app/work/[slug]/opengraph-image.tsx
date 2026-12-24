import { shareImage, size } from '@/lib/share';
import { getProject, projectsInOrder } from '@/lib/content';

export const dynamic = 'force-static';

export { size };
export const alt = 'The title of this page, by Priyanshu Mishra';
export const contentType = 'image/png';

export function generateStaticParams() { return projectsInOrder().map((x) => ({ slug: x.slug })); }

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const p = getProject((await params).slug);
  return shareImage(p && { title: p.title, line: p.thesis });
}
