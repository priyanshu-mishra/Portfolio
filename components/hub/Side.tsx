import Link from 'next/link';
import { Playground } from '@/components/side/Playground';

export function Side() {
  return (
    <section id="side" data-world="side" data-stage>
      <div className="col right">
        <h2 className="d rv">A quarter of my time, on purpose.</h2>
        <p className="lede rv">None of this is on my transcript. Most of it shows up in the work anyway.</p>
        <Playground />
        <p className="cta rv"><Link href="/side">Open the whole playground</Link></p>
      </div>
    </section>
  );
}
