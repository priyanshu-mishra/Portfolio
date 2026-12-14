import { About } from '@/components/hub/About';
import { Path } from '@/components/hub/Path';
import { Work } from '@/components/hub/Work';
import { Side } from '@/components/hub/Side';
import { Contact } from '@/components/hub/Contact';
import { HubControllerLazy } from '@/components/hub/HubControllerLazy';
import Link from 'next/link';
import type { Metadata } from 'next';
import { site } from '@/content/site';

const title = `${site.name} · Engineer, MSc FinTech`;
const description = 'Engineer and MSc FinTech student at Frankfurt School, building risk engines, market simulators and real-time telemetry.';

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
  affiliation: { '@type': 'CollegeOrUniversity', name: 'Frankfurt School of Finance & Management' },
};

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
        <Contact />
      </main>
      <p className="note mono">Coastlines: Natural Earth, public domain. <Link href="/colophon">Colophon</Link></p>
      <HubControllerLazy />
    </>
  );
}
