/** Pure rules: state, the link, colour themes and the composer behind "Surprise me". */
export const BEHAVIOURS = ['Breath', 'Slices', 'Gravity', 'Rubber', 'Echo', 'Orbit', 'Tide', 'Shatter', 'Swarm', 'Eclipse'] as const;
export const LOOPS = [true, true, false, false, true, true, true, true, true, true];
export const FORMATS = [['Full', 0], ['Square', 1], ['Poster', Math.SQRT1_2], ['Story', 9 / 16], ['Wide', 16 / 9]] as const;
export const ALIGNS = ['Left', 'Centre', 'Right'] as const;
/** paper, ink, accent */
export const THEMES = [
  { name: 'Proof', paper: '#FFFFFF', ink: '#0A0A0A', acc: '#0038FF' },
  { name: 'Electric', paper: '#0038FF', ink: '#FFFFFF', acc: '#D8FF3D' },
  { name: 'Night', paper: '#0B0B0D', ink: '#F4F1EA', acc: '#5C86FF' },
  { name: 'Signal', paper: '#FF4B1F', ink: '#140500', acc: '#FFF3E6' },
  { name: 'Bottle', paper: '#0E3527', ink: '#F4ECCB', acc: '#FF8FB1' },
  { name: 'Butter', paper: '#FFE04A', ink: '#141414', acc: '#0038FF' },
] as const;

export interface Axis { tag: string; lo: number; hi: number; rest: number }
/** `axes` are the two a letter breathes on; `heavy` marks faces solid enough to be cut up or filled with marks. */
export const FACES = [
  { name: 'Roboto Flex', fixed: '"opsz" 144', weight: 860, axes: [{ tag: 'wght', lo: 100, hi: 1000, rest: 860 }, { tag: 'wdth', lo: 30, hi: 151, rest: 92 }] },
  { name: 'Anybody', fixed: '', weight: 800, axes: [{ tag: 'wght', lo: 100, hi: 900, rest: 800 }, { tag: 'wdth', lo: 50, hi: 150, rest: 100 }] },
  { name: 'Fraunces', fixed: '"opsz" 144', weight: 800, axes: [{ tag: 'wght', lo: 100, hi: 900, rest: 800 }, { tag: 'SOFT', lo: 0, hi: 100, rest: 50 }] },
  { name: 'Recursive', fixed: '', weight: 900, axes: [{ tag: 'wght', lo: 300, hi: 1000, rest: 900 }, { tag: 'CASL', lo: 0, hi: 1, rest: 0 }] },
  { name: 'Climate Crisis', fixed: '', weight: 400, axes: [{ tag: 'YEAR', lo: 1979, hi: 2050, rest: 1979 }, { tag: 'YEAR', lo: 1979, hi: 2050, rest: 1979 }] },
] as const satisfies readonly { name: string; fixed: string; weight: number; axes: readonly Axis[] }[];

export interface State { text: string; b: number; face: number; theme: number; format: number; repeat: number; align: number; amount: number; speed: number }
export const START: State = { text: 'loud', b: 0, face: 0, theme: 0, format: 0, repeat: 1, align: 1, amount: 0.7, speed: 0.4 };
export const MAX_TEXT = 60;

export const two = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
const int = (v: string | null, lo: number, hi: number, d: number) => { const n = v === null || v === '' ? NaN : Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const unit = (v: string | null, d: number) => { const n = v === null || v === '' ? NaN : Number(v); return Number.isFinite(n) ? two(n / 100) : d; };

export function toHash(s: State): string {
  return '#' + new URLSearchParams({ t: s.text, b: `${s.b}`, f: `${s.face}`, c: `${s.theme}`, o: `${s.format}`, r: `${s.repeat}`, a: `${s.align}`, m: `${Math.round(s.amount * 100)}`, s: `${Math.round(s.speed * 100)}` });
}
export function fromHash(hash: string): State {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  return {
    text: (p.get('t') ?? START.text).slice(0, MAX_TEXT),
    b: int(p.get('b'), 0, BEHAVIOURS.length - 1, START.b),
    face: int(p.get('f'), 0, FACES.length - 1, START.face),
    theme: int(p.get('c'), 0, THEMES.length - 1, START.theme),
    format: int(p.get('o'), 0, FORMATS.length - 1, START.format),
    repeat: int(p.get('r'), 1, 7, START.repeat),
    align: int(p.get('a'), 0, 2, START.align),
    amount: unit(p.get('m'), START.amount),
    speed: unit(p.get('s'), START.speed),
  };
}

export function contrast(a: string, b: string): number {
  const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Per behaviour: faces that survive it, how often it may repeat, and the range of "how much" that reads well. */
const RULES: { faces: number[]; repeats: number[]; amount: [number, number]; speed: [number, number] }[] = [
  { faces: [0, 1, 2], repeats: [1, 1, 3, 5], amount: [0.7, 1], speed: [0.2, 0.5] },
  { faces: [0, 1, 3, 4], repeats: [1, 1, 3], amount: [0.3, 0.6], speed: [0.15, 0.45] },
  { faces: [0, 1, 2, 3], repeats: [3, 4], amount: [0.45, 0.8], speed: [0.3, 0.6] },
  { faces: [0, 1, 3], repeats: [1], amount: [0.75, 1], speed: [0.3, 0.6] },
  { faces: [0, 1, 2, 3], repeats: [1], amount: [0.45, 0.85], speed: [0.2, 0.45] },
  { faces: [0, 1, 3], repeats: [1, 1, 3], amount: [0.2, 0.8], speed: [0.1, 0.35] },
  { faces: [0, 1, 3], repeats: [1], amount: [0.35, 0.75], speed: [0.2, 0.5] },
  { faces: [0, 1, 3, 4], repeats: [1, 1, 2], amount: [0.3, 0.6], speed: [0.2, 0.4] },
  { faces: [0, 1, 4], repeats: [1, 1, 2], amount: [0.35, 0.65], speed: [0.2, 0.45] },
  { faces: [0, 1, 3, 4], repeats: [1, 1, 2], amount: [0.45, 0.8], speed: [0.2, 0.4] },
];

/** Composes a poster from rules, keeping the words. `rand` returns [0, 1). */
export function surprise(prev: State, rand: () => number): State {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const between = ([lo, hi]: [number, number]) => two(lo + rand() * (hi - lo));
  const b = pick(BEHAVIOURS.map((_, i) => i).filter((i) => i !== prev.b));
  const rule = RULES[b];
  const theme = pick(THEMES.map((_, i) => i).filter((i) => i !== prev.theme && contrast(THEMES[i].paper, THEMES[i].ink) >= 4.5));
  const words = prev.text.trim().split(/\s+/).length;
  // long sentences are already a texture; stacking them again turns to mud
  const repeat = prev.text.length > 14 || words > 2 ? 1 : pick(rule.repeats);
  return { ...prev, b, theme, repeat, face: pick(rule.faces), align: words > 1 ? pick([0, 1, 1, 2]) : 1, amount: between(rule.amount), speed: between(rule.speed) };
}
