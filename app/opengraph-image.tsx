import { shareImage, size } from '@/lib/share';
import { site } from '@/content/site';

export const dynamic = 'force-static';

export { size };
export const alt = `${site.name}: builder and MSc FinTech student at Frankfurt School`;
export const contentType = 'image/png';

export default function Image() { return shareImage(); }
