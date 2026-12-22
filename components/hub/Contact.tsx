import { hasCv, site } from '@/content/site';
import { EmailAction } from './EmailAction';
import { StressButton } from './StressButton';
import { NowLine } from '@/components/chrome/NowLine';
import { TrailerButton } from '@/components/chrome/TrailerButton';

export function Contact() {
  return (
    <section id="contact" data-world="about" data-stage>
      <p className="mono rv">Contact</p>
      <h2 className="d rv">Say hello.</h2>
      <p className="lede rv" style={{ margin: '0 auto' }}>If you’re hiring for risk, quant research or systems work, or you just think something here is wrong, write to me.</p>
      <p className="cta rv">
        {site.email && <EmailAction email={site.email} />}
        {hasCv && <a href={site.cvPath} download>CV</a>}
        <a href={site.github}>GitHub</a>
        <a href={site.linkedin}>LinkedIn</a>
        <TrailerButton variant="cta" label="30 s film" />
        <StressButton />
      </p>
      <p className="rv nowrow"><NowLine /></p>
    </section>
  );
}
