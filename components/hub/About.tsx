import { hasCv, site } from '@/content/site';
import { Glimpses } from './Glimpses';
import { EmailAction } from './EmailAction';
import { TrailerButton } from '@/components/chrome/TrailerButton';

export function About() {
  return (
    <section id="about" data-world="about" data-stage>
      <Glimpses>
        <p className="lede rv">
          I build systems that show where they break: a risk engine that publishes its own misses, a market made to break AI trading agents, and anomaly detection for naval telemetry.
        </p>
        <p className="cta rv">
          <a href="#work">See the work</a>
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
