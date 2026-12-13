import Link from 'next/link';
import { publishedNotes } from '@/lib/content';
import { threadAttr } from '@/lib/threads';

/** The three most recent notes. With no published notes, renders nothing (no placeholders). */
export function WritingPreview() {
  const notes = publishedNotes().slice(0, 3);
  if (!notes.length) return null;
  return (
    <div className="notes">
      <p className="mono"><Link href="/writing">Writing</Link></p>
      <ul>
        {notes.map((n) => (
          <li key={n.slug} data-threads={threadAttr(n.threads)}>
            <span className="mono">{n.date}</span> <Link href={`/writing/${n.slug}`}><b>{n.title}</b></Link> {n.summary}
          </li>
        ))}
      </ul>
    </div>
  );
}
