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
