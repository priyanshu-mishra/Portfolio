'use client';

import dynamic from 'next/dynamic';

/**
 * The hub's scroll wiring (GSAP + ScrollTrigger) loads after hydration, so it stays out of
 * the first-load bundle. Text is server HTML and is readable before it arrives.
 */
export const HubControllerLazy = dynamic(() => import('./HubController').then((m) => m.HubController), { ssr: false });
