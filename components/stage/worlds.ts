import type { World } from './bridge';

export interface WorldLook { c: string; c2: string; alpha: number; size: number; add: boolean }

/** Work palettes. "apex" is the approved default; "ember" is switchable from the palette. */
export const WORK_PALETTES = {
  apex: { c: '#45E0BC', c2: '#FF5A45' },
  ember: { c: '#FF4A1C', c2: '#FFC857' },
} as const;
export type WorkPalette = keyof typeof WORK_PALETTES;

export function worldLook(world: World, palette: WorkPalette = 'apex'): WorldLook {
  switch (world) {
    case 'path': return { c: '#9DB8FF', c2: '#FFFFFF', alpha: 1, size: 13, add: true };
    case 'work': return { ...WORK_PALETTES[palette], alpha: 1, size: 13, add: true };
    case 'side': return { c: '#2A1426', c2: '#B8432F', alpha: 0.95, size: 19, add: false };
    default: return { c: '#0E0E0E', c2: '#0E0E0E', alpha: 0.9, size: 17, add: false };
  }
}
