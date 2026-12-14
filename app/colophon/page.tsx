import type { Metadata } from 'next';
import { RoomIntent } from '@/components/room/RoomIntent';
import { Sidenote } from '@/components/mdx/Sidenote';
import { TrailerButton } from '@/components/chrome/TrailerButton';
import { site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: engineer and MSc FinTech student at Frankfurt School` };

const description = 'How this site is built: one WebGL particle system, a one-bit Natural Earth coastline, MDX content and a static Next.js build.';

export const metadata: Metadata = {
  title: 'Colophon',
  description,
  alternates: { canonical: '/colophon' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/colophon', title: `Colophon · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `Colophon · ${site.name}`, description, images: [shareImage] },
};

export default function Colophon() {
  return (
    <main id="main-content" tabIndex={-1} className="room" data-world="about">
      <RoomIntent world="about" shape={4} />
      <article className="tufte"><div className="flow">
        <header className="room-head">
          <p className="mono">Colophon</p>
          <h1 className="d">How this is built</h1>
        </header>

        <h2>One body</h2>
        <p>
          Everything that moves is one WebGL particle system of 26,000 points, mounted once for the whole visit.
          It morphs between five target shapes: a shell for About, a globe for Path, a terrain for Work, rings for Side quests and a line for Contact, Writing and this page.
          The terrain re-forms per project, and the point sprite crossfades between a round dot, a square data pixel and a hollow ring.<Sidenote>Pages never touch three.js. They write small scene intents to a shared bridge; the frame loop reads them, so nothing re-renders at 60 fps.</Sidenote>
        </p>

        <h2>The coastline</h2>
        <p>
          The globe’s land is a 360 × 180 one-bit raster rasterised from Natural Earth (public domain), stored as base64: one bit per degree of latitude and longitude.
          Points are placed on a Fibonacci sphere and kept where the bit is set; the rest of the budget draws the graticule.
        </p>

        <h2>The GLSL guard</h2>
        <p>
          <code>scripts/check-glsl.mjs</code> runs before every build and fails it if any <code>smoothstep(a, b, x)</code> with literal edges has <code>a ≥ b</code>.
          A reversed smoothstep is undefined in GLSL; on one GPU it produced NaN and invisible particles. Reverse fades are written <code>1.0 − smoothstep(lo, hi, x)</code>.
        </p>

        <h2>Content</h2>
        <p>
          Project rooms and notes are MDX files with Zod-validated frontmatter, compiled by content-collections at build time.
          The site is a statically generated Next.js app; the three.js chunk loads after idle and only when WebGL2 is available.
        </p>

        <h2>Return visits</h2>
        <p>A return visit shows what changed since your last one. The date is kept in your browser’s localStorage and is never sent anywhere.</p>

        <h2>Type</h2>
        <p>Instrument Serif for display, Archivo on its width axis for Work, Geist for text and Geist Mono for figures and labels.</p>

        <h2>Instruments, sound and accessibility</h2>
        <p>
          Depth maps for the opening silhouette and globe city dioramas are pre-computed locally with Depth Anything V2 Small; no depth model ships to visitors.
          Press <code>R</code> to toggle the provenance receipts layer linking visible metrics back to their stage sets, or <code>Shift+S</code> to trigger the 3D stress test.
          The Web Audio soundscape stays off until you switch it on in the header or palette; Android devices use the Vibration API on key triggers, while iOS Safari exposes no web haptics.
          An agent-readable summary of all sourced facts and caveats lives at <a href="/llms.txt">/llms.txt</a>, and an auto-generated 30 s capture of the WebGL stage sits at <a href="/trailer.mp4">/trailer.mp4</a> (<TrailerButton variant="cta" label="watch the 30 s film" />).
        </p>

        <h2>Credits</h2>
        <p>
          Coastlines: Natural Earth, public domain. The Aegis: risk chart uses the study’s own published series, MIT licence.
          Built with Next.js, React, three.js, GSAP and cmdk.
        </p>
      </div></article>
    </main>
  );
}
