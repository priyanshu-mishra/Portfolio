import Link from 'next/link';
import { Cover } from '@/components/blog/Cover';
import { articles, BLOG } from '@/lib/articles';

/** The blog on the home page: the newest four posts, each with the picture its thread draws. */
export async function WritingPreview() {
  const all = await articles();
  return (
    <div className="notes" id="blog">
      <div className="notes-head">
        <h2 className="d">From the blog</h2>
        <p className="lede">Longer notes on AI safety, agents, risk and music, with a source for every claim that needs one. Every post starts with a picture made of one long thread, which you can pull.</p>
        <p className="cta"><a href={BLOG}>Open the blog</a><Link href="/writing">All {all.length} posts</Link></p>
      </div>
      <ul>
        {all.slice(0, 4).map((a) => (
          <li key={a.slug}><Cover a={a} as="h3" /></li>
        ))}
      </ul>
    </div>
  );
}
