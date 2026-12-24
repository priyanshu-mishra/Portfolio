import type { Metadata } from 'next';
import { Cv } from '@/components/cv/Cv';
import { RoomIntent } from '@/components/room/RoomIntent';
import { site } from '@/content/site';
import './cv.css';

const description = 'MSc FinTech (Risk Management) student at Frankfurt School. Risk models, market simulators and AI tools, with a link beside each one so you can check it.';
const shareImage = { url: '/opengraph-image', width: 1200, height: 630, alt: site.name };

export const metadata: Metadata = {
  title: 'CV', description, alternates: { canonical: '/cv' },
  openGraph: { type: 'profile', siteName: site.name, locale: 'en_GB', url: '/cv', title: `CV · ${site.name}`, description, images: [shareImage] },
  twitter: { card: 'summary_large_image', title: `CV · ${site.name}`, description, images: [shareImage] },
};

export default function Page() {
  return <main id="main-content" tabIndex={-1} className="room cv-page" data-world="about"><RoomIntent world="about" shape={4} /><Cv /></main>;
}
