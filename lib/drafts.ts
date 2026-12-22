/** Placeholder writing shows while developing, never in a production build, unless NEXT_PUBLIC_SHOW_DRAFTS=1. */
export const SHOW_DRAFTS = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_SHOW_DRAFTS === '1';
