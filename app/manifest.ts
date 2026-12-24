import type { MetadataRoute } from 'next';
import { site } from '@/content/site';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name, short_name: 'Priyanshu', description: 'Things built by Priyanshu Mishra: risk models, market simulators, games and instruments.',
    start_url: '/', display: 'browser', background_color: '#FFFFFF', theme_color: '#FFFFFF',
    icons: [{ src: '/icon.svg', type: 'image/svg+xml', sizes: 'any' }, { src: '/apple-icon.png', type: 'image/png', sizes: '180x180' }],
  };
}
