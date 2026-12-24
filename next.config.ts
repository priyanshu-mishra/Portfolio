import type { NextConfig } from 'next';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { withContentCollections } from '@content-collections/next';

const root = process.cwd();
const publicDir = join(root, 'public');
const audioDir = join(publicDir, 'audio');
const audio = existsSync(audioDir) ? readdirSync(audioDir).filter((f) => /\.(mp3|m4a|ogg|wav|webm)$/i.test(f)).sort() : [];

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Owner inputs, resolved at build time: actions are hidden, never faked, until the files exist.
  env: {
    NEXT_PUBLIC_HAS_CV: existsSync(join(publicDir, 'cv.pdf')) ? '1' : '',
    NEXT_PUBLIC_AUDIO_SRC: audio[0] ? `/audio/${audio[0]}` : '',
  },
  poweredByHeader: false,
  async redirects() { return [{ source: '/side/sympathetic', destination: '/side/hum', permanent: true },
    // the blog moved to its own site
    { source: '/writing/:slug', destination: 'https://priyanshu-mishra.github.io/loose-threads/:slug/', permanent: false }, { source: '/feed.xml', destination: 'https://priyanshu-mishra.github.io/loose-threads/feed.xml', permanent: false }]; },
  async headers() {
    const keep = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];
    return [
      { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
      { source: '/fonts/:path*', headers: keep }, { source: '/cursors/:path*', headers: keep }, { source: '/audio-kits/:path*', headers: keep },
    ];
  },
  turbopack: {
    root,
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default withContentCollections(nextConfig);
