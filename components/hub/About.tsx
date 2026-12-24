import Link from 'next/link';
import { site } from '@/content/site';
import { Glimpses } from './Glimpses';
import { EmailAction } from './EmailAction';
import { TrailerButton } from '@/components/chrome/TrailerButton';

export function About() {
  return (
    <section id="about" data-world="about" data-stage>
      <Glimpses>
        <p className="lede rv">
          Hi, I’m Priyanshu. I’m doing a master’s in FinTech in Frankfurt, after computer engineering at NYU Abu Dhabi. I learn by building: risk models, a pretend stock market, games, this website. A lot of it involves AI and when to trust it, and I lead a group of 30 people learning about AI safety.
        </p>
        <p className="cta rv">
          <a href="#work">See my work</a>
          <Link href="/cv">CV</Link>
          <a href={site.github}>GitHub</a>
          <a href={site.linkedin}>LinkedIn</a>
          {site.email && <EmailAction email={site.email} />}
        </p>
        <TrailerButton variant="reduced-banner" />
      </Glimpses>
    </section>
  );
}
