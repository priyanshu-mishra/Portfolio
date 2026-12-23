import Link from 'next/link';
import { publishedNotes } from '@/lib/content';
import { longDate } from '@/components/writing/date';
import { threadAttr } from '@/lib/threads';

/** The blog on the home page: the newest four posts. With none published, renders nothing. */
export function WritingPreview() {
  const notes = publishedNotes();
  if (!notes.length) return null;
  return (
    <div className="notes" id="blog">
      <div className="notes-head"><h2 className="d">From the blog</h2><p className="lede">Longer notes on risk, AI and music, with links to where the facts come from.</p><p className="cta"><Link href="/writing">All {notes.length} posts</Link></p></div>
      <ul>
        {notes.slice(0, 4).map((n) => (
          <li key={n.slug} data-threads={threadAttr(n.threads)}>
            <Link href={`/writing/${n.slug}`}><h3>{n.title}</h3><p>{n.summary}</p><span>{longDate(n.date)}, {n.minutes} min read</span></Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
