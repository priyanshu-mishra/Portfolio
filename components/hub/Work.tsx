import Link from 'next/link';
import { projectsByDate } from '@/lib/content';
import { threadAttr } from '@/lib/threads';
import { WritingPreview } from './WritingPreview';
import { HoverPreview } from './preview/HoverPreview';
import { InlinePreview } from './preview/InlinePreview';

/**
 * Seven projects on one thread, oldest first. On a wide screen the list stays put and scrolling opens one project at
 * a time (HubController.tsx); on a phone each project is its own stretch of the page. The scene beside it is built
 * from what that project produced.
 */
export function Work() {
  const projects = projectsByDate();
  const previews = projects.flatMap((p) => (p.live ? [{ slug: p.slug, title: p.title, live: p.live }] : []));
  return (
    <section id="work" data-world="work" data-stage>
      <div className="work-track" style={{ '--n': projects.length } as React.CSSProperties}>
        <div className="wide work-pane">
          <h2 className="d rv">Built, tested,<br /> shown with the flaws.</h2>
          <p className="lede work-lede">Seven projects on one thread, oldest first. Each scene is drawn from what the project produced, or says so when it is only a sketch.</p>
          <ol className="projs">
            {projects.map((p) => (
              <li key={p.slug} id={`work-${p.slug}`} className="proj" data-threads={threadAttr(p.threads)}>
                <Link href={`/work/${p.slug}`} className="row" data-proj={p.terrainIndex} data-title={p.title} data-terrain={p.terrain}>
                  <span className="when mono">{p.when}</span>
                  <h3>{p.title}</h3>
                  <div className="more"><div>
                    <p>{p.summary}</p>
                    <p className="caveat">{p.caveat}</p>
                    <span className="enter">Enter the room</span>
                  </div></div>
                </Link>
                {p.live && <InlinePreview item={{ slug: p.slug, title: p.title, live: p.live }} />}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="wide"><WritingPreview /></div>
      <HoverPreview items={previews} />
    </section>
  );
}
