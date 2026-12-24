import Link from 'next/link';
import type { Metadata } from 'next';
import { RoomIntent } from '@/components/room/RoomIntent';
import { Sidenote } from '@/components/mdx/Sidenote';
import { TrailerButton } from '@/components/chrome/TrailerButton';
import { site } from '@/content/site';

/** Child segments that set openGraph/twitter replace the parent's, so the root share image is restated. */
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: `${site.name}: builder and MSc FinTech student at Frankfurt School` };

const description = 'How this site is built: one WebGL particle system, a one-bit Natural Earth coastline, MDX content and a static Next.js build.';

export const metadata: Metadata = {
  title: 'How this is made',
  description,
  alternates: { canonical: '/colophon' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB', url: '/colophon', title: `How this is made · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `How this is made · ${site.name}`, description, images: [shareImage] },
};

export default function Colophon() {
  return (
    <main id="main-content" tabIndex={-1} className="room" data-world="about">
      <RoomIntent world="about" shape={4} />
      <article className="tufte"><div className="flow">
        <header className="room-head">
          <h1 className="d">How this site is made</h1>
        </header>

        <h2>One body</h2>
        <p>
          Everything that moves is one WebGL particle system, mounted once for the whole visit. It uses between 26,000 and 147,000 points, depending on what your graphics chip can hold.
          The same points become a network, a portrait, a globe, eight project scenes, five toys and a line. Many of these shapes are never finished: a small program on the graphics chip works out where every point should be in each frame, from the time, your pointer and the project’s own data, and a spring pulls the point there.<Sidenote>Pages never touch three.js. They write small scene intents to a shared bridge; the frame loop reads them, so nothing re-renders at 60 fps.</Sidenote>
        </p>

        <h2>The map in the opening</h2>
        <p>
          The network on the first screen is the site itself. Each named node is a project, place, toy or room, and each link is a thread they share.
          Every build compares it with the project files and stops if they disagree.
        </p>

        <h2>Between the sections</h2>
        <p>
          The line between two sections is a horizon tied to your scroll. Each point is ink above it and light below it, decided pixel by pixel, which is how the network can turn into the globe while night comes up behind it.
        </p>

        <h2>Sixteen side quests</h2>
        <p>
          Each room under <Link href="/side">side quests</Link> is its own small program with its own type and colours, loaded only when you open it. The particles sleep while one is open.
          Most sounds are made in your browser. One line and Hum it also play recorded instruments from open libraries, credited in both rooms. Small rules runs on WebGPU where the browser has it, and on the processor where it does not.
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
        <p>Instrument Serif for display, Archivo on its width axis for Work and Geist for everything you read.</p>

        <h2>Instruments, sound and accessibility</h2>
        <p>
          The relief in the portrait comes from a depth map computed once with Depth Anything V2 Small; no depth model ships to visitors.
          Press <code>Shift+R</code> to mark the figures that come from a source, or <code>Shift+S</code> to stress-test the page.
          The drum machine in the playground is synthesised in your browser, with no samples.
          The Web Audio soundscape stays off until you switch it on in the header or palette; Android devices use the Vibration API on key triggers, while iOS Safari exposes no web haptics.
          An agent-readable summary of all sourced facts and caveats lives at <a href={`${process.env.NEXT_PUBLIC_BASE}/llms.txt`}>/llms.txt</a>, and an auto-generated 30 s capture of the WebGL stage sits at <a href={`${process.env.NEXT_PUBLIC_BASE}/trailer.mp4`}>/trailer.mp4</a> (<TrailerButton variant="cta" label="watch the 30 s film" />).
        </p>

        <h2>Credits</h2>
        <p>
          Coastlines: Natural Earth, public domain. The Aegis: risk chart uses the study’s own published series, MIT licence.
          Built with Next.js, React, three.js, GSAP, cmdk and vgpu. City models: © OpenStreetMap contributors, ODbL.
        </p>
      </div></article>
    </main>
  );
}
