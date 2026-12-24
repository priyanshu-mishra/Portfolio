import type { World } from './bridge';
import type { FormId } from './forms';

export interface WorldLook { c: string; c2: string; alpha: number; size: number; add: boolean }

/** Work palettes. "apex" is the approved default; "ember" is switchable from the palette. */
export const WORK_PALETTES = {
  apex: { c: '#45E0BC', c2: '#FF5A45' },
  ember: { c: '#FF4A1C', c2: '#FFC857' },
} as const;
export type WorkPalette = keyof typeof WORK_PALETTES;

/** Each project's two colours: calm first, then the thing to look at. */
export const PROJECT_COLORS = [
  ['#45E0BC', '#FF5A45'], ['#35D6AE', '#FF5340'], ['#46C6E8', '#FF6A4D'], ['#5E92FF', '#FFC04D'], ['#8E7BFF', '#46F0B0'], ['#5C9BFF', '#8CF5CF'], ['#C3D0FF', '#FE7C3E'], ['#AEBBD8', '#FFD27A'],
] as const;

/** Some of the hero's forms bring their own ink. */
const HERO_LOOK: Partial<Record<FormId, readonly [string, string]>> = {
  ai: ['#1B2A6B', '#E4560A'], safety: ['#14151C', '#E2341A'], marbles: ['#1A1D2B', '#D9200F'], tides: ['#1238B8', '#E4571B'], lens: ['#6E90FF', '#FFB040'], portrait: ['#7A808C', '#7A808C'], chimes: ['#2E8C96', '#F0A020'],
};

/** Each toy in the playground brings its own two colours; `add` is for dark pages, where dots glow. */
const TOY_LOOK: Partial<Record<FormId, readonly [c: string, c2: string, add: boolean]>> = {
  waves: ['#8A5CFF', '#FF8A5C', true], iris: ['#FF3B2A', '#FFE0B8', true],
  table: ['#1F1147', '#D92E1C', false], pages: ['#CFE6C8', '#F2C14E', true], frame: ['#FFFFFF', '#FFE14D', true],
};

export function worldLook(world: World, palette: WorkPalette = 'apex', proj = -1, toy: FormId = 'waves', hero: FormId = 'network'): WorldLook {
  switch (world) {
    case 'path': return { c: '#9DB8FF', c2: '#FFFFFF', alpha: 1, size: 13, add: true };
    case 'work': {
      const P = palette === 'apex' ? PROJECT_COLORS[proj] : undefined;
      return { ...(P ? { c: P[0], c2: P[1] } : palette === 'apex' ? { c: '#8FA0D8', c2: '#FFD08A' } : WORK_PALETTES[palette]), alpha: P ? (proj === 1 ? 0.95 : 0.62) : 0.8, size: P ? (proj === 1 ? 17 : 11) : 12, add: true };
    }
    case 'side': { const T = TOY_LOOK[toy] ?? TOY_LOOK.waves!; return { c: T[0], c2: T[1], alpha: T[2] ? 0.75 : 0.9, size: T[2] ? 13 : 15, add: T[2] }; }
    default: { const H = HERO_LOOK[hero]; return { c: H?.[0] ?? '#0B0C10', c2: H?.[1] ?? '#D23A1C', alpha: 0.9, size: hero === 'network' ? 15 : 13, add: false }; }
  }
}
