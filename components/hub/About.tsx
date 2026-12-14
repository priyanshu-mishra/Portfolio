import { hasCv, site } from '@/content/site';
import { PLACES, coords, placeIndex } from '@/content/path';
import { RoleRotator } from './RoleRotator';
import { ROLES } from './roles';
import { HeroThreads } from './HeroThreads';
import { ScrollBadge } from './ScrollBadge';
import { TrailerButton } from '@/components/chrome/TrailerButton';

const frankfurt = PLACES[placeIndex('frankfurt')];
const roleList = ROLES.map((r) => r.replace(/\.$/, ''));
const sentence = `Priyanshu Mishra: ${roleList.slice(0, -1).join(', ')} and ${roleList[roleList.length - 1]}.`;

export function About() {
  return (
    <section id="about" data-world="about" data-stage>
      <div className="col">
        <h1 className="d rv">
          <span className="sr-only">{sentence}</span>
          <span aria-hidden="true">
            <span className="hero-name">Priyanshu Mishra</span>
            <RoleRotator />
          </span>
        </h1>
        <p className="lede rv">
          I build systems that show where they break: anomaly detection on Indian Navy telemetry, a risk engine that publishes its own misses, and a market built to break AI trading agents. Now reading for an <b>MSc in FinTech at Frankfurt School</b>.
        </p>
        <div className="heromet rv">
          <div>
            <p className="hm-k">Based in Frankfurt</p>
            <p className="mono">{coords(frankfurt)}</p>
          </div>
          <div>
            <p className="hm-k">Working across</p>
            <HeroThreads />
          </div>
          <ScrollBadge />
        </div>
        <p className="cta rv">
          <a href="#work">See the work</a>
          <a href="#path">Follow the path</a>
          {hasCv && <a href={site.cvPath} download>CV</a>}
          <a href={site.github}>GitHub</a>
          <a href={site.linkedin}>LinkedIn</a>
        </p>
        <TrailerButton variant="reduced-banner" />
      </div>
    </section>
  );
}
