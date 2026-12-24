import { About } from '@/components/hub/About';
import { Path } from '@/components/hub/Path';
import { Work } from '@/components/hub/Work';
import { Side } from '@/components/hub/Side';
import { Kit } from '@/components/kit/Kit';
import { Contact } from '@/components/hub/Contact';
import { HubControllerLazy } from '@/components/hub/HubControllerLazy';
import type { Metadata } from 'next';
import { site } from '@/content/site';

const title = `${site.name} · Builder, MSc FinTech student`;
const description = 'I’m a FinTech master’s student in Frankfurt who learns by building: risk models, a simulated stock market, AI tools, games and instruments.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/' },
  openGraph: { type: 'profile', siteName: site.name, locale: 'en_GB', url: '/', title, description, firstName: 'Priyanshu', lastName: 'Mishra' },
  twitter: { card: 'summary_large_image', title, description },
};

/** Person schema for search engines; facts only from content/site.ts. */
const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: site.name,
  url: site.url,
  sameAs: [site.github, site.linkedin],
  jobTitle: 'MSc FinTech student',
  knowsAbout: ['AI safety', 'financial risk', 'machine learning', 'market simulation', 'interface design'],
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'NYU Abu Dhabi' },
  affiliation: { '@type': 'CollegeOrUniversity', name: 'Frankfurt School of Finance & Management' },
};

/** Real commit subjects from this repository, shown on the laptop in the kit scene. */
const LOG = [
  'Solid scenes for Aegis: risk, Apex Arena and Better with Less, in both engines',
  'Shorter Work on phones, six side quests on the home page, log',
  'Live sites for every side quest, a 5 s opening, one log and one set of agent instructions, corrected claims, scroll fixes',
  'Hum it, new Risk, Sound and Photography scenes, a preview for every project, a CV page, three posts, review fixes',
  'Log: history clean-up',
  'Plain-language rewrite, AI and AI safety in the hero, Veritas, deeper Tells, recorded instruments in One line, blog published',
  'Crease, the last of nine rooms; shelf lettering, new film, checks and log',
  'One line: draw a line, a band plays it',
  'What time is it: twelve clocks; build log entry 11',
  'Seven rooms finished, a lit thread through Work, softer boundaries, brighter Apex',
  'Living forms, dusk between sections, Work on one thread, Better with Less; new rooms in progress',
  'New film, log, handoff and ideas',
  'Projects: see-through rooms, recorded previews and live demos in place',
  'Opening as a flight through a galaxy, a network hero and a globe that answers the hand',
  'Writing: sources, figures, feed, three marked drafts and the post prompt',
  'Eight side-quest rooms and the shelf that leads to them',
  'Fix project readouts, tighten the playground, new film, handoff, audit and ideas',
  'Side quests: an interactive playground, marked drafts and corrected claims',
  'Path and projects: city models, six data-built scenes and full-screen rooms',
  'Path: a denser globe, and real city models in place of the photo tiles',
  'Opening: stars collapse, burst into white and land as the name and portrait',
  'Checkpoint: review, spec, prototypes and handoff notes before the build',
];

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd).replace(/</g, '\\u003c') }}
      />
      <main id="main-content" tabIndex={-1}>
        <About />
        <Path />
        <Work />
        <Side />
        <Kit log={LOG} />
        <Contact />
      </main>
      <HubControllerLazy />
    </>
  );
}
