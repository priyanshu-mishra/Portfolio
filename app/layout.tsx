import type { Metadata, Viewport } from 'next';
import { Archivo, Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import { Stage } from '@/components/stage/Stage';
import { Header } from '@/components/chrome/Header';
import { Hud } from '@/components/chrome/Hud';
import { Palette } from '@/components/chrome/Palette';
import { DebugPill } from '@/components/chrome/DebugPill';
import { StageControls } from '@/components/chrome/StageControls';
import { TrailerModal } from '@/components/chrome/TrailerModal';
import { Cursor } from '@/components/chrome/Cursor';
import { Intro } from '@/components/chrome/Intro';
import { saved } from '@/lib/articles';
import { projectsInOrder } from '@/lib/content';
import { site } from '@/content/site';
import './globals.css';

const serif = Instrument_Serif({ weight: '400', style: ['normal', 'italic'], subsets: ['latin'], variable: '--font-instrument-serif', display: 'swap' });
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });
const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
const geistMono = Geist_Mono({ weight: ['400', '500'], subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });

const homeDescription = 'I’m a FinTech master’s student in Frankfurt who learns by building: risk models, a simulated stock market, AI tools, games and instruments.';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { template: `%s · ${site.name}`, default: site.name },
  description: homeDescription,
  applicationName: site.name,
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  keywords: ['Priyanshu Mishra', 'AI safety', 'AI', 'risk', 'FinTech', 'Frankfurt School', 'market simulation', 'telemetry'],
  openGraph: {
    type: 'website',
    siteName: site.name,
    locale: 'en_GB',
    title: site.name,
    description: homeDescription,
    videos: [{ url: '/trailer.mp4', width: 1280, height: 720, type: 'video/mp4' }],
  },
  twitter: { card: 'summary_large_image', title: site.name, description: homeDescription },
};

export const viewport: Viewport = { themeColor: '#FFFFFF' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const projects = projectsInOrder().map((p) => ({ title: p.title, slug: p.slug, index: p.terrainIndex, about: `${p.summary} ${p.label} ${p.ribbon} ${p.caveat}` }));
  const notes = saved.map((n) => ({ title: n.title, url: n.url, date: n.date }));
  return (
    <html lang="en" className={`${serif.variable} ${archivo.variable} ${geist.variable} ${geistMono.variable}`}>
      <body data-world="about">
        <Intro />
        <Stage />
        <a className="skip" href="#main-content">Skip to text</a>
        <Header />
        <Hud />
        {children}
        <div className="grain" aria-hidden="true" />
        <Palette projects={projects} notes={notes} />
        <StageControls />
        <TrailerModal />
        <DebugPill />
        <Cursor />
      </body>
    </html>
  );
}
