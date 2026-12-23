/** Plain-text helpers for note bodies. No imports, so check.mjs and content-collections can load it. */

const comments = /\{\/\*[\s\S]*?\*\/\}/g;

export const slugify = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** `## ` headings of a body, in order, for the contents list. Headings are kept free of markup. */
export const headings = (body: string) =>
  [...body.replace(comments, '').matchAll(/^## (.+)$/gm)].map((m) => ({ text: m[1].trim(), id: slugify(m[1]) }));

/** 230 words a minute over the prose; sidenotes count, tags and comments do not. */
export function readingMinutes(body: string) {
  const words = body.replace(comments, '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

export function numberCites(body: string, ids: string[]) {
  const seen = new Map<string, number>();
  return body.replace(comments, '').replace(/<Cite id="([^"]+)"\s*\/>/g, (_, id: string) => {
    if (!ids.includes(id)) throw new Error(`<Cite id="${id}" /> has no entry in sources`);
    const k = (seen.get(id) ?? 0) + 1;
    seen.set(id, k);
    return `<Cite id="${id}" k="${k}" />`;
  });
}

export const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The body as simple HTML for the feed: paragraphs, headings, links, emphasis, sidenotes in brackets,
 * numbered citations, and a line in place of each figure or widget.
 * shortcut: covers the markdown the notes use; lists, tables and code blocks come through as paragraphs.
 */
export function feedHtml(body: string, ids: string[], pageUrl: string) {
  const here = `<p><em>A figure is on <a href="${escapeXml(pageUrl)}">the page</a>.</em></p>`;
  const text = body
    .replace(comments, '')
    .replace(/<Figure[\s\S]*?<\/Figure>/g, '\n\n@@FIG\n\n')
    .replace(/^<[A-Z]\w*[^>]*\/>$/gm, '\n\n@@FIG\n\n');
  return text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((block) => {
      if (block === '@@FIG') return here;
      const html = escapeXml(block)
        .replace(/&lt;Cite id=&quot;([^&]+)&quot;\s*\/&gt;/g, (_, id: string) => `[${ids.indexOf(id) + 1}]`)
        .replace(/&lt;Sidenote&gt;/g, ' (')
        .replace(/&lt;\/Sidenote&gt;/g, ')')
        .replace(/&lt;\/?[A-Z]\w*.*?&gt;/g, '')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => `<a href="${new URL(href, pageUrl).href}">${label}</a>`)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');
      const h = /^(#{2,3}) (.+)$/.exec(html);
      return h ? `<h${h[1].length}>${h[2]}</h${h[1].length}>` : `<p>${html}</p>`;
    })
    .join('\n');
}
