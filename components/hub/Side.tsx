import Link from 'next/link';
import { Playground } from '@/components/side/Playground';
import { Shelf } from '@/components/side/Shelf';

export function Side() {
  return (
    <section id="side" data-world="side" data-stage>
      <div className="col right">
        <h2 className="d rv">A quarter of my time, on purpose.</h2>
        <p className="lede rv">None of this is on my transcript. Most of it shows up in the work anyway.</p>
        <Playground />
      </div>
      <div className="col right shelf-lead">
        <h2 className="d">Sixteen of these got out of hand.</h2>
        <p className="lede">Each one is a room of its own, with its own rules.</p>
        <p className="cta"><Link href="/side">Open the whole playground</Link></p>
      </div>
      <Shelf />
    </section>
  );
}
