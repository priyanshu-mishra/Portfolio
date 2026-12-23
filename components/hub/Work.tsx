import Link from 'next/link';
import { projectsInOrder } from '@/lib/content';
import { threadAttr } from '@/lib/threads';
import { WritingPreview } from './WritingPreview';
import { HoverPreview } from './preview/HoverPreview';
import { InlinePreview } from './preview/InlinePreview';

/** Six projects, one screen each. The scene beside them is built from each project's own data. */
export function Work() {
  const projects = projectsInOrder();
  const previews = projects.flatMap((p) => (p.live ? [{ slug: p.slug, title: p.title, live: p.live }] : []));
  return (
    <section id="work" data-world="work" data-stage>
      <div className="wide">
        <div className="work-open">
          <h2 className="d rv">Built, tested, shown with the flaws.</h2>
          <p className="lede rv">Six projects. Each scene is drawn from what the project produced, or says so when it is only a sketch.</p>
          <ul className="jumps rv">
            {projects.map((p) => <li key={p.slug}><a href={`#work-${p.slug}`} data-jump={p.terrainIndex}>{p.title}</a></li>)}
          </ul>
        </div>
        {projects.map((p) => (
          <article key={p.slug} id={`work-${p.slug}`} className="proj" data-threads={threadAttr(p.threads)}>
            <Link href={`/work/${p.slug}`} className="row" data-proj={p.terrainIndex} data-title={p.title} data-terrain={p.terrain}>
              <h3>{p.title}</h3>
              <p>{p.summary}</p>
              <p className="caveat">{p.caveat}</p>
              <span className="enter">Enter the room</span>
            </Link>
            {p.live && <InlinePreview item={{ slug: p.slug, title: p.title, live: p.live }} />}
          </article>
        ))}
        <WritingPreview />
      </div>
      <HoverPreview items={previews} />
    </section>
  );
}
