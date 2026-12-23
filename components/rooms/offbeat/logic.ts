/** Pure logic for Offbeat: the pattern, the timing maths, the four grooves and the URL hash. */

export const VOICES = ['Kick', 'Snare', 'Hat', 'Bass', 'Chord'] as const;
export const PARAMS = ['tune', 'decay', 'tone', 'push'] as const;
export type Param = (typeof PARAMS)[number];
export type Params = Record<Param, number>;
export const RANGE: Record<Param | 'tempo' | 'swing' | 'human', [number, number]> = {
  tune: [-12, 12], decay: [0, 100], tone: [0, 100], push: [-40, 40], tempo: [60, 180], swing: [50, 75], human: [0, 20],
};
export interface Pattern { steps: number[]; locks: Record<string, Partial<Params>> } // steps: one 16-bit mask per voice
export interface State { tempo: number; swing: number; human: number; voices: Params[]; patterns: Pattern[]; chain: number[] }

export const has = (p: Pattern, v: number, s: number) => (p.steps[v] & (1 << s)) !== 0;
export const lockKey = (v: number, s: number) => `${v}.${s}`;
export const paramsAt = (st: State, p: number, v: number, s: number): Params => ({ ...st.voices[v], ...st.patterns[p].locks[lockKey(v, s)] });

/* ---------- time ---------- */
export const stepSeconds = (tempo: number) => 60 / tempo / 4;
/** Swing moves the second sixteenth of each pair to `swing` percent of the pair. 50 is straight. */
export const swingSeconds = (step: number, swing: number, tempo: number) => (step % 2 ? (swing / 50 - 1) * stepSeconds(tempo) : 0);
/** A repeatable number from -1 to 1 for one hit, so "human" plays the same every time round. */
export function seeded(p: number, v: number, s: number) {
  let x = Math.imul(p * 1009 + v * 97 + s * 13 + 1, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x ^= x >>> 13;
  return ((x >>> 0) / 4294967295) * 2 - 1;
}
/** How far a hit sits from the grid, in milliseconds. Negative is early. */
export function offsetMs(st: State, p: number, v: number, s: number, felt: boolean): number {
  if (!felt) return 0;
  return swingSeconds(s, st.swing, st.tempo) * 1000 + paramsAt(st, p, v, s).push + seeded(p, v, s) * st.human;
}
export const hitTime = (barStart: number, step: number, tempo: number, ms: number) => Math.max(0, barStart + step * stepSeconds(tempo) + ms / 1000);
/** Which pattern bar number `bar` plays: the chain if there is one, else the chosen pattern. */
export const patternForBar = (st: State, bar: number, chosen: number) => (st.chain.length ? st.chain[bar % st.chain.length] : chosen);

/* ---------- grooves ---------- */
const V = (tune: number, decay: number, tone: number, push: number): Params => ({ tune, decay, tone, push });
const mask = (row: string) => [...row].reduce((m, c, i) => (c === 'x' ? m | (1 << i) : m), 0);
/** notes: semitones for successive bass and chord hits, written into the step locks. */
function pattern(rows: string[], bass: number[], chord: number[]): Pattern {
  const p: Pattern = { steps: rows.map(mask), locks: {} };
  for (const [v, notes] of [[3, bass], [4, chord]] as const) {
    let n = 0;
    for (let s = 0; s < 16; s++) if (has(p, v, s)) { const tune = notes[n++ % notes.length]; if (tune) p.locks[lockKey(v, s)] = { tune }; }
  }
  return p;
}
function groove(tempo: number, swing: number, human: number, voices: Params[], a: string[], b: string[], bass: number[], chord: number[]): State {
  const A = pattern(a, bass, chord), B = pattern(b, bass, chord);
  // C is the breakdown (no kick, no chord), D is B with the hats running.
  const C: Pattern = { steps: A.steps.map((m, v) => (v === 0 || v === 4 ? 0 : m)), locks: { ...A.locks } };
  const D: Pattern = { steps: B.steps.map((m, v) => (v === 2 ? 0xffff : m)), locks: { ...B.locks } };
  return { tempo, swing, human, voices, patterns: [A, B, C, D], chain: [] };
}

export const GROOVES = [
  { name: 'Late plate', state: () => groove(86, 59, 5, [V(0, 55, 35, 0), V(0, 45, 40, 22), V(0, 22, 55, -6), V(0, 60, 30, 10), V(0, 45, 40, 16)],
    ['x......x..x.....', '....x.......x...', 'x.x.x.x.x.x.x.xx', 'x......x..x...x.', '..x.......x.....'],
    ['x......x..x..x..', '....x.......x..x', 'x.x.x.xxx.x.x.x.', 'x......x..x.x.x.', '..x.......x...x.'], [0, 0, 3, -2], [0, -2]) },
  { name: 'Two step', state: () => groove(132, 63, 3, [V(1, 35, 55, 0), V(2, 30, 65, 6), V(3, 18, 70, -4), V(0, 40, 55, 4), V(0, 25, 62, -8)],
    ['x.........x.....', '....x.......x...', '..x..xx...x..x.x', 'x..x......x....x', '...x......x.....'],
    ['x......x..x.....', '....x.......x..x', '..x..xx.x.x..x.x', 'x..x...x..x..x..', '...x..x...x...x.'], [0, 0, 7, 5], [0, 3]) },
  { name: 'Ahead of itself', state: () => groove(108, 50, 7, [V(0, 30, 70, -4), V(1, 28, 75, -16), V(0, 12, 60, -9), V(0, 25, 65, -6), V(5, 15, 70, -12)],
    ['x.x......xx.....', '....x..x.x..x..x', 'xxxxxxxxxxxxxxxx', 'x.x..x...x.x..x.', 'x.....x.........'],
    ['x.x......xx..x..', '....x..x.x..x.xx', 'xxxxxxxxxxxxxxxx', 'x.x..x...x.x.xx.', 'x.....x...x.....'], [0, 0, 12, 10, 7], [0, -2]) },
  { name: 'Leaning floor', state: () => groove(118, 54, 2, [V(-1, 48, 45, 0), V(0, 35, 55, 9), V(1, 30, 60, 14), V(0, 45, 40, 18), V(3, 55, 45, -5)],
    ['x...x...x...x...', '....x.......x...', '..x...x...x...xx', '..x...x...x..xx.', '.......x......x.'],
    ['x...x...x...x.x.', '....x.......x...', '..x.x.x...x.x.xx', '..x..xx...x..xx.', '...x...x...x..x.'], [0, 0, -4, -2, -2], [0, -4]) },
] as const;

/* ---------- link ---------- */
const num = (x: unknown, [lo, hi]: [number, number], round = true) => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('bad number');
  const c = Math.min(hi, Math.max(lo, x));
  return round ? Math.round(c) : Math.round(c * 10) / 10;
};

export function encode(st: State): string {
  const data = [1, st.tempo, st.swing, st.human, st.chain, st.voices.map((v) => PARAMS.map((k) => v[k])),
    st.patterns.map((p) => [p.steps, Object.entries(p.locks).map(([key, l]) => [...key.split('.').map(Number), ...PARAMS.map((k) => l[k] ?? null)])])];
  return btoa(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Anyone can type a hash, so everything is checked and clamped; null means ignore it. */
export function decode(hash: string): State | null {
  try {
    if (hash.length > 8000) return null;
    const [ver, tempo, swing, human, chain, voices, patterns] = JSON.parse(atob(hash.replace(/-/g, '+').replace(/_/g, '/')));
    if (ver !== 1 || voices.length !== 5 || patterns.length !== 4) return null;
    return {
      tempo: num(tempo, RANGE.tempo), swing: num(swing, RANGE.swing, false), human: num(human, RANGE.human),
      chain: (chain as unknown[]).slice(0, 8).map((c) => num(c, [0, 3])),
      voices: voices.map((v: unknown[]) => Object.fromEntries(PARAMS.map((k, i) => [k, num(v[i], RANGE[k])])) as Params),
      patterns: patterns.map(([steps, locks]: [unknown[], unknown[][]]) => ({
        steps: VOICES.map((_, v) => num(steps[v], [0, 0xffff])),
        locks: Object.fromEntries(locks.slice(0, 80).map(([v, s, ...vals]) => [
          lockKey(num(v, [0, 4]), num(s, [0, 15])),
          Object.fromEntries(PARAMS.flatMap((k, i) => (vals[i] === null || vals[i] === undefined ? [] : [[k, num(vals[i], RANGE[k])]]))),
        ])),
      })),
    };
  } catch { return null; }
}
