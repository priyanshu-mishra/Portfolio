export const site = {
  name: 'Priyanshu Mishra',
  /** Canonical origin; metadataBase, sitemap and robots resolve against it. */
  url: 'https://priyanshumishra.com',
  now: 'Currently: MSc FinTech @ Frankfurt School. Researching FLAP-D data-centre debt',
  github: 'https://github.com/priyanshu-mishra',
  linkedin: 'https://www.linkedin.com/in/priyanshu-mishra-/',
  /** Not supplied yet. While undefined, every email action is hidden. */
  email: undefined as string | undefined,
  /** Shown only when public/cv.pdf exists at build time (see next.config.ts). */
  cvPath: '/cv.pdf',
} as const;

/** True when public/cv.pdf existed when the site was built. */
export const hasCv = process.env.NEXT_PUBLIC_HAS_CV === '1';
/** First file found in public/audio at build time, or empty. */
export const audioSrc = process.env.NEXT_PUBLIC_AUDIO_SRC || '';
