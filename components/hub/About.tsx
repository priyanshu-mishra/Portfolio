import { hasCv, site } from '@/content/site';
import { Glimpses } from './Glimpses';
import { EmailAction } from './EmailAction';
import { TrailerButton } from '@/components/chrome/TrailerButton';

export function About() {
  return (
    <section id="about" data-world="about" data-stage>
      <Glimpses>
        <p className="lede rv">
          Hi, I’m Priyanshu. I study FinTech in Frankfurt and I learn by building: risk models, a pretend stock market, games, this website. A lot of it involves AI, and working out when we should trust it.
        </p>
        <p className="cta rv">
          <a href="#work">See my work</a>
          {hasCv && <a href={site.cvPath} download>CV</a>}
          <a href={site.github}>GitHub</a>
          <a href={site.linkedin}>LinkedIn</a>
          {site.email && <EmailAction email={site.email} />}
        </p>
        <TrailerButton variant="reduced-banner" />
      </Glimpses>
    </section>
  );
}
