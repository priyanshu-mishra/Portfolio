import Link from 'next/link';
import { projectsInOrder } from '@/lib/content';
import { threadAttr } from '@/lib/threads';
import { WorkDeck } from '@/components/stage/WorkDeck';
import { WritingPreview } from './WritingPreview';

export function Work() {
  const projects = projectsInOrder();
  return (
    <section id="work" data-world="work" data-stage>
      <div className="wide">
        <p className="mono rv">Selected work. Point at a project: the terrain re-forms and the camera moves. Open one for the full room.</p>
        <h2 className="d rv">Built, tested,<br />shown with the flaws.</h2>
        <div className="rows">
          {projects.map((p) => (
            <Link
              key={p.slug}
              href={`/work/${p.slug}`}
              className="row rv"
              data-proj={p.terrainIndex}
              data-title={p.title}
              data-terrain={p.terrain}
              data-threads={threadAttr(p.threads)}
            >
              <h3>{p.title}</h3>
              <div><p>{p.summary}</p><p>{p.caveat}</p></div>
              <span className="mono">{p.label}</span>
              <p className="ribbon mono">{p.ribbon}</p>
            </Link>
          ))}
        </div>
        <WorkDeck compact />
        <WritingPreview />
      </div>
    </section>
  );
}
