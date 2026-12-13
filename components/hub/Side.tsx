import { SIDE_QUESTS } from '@/content/side';
import { audioSrc } from '@/content/site';
import { threadAttr } from '@/lib/threads';
import Link from 'next/link';
import { PlayButton } from './PlayButton';

export function Side() {
  return (
    <section id="side" data-world="side" data-stage>
      <div className="col right">
        <p className="mono rv">Side quests</p>
        <h2 className="d rv">A quarter of my time, on purpose.</h2>
        <p className="lede rv">None of this is on my transcript. Most of it shows up in the work anyway.</p>
        <p className="rv" style={{ margin: '22px 0 0' }}>
          <PlayButton src={audioSrc} />{' '}
          {!audioSrc && <span className="mono">a generated placeholder; the rings will follow real tracks</span>}
        </p>
        <div className="quests rv">
          {SIDE_QUESTS.map((q) => (
            <div key={q.title} data-threads={threadAttr(q.threads)}>
              <h3>{q.title}</h3>
              <p>{q.text}</p>
            </div>
          ))}
        </div>
        <p className="cta rv"><Link href="/side">Open the side rooms</Link></p>
      </div>
    </section>
  );
}
