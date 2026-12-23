import { publishedNotes } from '@/lib/content';
import { escapeXml, feedHtml } from '@/components/writing/text';
import { site } from '@/content/site';

export const dynamic = 'force-static';

/** RSS 2.0, published notes only. */
export function GET() {
  const items = publishedNotes().map((n) => {
    const url = `${site.url}/writing/${n.slug}`;
    const list = n.sources.map((s) => `<li>${escapeXml(`${s.author} (${s.year}). ${s.title}.`)} <a href="${escapeXml(s.url)}">${escapeXml(s.url)}</a></li>`).join('');
    const body = feedHtml(n.content, n.sources.map((s) => s.id), url) + (list && `\n<h2>Sources</h2><ol>${list}</ol>`);
    return `<item>
<title>${escapeXml(n.title)}</title>
<link>${url}</link>
<guid isPermaLink="true">${url}</guid>
<pubDate>${new Date(n.date).toUTCString()}</pubDate>
<description>${escapeXml(n.summary)}</description>
<content:encoded><![CDATA[${body.replaceAll(']]>', ']]&gt;')}]]></content:encoded>
</item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escapeXml(site.name)}: writing</title>
<link>${site.url}/writing</link>
<description>Notes on financial risk, networks, real-time systems and interfaces.</description>
<language>en-gb</language>
<atom:link href="${site.url}/feed.xml" rel="self" type="application/rss+xml"/>
${items.join('\n')}
</channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
