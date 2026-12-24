/** Shared words: a tune, the orchestra that can play it, and note names. Times are in beats, pitches are MIDI numbers. */
export interface Note { m: number; t: number; d: number }
export interface Tune { notes: Note[]; bpm: number }

export type Sec = 'vn1' | 'vn2' | 'va' | 'vc' | 'cb' | 'fl' | 'ob' | 'cl' | 'bn' | 'hn' | 'tpt' | 'tbn' | 'tba' | 'harp' | 'hpd' | 'glock' | 'timp' | 'snare' | 'bd' | 'cym';
/** name, lowest and highest written note, General MIDI program (percussion: its drum key), recordings, stereo place. */
export const ORCH: Record<Sec, { name: string; lo: number; hi: number; gm: number; set?: string; pan: number; drum?: boolean }> = {
  vn1: { name: 'First violins', lo: 55, hi: 93, gm: 40, set: 'violin', pan: -0.6 },
  vn2: { name: 'Second violins', lo: 55, hi: 88, gm: 40, set: 'violin', pan: -0.3 },
  va: { name: 'Violas', lo: 48, hi: 81, gm: 41, set: 'viola', pan: 0.25 },
  vc: { name: 'Cellos', lo: 36, hi: 72, gm: 42, set: 'cello', pan: 0.55 },
  cb: { name: 'Double basses', lo: 28, hi: 55, gm: 43, set: 'upright', pan: 0.72 },
  fl: { name: 'Flutes', lo: 60, hi: 93, gm: 73, set: 'flute', pan: -0.12 },
  ob: { name: 'Oboes', lo: 58, hi: 88, gm: 68, set: 'oboe', pan: 0.12 },
  cl: { name: 'Clarinets', lo: 52, hi: 86, gm: 71, set: 'clarinet', pan: -0.08 },
  bn: { name: 'Bassoons', lo: 36, hi: 67, gm: 70, set: 'bassoon', pan: 0.18 },
  hn: { name: 'Horns', lo: 41, hi: 74, gm: 60, set: 'horn', pan: -0.4 },
  tpt: { name: 'Trumpets', lo: 55, hi: 81, gm: 56, set: 'trumpet', pan: 0.2 },
  tbn: { name: 'Trombones', lo: 40, hi: 70, gm: 57, set: 'trombone', pan: 0.45 },
  tba: { name: 'Tuba', lo: 29, hi: 55, gm: 58, set: 'tuba', pan: 0.6 },
  harp: { name: 'Harp', lo: 36, hi: 91, gm: 46, set: 'harp', pan: -0.7 },
  hpd: { name: 'Harpsichord', lo: 36, hi: 86, gm: 6, set: 'harpsichord', pan: -0.5 },
  glock: { name: 'Glockenspiel', lo: 79, hi: 103, gm: 9, set: 'glockenspiel', pan: -0.55 },
  timp: { name: 'Timpani', lo: 40, hi: 55, gm: 47, pan: -0.2 },
  snare: { name: 'Side drum', lo: 0, hi: 127, gm: 38, pan: -0.05, drum: true },
  bd: { name: 'Bass drum', lo: 0, hi: 127, gm: 36, pan: 0.05, drum: true },
  cym: { name: 'Cymbals', lo: 0, hi: 127, gm: 49, pan: 0.1, drum: true },
};
export const SECS = Object.keys(ORCH) as Sec[];

export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** The nearest octave of a note that the instrument has. */
export const fit = (m: number, s: Sec) => { const { lo, hi } = ORCH[s]; while (m < lo) m += 12; while (m > hi) m -= 12; return m; };

export const PC = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteName = (m: number) => `${PC[mod(m, 12)]}${Math.floor(m / 12) - 1}`;
