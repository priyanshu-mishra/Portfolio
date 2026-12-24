import { articles, BLOG } from '@/lib/articles';
import { projectsInOrder } from '@/lib/content';
import { PLACES } from '@/content/path';
import { ownSite, ROOMS, type SideRoom } from '@/content/rooms';
import { TOYS } from '@/content/side';
import { site } from '@/content/site';

export const dynamic = 'force-static';

/** llmstxt.org: a plain summary for language models, built from the same content as the pages, so it cannot drift. */
export async function GET() {
  const posts = await articles();
  const u = (p: string) => `${site.url}${p}`;
  const text = `# ${site.name}

> Builder and MSc FinTech (Risk Management) student at Frankfurt School. Interested in AI, AI safety, risk and markets. This file is generated from the site's own content.

- GitHub: ${site.github}
- LinkedIn: ${site.linkedin}
- Email: ${site.email}

## Projects

${projectsInOrder().map((p) => `- [${p.title}](${u(`/work/${p.slug}`)}): ${p.summary} Dates: ${p.when}. Limits: ${p.caveat}${p.live ? ` Demo: ${p.live}` : ''}${p.code ? ` Code: ${p.code}` : ''}`).join('\n')}

## Blog

${posts.map((n) => `- [${n.title}](${n.url}): ${n.summary} (${n.date})`).join('\n')}

## Study and work

${PLACES.flatMap((p) => p.entries.map((e) => `- ${e.when}, ${p.name}: ${e.title} ${e.text}`)).join('\n')}

## Games, instruments and tools

${(ROOMS as readonly SideRoom[]).map((r) => `- [${r.title}](${u(`/side/${r.slug}`)}), ${r.kind.toLowerCase()}: ${r.line}${r.repo ? ` On its own: ${ownSite(r.repo)} Code: ${site.github}/${r.repo}` : ''}`).join('\n')}

## Interests

${TOYS.map((t) => `- ${t.title}: ${t.line}`).join('\n')}

## Optional

- [CV](${u('/cv')})
- [How the site is made](${u('/colophon')})
- [What he is working on now](${u('/now')})
- [RSS feed](${BLOG}feed.xml)
- [Sitemap](${u('/sitemap.xml')})
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
