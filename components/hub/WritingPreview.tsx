import Link from 'next/link';
import { Swatch } from '@/components/blog/Swatch';
import { articles, BLOG, facts } from '@/lib/articles';

/** The blog on the home page: the newest four posts, each with its own cloth. */
export async function WritingPreview() {
  const all = await articles();
  return (
    <div className="notes" id="blog">
      <div className="notes-head">
        <h2 className="d">From the blog</h2>
        <p className="lede">Longer notes on AI safety, agents, risk and music, with a source for every claim that needs one. Each post is woven from its own words: a stitch for every word, a bright one for every source.</p>
        <p className="cta"><a href={BLOG}>Open the blog</a><Link href="/writing">All {all.length} posts</Link></p>
      </div>
      <ul>
        {all.slice(0, 4).map((a) => (
          <li key={a.slug}>
            <a href={a.url}><Swatch cloth={a.cloth} topic={a.topics[0]} /><div><h3>{a.title}</h3><p>{a.summary}</p><span>{facts(a)}</span></div></a>
          </li>
        ))}
      </ul>
    </div>
  );
}
