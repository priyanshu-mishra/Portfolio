import Link from 'next/link';
import { Playground } from '@/components/side/Playground';
import { Shelf } from '@/components/side/Shelf';

export function Side() {
  return (
    <section id="side" data-world="side" data-stage>
      <div className="col right">
        <h2 className="d rv">Things I do for fun.</h2>
        <p className="lede rv">Music, photography, teaching, reading. Pick one and play with it.</p>
        <Playground />
      </div>
      <div className="col right shelf-lead">
        <h2 className="d">Then I got carried away.</h2>
        <p className="lede">Sixteen small games, instruments and tools. Here are six. Nothing to install and no account to make.</p>
        <p className="cta"><Link href="/side">See all sixteen</Link></p>
      </div>
      <Shelf picks />
    </section>
  );
}
