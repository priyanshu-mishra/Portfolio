import type { World } from './bridge';

export interface WorldLook { c: string; c2: string; alpha: number; size: number; add: boolean }

/** Work palettes. "apex" is the approved default; "ember" is switchable from the palette. */
export const WORK_PALETTES = {
  apex: { c: '#45E0BC', c2: '#FF5A45' },
  ember: { c: '#FF4A1C', c2: '#FFC857' },
} as const;
export type WorkPalette = keyof typeof WORK_PALETTES;

/** Each project's two colours: calm first, then the thing to look at. */
export const PROJECT_COLORS = [
  ['#45E0BC', '#FF5A45'], ['#35D6AE', '#FF5340'], ['#46C6E8', '#FF6A4D'], ['#5E92FF', '#FFC04D'], ['#8E7BFF', '#46F0B0'], ['#5C9BFF', '#8CF5CF'],
] as const;

export function worldLook(world: World, palette: WorkPalette = 'apex', proj = -1): WorldLook {
  switch (world) {
    case 'path': return { c: '#9DB8FF', c2: '#FFFFFF', alpha: 1, size: 13, add: true };
    case 'work': {
      const P = palette === 'apex' ? PROJECT_COLORS[proj] : undefined;
      return { ...(P ? { c: P[0], c2: P[1] } : WORK_PALETTES[palette]), alpha: P ? 0.62 : 1, size: P ? 11 : 13, add: true };
    }
    case 'side': return { c: '#2A1426', c2: '#B8432F', alpha: 0.95, size: 19, add: false };
    default: return { c: '#0B0C10', c2: '#D23A1C', alpha: 0.9, size: 15, add: false };
  }
}
