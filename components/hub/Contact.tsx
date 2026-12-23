import { hasCv, site } from '@/content/site';
import { EmailAction } from './EmailAction';
import { Openers } from './Openers';
import { StressButton } from './StressButton';
import { TrailerButton } from '@/components/chrome/TrailerButton';

export function Contact() {
  return (
    <section id="contact" data-world="about" data-stage>
      <h2 className="d rv">Your move.</h2>
      <p className="lede rv">The hardest part of an email is the first line, so I’ve written it for you. Pick one.</p>
      <Openers />
      <p className="cta rv">
        {site.email && <EmailAction email={site.email} label="Copy my email" />}
        {hasCv && <a href={site.cvPath} download>CV</a>}
        <a href={site.github}>GitHub</a>
        <a href={site.linkedin}>LinkedIn</a>
        <TrailerButton variant="cta" label="Watch the 30-second film" />
        <StressButton />
      </p>
    </section>
  );
}
