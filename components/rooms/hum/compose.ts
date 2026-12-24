/**
 * The composer: rules out of harmony textbooks, no model. From (tune, manner, seed) it finds the key,
 * chooses chords with a Viterbi search, and builds a short piece that develops the tune:
 * a solo, an answer, a second melody, a variation, a build over the dominant, a tutti and a coda.
 */
import { clamp, fit, mod, ORCH, type Note, type Sec, type Tune } from './music';

export type Manner = 'baroque' | 'classical' | 'waltz' | 'romantic' | 'impressionist';
export const MANNERS: { id: Manner; name: string; about: string; bpm: number; meter: number }[] = [
  { id: 'baroque', name: 'Baroque', about: 'A canon over a walking bass, with harpsichord.', bpm: 94, meter: 4 },
  { id: 'classical', name: 'Classical', about: 'Quartet texture; the winds answer.', bpm: 108, meter: 4 },
  { id: 'waltz', name: 'Waltz', about: 'Your tune bent into three time.', bpm: 168, meter: 3 },
  { id: 'romantic', name: 'Romantic', about: 'Cellos sing, horns reply, everyone swells.', bpm: 74, meter: 4 },
  { id: 'impressionist', name: 'Impressionist', about: 'Harp, flutes and chords that slide together.', bpm: 68, meter: 4 },
];

export type Role = 'mel' | 'bass' | 'counter' | 'pad' | 'perc';
export interface Ev { t: number; d: number; m: number; v: number; p: Sec; r: Role; pizz?: boolean }
export interface Chord { root: number; iv: readonly number[]; fn: 'T' | 'S' | 'D'; name: string }
export interface Piece {
  manner: Manner; seed: number; bpm: number; meter: number; tonic: number; minor: boolean;
  beats: number; secs: number; notes: Ev[]; parts: { id: string; name: string; t: number; d: number }[];
  slots: { t: number; d: number; c: Chord }[];
}

export function rand(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32; };
}

// ── key: Krumhansl and Schmuckler ──
const KS = { major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17] };
export function keyOf(notes: Note[]) {
  const h = new Array<number>(12).fill(0); for (const n of notes) h[mod(n.m, 12)] += n.d;
  const corr = (a: number[], b: number[]) => { const ma = a.reduce((s, x) => s + x, 0) / 12, mb = b.reduce((s, x) => s + x, 0) / 12; let p = 0, q = 0, r = 0; for (let i = 0; i < 12; i++) { p += (a[i] - ma) * (b[i] - mb); q += (a[i] - ma) ** 2; r += (b[i] - mb) ** 2; } return p / Math.sqrt(q * r || 1); };
  let best = { tonic: 0, minor: false, score: -9 };
  const first = mod(notes[0]?.m ?? 0, 12), last = mod(notes.at(-1)?.m ?? 0, 12);
  for (const minor of [false, true]) for (let tonic = 0; tonic < 12; tonic++) {
    // Tunes tend to end at home, and often to start on the tonic chord.
    const score = corr(h.map((_, i) => h[(i + tonic) % 12]), KS[minor ? 'minor' : 'major']) + (last === tonic ? 0.15 : 0) + ([0, minor ? 3 : 4, 7].includes(mod(first - tonic, 12)) ? 0.04 : 0);
    if (score > best.score) best = { tonic, minor, score };
  }
  return best;
}

const scale = (minor: boolean) => (minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]);
interface Key { tonic: number; minor: boolean }
const degree = (m: number, k: Key) => {
  const s = scale(k.minor), rel = m - 60 - k.tonic, oct = Math.floor(rel / 12), pc = mod(rel, 12);
  let i = 0; while (i < 6 && s[i + 1] <= pc) i++;
  return { d: oct * 7 + i, alt: pc - s[i] };
};
const pitch = (d: number, alt: number, k: Key) => 60 + k.tonic + 12 * Math.floor(d / 7) + scale(k.minor)[mod(d, 7)] + alt;
/** Moves a note by scale steps. */
const steps = (m: number, n: number, k: Key) => { const g = degree(m, k); return pitch(g.d + n, g.alt, k); };

// ── harmony ──
const M = [0, 4, 7], m3 = [0, 3, 7], dim = [0, 3, 6], dom = [0, 4, 7, 10];
const CH = (root: number, iv: number[], fn: Chord['fn'], name: string, cost = 0) => ({ root, iv, fn, name, cost });
const CHORDS = {
  major: [CH(0, M, 'T', 'I'), CH(2, m3, 'S', 'ii', 0.2), CH(4, m3, 'T', 'iii', 0.7), CH(5, M, 'S', 'IV'), CH(7, M, 'D', 'V'), CH(7, dom, 'D', 'V7', 0.15), CH(9, m3, 'T', 'vi', 0.25), CH(2, M, 'S', 'V/V', 1.2)],
  minor: [CH(0, m3, 'T', 'i'), CH(2, dim, 'S', 'ii°', 0.6), CH(3, M, 'T', 'III', 0.5), CH(5, m3, 'S', 'iv'), CH(7, M, 'D', 'V'), CH(7, dom, 'D', 'V7', 0.15), CH(8, M, 'S', 'VI', 0.25), CH(10, M, 'S', 'VII', 0.5)],
};
const MOVE: Record<string, number> = { TT: 0.35, TS: 0, TD: 0.15, SS: 0.3, SD: 0, ST: 0.6, DT: 0, DD: 0.25, DS: 1.6 };
const has = (c: Chord, m: number, k: Key) => c.iv.includes(mod(m - k.tonic - c.root, 12));

/** One chord per slot: the cheapest path through fit-to-the-tune and the ordinary ways chords follow each other. */
export function harmonise(mel: Note[], from: number, beats: number, len: number, k: Key, end: 'full' | 'half' | 'open', rnd: () => number) {
  const n = Math.max(1, Math.round(beats / len)), set = CHORDS[k.minor ? 'minor' : 'major'];
  const emit = Array.from({ length: n }, (_, i) => {
    const a = from + i * len, b = a + len, here = mel.filter((x) => x.t < b - 1e-6 && x.t + x.d > a + 1e-6);
    return set.map((c) => {
      let s = -c.cost + rnd() * 0.3;
      for (const x of here) { const w = (Math.min(b, x.t + x.d) - Math.max(a, x.t)) * (x.t <= a + 1e-6 ? 2 : 1); s += has(c, x.m, k) ? w : -0.8 * w; }
      // Cadences are fixed: home at the end, the dominant just before it, or a pause on the dominant.
      const tonic = c.root === 0 && c.iv !== dom && c.fn === 'T';
      if (end === 'full') { if (i === n - 1) s += tonic ? 100 : -100; if (i === n - 2) s += c.name === 'V7' || c.name === 'V' ? 50 : -50; }
      if (end === 'half' && i === n - 1) s += c.name === 'V' ? 100 : -100;
      if (i === 0 && tonic) s += 1.2;
      return s;
    });
  });
  const back: number[][] = []; let score = emit[0];
  for (let i = 1; i < n; i++) {
    back[i] = [];
    score = set.map((c, j) => {
      let best = -Infinity;
      set.forEach((p, q) => { const v = score[q] - MOVE[p.fn + c.fn] - (p === c ? 0.2 : 0) - (p.name === 'V/V' && c.root !== 7 ? 30 : 0); if (v > best) { best = v; back[i][j] = q; } });
      return best + emit[i][j];
    });
  }
  let j = score.indexOf(Math.max(...score)); const out: Piece['slots'] = [];
  for (let i = n - 1; i >= 0; i--) { out[i] = { t: from + i * len, d: len, c: set[j] }; if (i) j = back[i][j]; }
  return out;
}

// ── the tune, made into a theme ──
/** Fits a tune to whole phrases: `unit` bars, or twice that. */
export function theme(tune: Tune, meter: number, unit: number, k: Key) {
  let notes = tune.notes.map((n) => ({ ...n }));
  if (meter === 3) {
    // Every two beats become a bar of three, long then short.
    const warp = (t: number) => { const u = Math.floor(t / 2 + 1e-6), r = t - 2 * u; return 3 * u + (r < 1 ? 2 * r : 2 + (r - 1)); };
    notes = notes.map((n) => ({ m: n.m, t: warp(n.t), d: warp(n.t + n.d) - warp(n.t) }));
  }
  const bar = meter, U = unit * bar, endOf = () => notes.at(-1)!.t + notes.at(-1)!.d;
  // A very short idea is answered by itself a step higher, then lower, until it fills a phrase.
  const seed = notes.slice(), span = Math.ceil(endOf() / bar - 1e-6) * bar;
  for (let i = 1; endOf() <= U / 2 && i < 8; i++) notes.push(...seed.map((n) => ({ m: steps(n.m, [1, -1, 2, 0][(i - 1) % 4], k), t: n.t + i * span, d: n.d })));
  const T = endOf() <= U + bar / 2 ? U : 2 * U;
  notes = notes.filter((n) => n.t < T - 0.25).map((n) => ({ ...n, d: Math.min(n.d, T - n.t) }));
  const last = notes.at(-1)!; last.d = Math.min(T - last.t, Math.max(last.d, bar - mod(last.t, bar)));
  return { notes, beats: T };
}
const slice = (n: Note[], a: number, b: number) => n.filter((x) => x.t >= a - 1e-6 && x.t < b - 1e-6).map((x) => ({ m: x.m, t: x.t - a, d: Math.min(x.d, b - x.t) }));

// ── writing for the orchestra ──
const strong = (t: number, meter: number) => mod(t, meter) < 1e-6 || (meter === 4 && mod(t, 2) < 1e-6);
const soundingAt = <T extends Note>(n: T[], t: number) => n.find((x) => x.t <= t + 1e-6 && x.t + x.d > t + 1e-6);
const rub = (a: number, b: number) => [1, 11].includes(mod(a - b, 12));

interface Desk { out: Ev[]; k: Key; meter: number; slots: Piece['slots'] }
/** A line of music given to a section, moved by whole octaves to where it lies well. */
function give(w: Desk, p: Sec, notes: Note[], at: number, v: number | ((t: number) => number), r: Role, oct = 0, pizz = false) {
  if (!notes.length) return;
  const { lo, hi } = ORCH[p]; let shift = oct * 12;
  const lows = Math.min(...notes.map((n) => n.m)), highs = Math.max(...notes.map((n) => n.m));
  while (lows + shift < lo) shift += 12; while (highs + shift > hi && lows + shift - 12 >= lo) shift -= 12;
  for (const n of notes) w.out.push({ t: at + n.t, d: n.d, m: fit(n.m + shift, p), v: clamp(typeof v === 'number' ? v : v(n.t), 0.05, 1), p, r, pizz });
}

/** The bass line: chord roots and first inversions chosen so it never rubs against the tune or moves in parallel fifths or octaves with it. */
function bassline(w: Desk, slots: Piece['slots'], mel: Ev[]) {
  let prev = 43, prevMel: number | null = null;
  return slots.map((s, i) => {
    const top = soundingAt(mel, s.t)?.m ?? null, final = i >= slots.length - 2;
    let best = 0, cost = Infinity;
    s.c.iv.slice(0, 3).forEach((iv, rank) => {
      for (let m = 36; m <= 52; m++) {
        if (mod(m - w.k.tonic - s.c.root - iv, 12)) continue;
        let c = Math.abs(m - prev) * 0.12 + [0, 1.4, 4][rank] + (final && rank ? 50 : 0) + Math.abs(m - 43) * 0.05;
        if (top !== null) {
          if (rub(top, m)) c += 200;
          if (prevMel !== null) { const was = mod(prevMel - prev, 12), now = mod(top - m, 12); if (was === now && (now === 0 || now === 7) && Math.sign(top - prevMel) === Math.sign(m - prev) && m !== prev) c += 100; }
        }
        if (c < cost) { cost = c; best = m; }
      }
    });
    prev = best; prevMel = top;
    return { t: s.t, d: s.d, m: best };
  });
}
type Bass = 'long' | 'walk' | 'oom' | 'pulse' | 'pizz';
function bass(w: Desk, line: Note[], style: Bass, v: number, who: Sec[] = ['vc', 'cb']) {
  line.forEach((b, i) => {
    const next = line[i + 1]?.m ?? b.m;
    let part: Note[];
    if (style === 'walk') part = [{ m: b.m, t: b.t, d: 1 }, { m: next === b.m ? b.m + 12 : steps(next, next > b.m ? -1 : 1, w.k), t: b.t + 1, d: b.d - 1 }];
    else if (style === 'oom' || style === 'pizz') part = [{ m: b.m, t: b.t, d: 1 }];
    else if (style === 'pulse') part = Array.from({ length: b.d }, (_, j) => ({ m: b.m, t: b.t + j, d: 0.7 }));
    else part = [b];
    for (const p of who) for (const n of part) w.out.push({ t: n.t, d: n.d, m: fit(p === 'cb' && n.m - 12 >= ORCH.cb.lo ? n.m - 12 : n.m, p), v: p === 'cb' ? v * 0.9 : v, p, r: 'bass', pizz: style === 'pizz' });
  });
}
/** Inner chords under the tune, each voice moving as little as it can. Nothing thick low down. */
function voicings(w: Desk, slots: Piece['slots'], mel: Ev[], n: number) {
  let prev = 62;
  return slots.map((s) => {
    const tops = mel.filter((x) => x.t < s.t + s.d && x.t + x.d > s.t).map((x) => x.m), ceil = clamp(Math.min(...tops, 84) - 1, 66, 76);
    const tones: number[] = []; for (let m = 53; m <= ceil; m++) if (has(s.c, m, w.k)) tones.push(m);
    let at = 0, best = Infinity;
    for (let i = 0; i + n <= tones.length; i++) { const c = Math.abs(tones.slice(i, i + n).reduce((a, b) => a + b, 0) / n - prev); if (c < best) { best = c; at = i; } }
    const v = tones.slice(at, at + n); prev = v.reduce((a, b) => a + b, 0) / v.length;
    return { t: s.t, d: s.d, v };
  });
}
type Pads = 'long' | 'offbeat' | 'alberti' | 'pah' | 'repeat' | 'arp';
function pads(w: Desk, chords: ReturnType<typeof voicings>, who: Sec[], style: Pads, v: number | ((t: number) => number), pizz = false) {
  const vel = typeof v === 'number' ? () => v : v;
  for (const c of chords) {
    const put = (p: Sec, m: number, t: number, d: number) => w.out.push({ t, d, m: fit(m, p), v: clamp(vel(t), 0.05, 1), p, r: 'pad', pizz });
    who.forEach((p, i) => {
      const m = c.v[c.v.length - 1 - (i % c.v.length)];
      if (style === 'long') put(p, m, c.t, c.d);
      else if (style === 'offbeat') for (let t = 0.5; t < c.d; t++) put(p, m, c.t + t, 0.35);
      else if (style === 'pah') for (let t = 1; t < c.d; t++) put(p, m, c.t + t, 0.5);
      else if (style === 'repeat') for (let t = 0; t < c.d; t += 0.5) put(p, m, c.t + t, 0.4);
      else if (style === 'alberti') [0, 2, 1, 2].forEach((j, q) => { if (i === 0 && q * 0.5 < c.d) put(p, c.v[j % c.v.length], c.t + q * 0.5, 0.48); });
      else if (i === 0) { const up = [...c.v.map((x) => x - 12), ...c.v, c.v[0] + 12]; for (let q = 0; q < c.d * 2; q++) put(p, up[q % up.length], c.t + q * 0.5, 1.5); }
    });
  }
}
/** A second melody: chord notes, small moves, against the direction of the tune. */
function counter(w: Desk, slots: Piece['slots'], mel: Ev[], per: number) {
  let prev = 64, was = soundingAt(mel, slots[0].t)?.m ?? 72; const out: Note[] = [];
  for (const s of slots) for (let t = s.t; t < s.t + s.d - 1e-6; t += per) {
    const top = soundingAt(mel, t)?.m ?? was, dir = Math.sign(was - top); was = top;
    const passing = per === 1 && mod(t, 2) >= 1;
    let best = prev, cost = Infinity;
    for (let m = 55; m <= 76; m++) {
      if (passing ? Math.abs(m - prev) > 2 || pitch(degree(m, w.k).d, 0, w.k) !== m : !has(s.c, m, w.k)) continue;
      const c = Math.abs(m - prev) + (m === prev ? 2 : 0) + (m >= top ? 8 : 0) + (rub(m, top) ? 20 : 0) + (mod(m - top, 12) === 0 ? 4 : 0) + (dir && Math.sign(m - prev) !== dir ? 1.5 : 0);
      if (c < cost) { cost = c; best = m; }
    }
    out.push({ m: best, t: t - slots[0].t, d: Math.min(per, s.t + s.d - t) }); prev = best;
  }
  return out;
}
const hit = (w: Desk, p: Sec, t: number, v: number, m = 60, d = 0.5) => w.out.push({ t, d, m, v: clamp(v, 0.05, 1), p, r: 'perc' });
const roll = (w: Desk, p: Sec, t: number, d: number, v0: number, v1: number, m = 60) => { for (let x = 0; x < d; x += 0.25) hit(w, p, t + x, v0 + (v1 - v0) * (x / d), m, 0.25); };

// ── the piece ──
type Vary = 'inversion' | 'sequence' | 'minor' | 'augment';
const PLAN: Record<Manner, { vary: Vary[]; solo: Sec[]; answer: Sec[]; second: [Sec, Sec][] }> = {
  baroque: { vary: ['inversion', 'sequence'], solo: ['ob', 'vn1'], answer: ['vn1', 'fl'], second: [['vn1', 'vn2'], ['fl', 'ob']] },
  classical: { vary: ['minor', 'sequence'], solo: ['vn1'], answer: ['ob', 'fl', 'cl'], second: [['cl', 'va'], ['vn1', 'bn']] },
  waltz: { vary: ['sequence', 'minor'], solo: ['vn1'], answer: ['cl', 'fl', 'ob'], second: [['ob', 'vc'], ['fl', 'hn']] },
  romantic: { vary: ['augment', 'minor'], solo: ['vc'], answer: ['hn', 'cl'], second: [['vn1', 'hn'], ['ob', 'vc']] },
  impressionist: { vary: ['sequence', 'inversion'], solo: ['fl'], answer: ['cl', 'ob'], second: [['ob', 'va'], ['fl', 'cl']] },
};

export function compose(tune: Tune, manner: Manner, seed: number): Piece {
  const style = MANNERS.find((x) => x.id === manner)!, plan = PLAN[manner], meter = style.meter, unit = meter === 3 ? 8 : 4, U = unit * meter;
  const rnd = rand(seed * 31 + MANNERS.indexOf(style) + 1), pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const k: Key = keyOf(tune.notes), len = meter === 3 ? 3 : 2;
  const th = theme(tune, meter, unit, k), whole = th.beats;
  const A = slice(th.notes, 0, U), B = whole > U ? slice(th.notes, U, whole) : A;
  // Length: keep the whole tune at both ends if a minute allows, otherwise give it in halves as call and answer.
  const base = style.bpm * clamp((tune.bpm / 96) ** 0.25, 0.98, 1.06), total = (s: number, t: number) => s + 3 * U + t + U;
  let soloLen = whole, tuttiLen = whole;
  if ((total(soloLen, tuttiLen) * 60) / (base * 1.2) > 69) soloLen = U;
  if ((total(soloLen, tuttiLen) * 60) / (base * 1.2) > 69) tuttiLen = U;
  const bpm = Math.round(clamp((total(soloLen, tuttiLen) * 60) / 60, base * 0.86, base * 1.22));

  const w: Desk = { out: [], k, meter, slots: [] }, parts: Piece['parts'] = [];
  let t = 0;
  const section = (id: string, name: string, d: number) => { const s = { id, name, t, d }; parts.push(s); t += d; return s; };
  const shift = (n: Note[], at: number, v: number, p: Sec): Ev[] => n.map((x) => ({ ...x, t: x.t + at, v, p, r: 'mel' as const }));
  const chords = (mel: Note[], at: number, d: number, key: Key, end: 'full' | 'half' | 'open') => { const s = harmonise(mel.map((x) => ({ ...x, t: x.t + at })), at, d, len, key, end, rnd); w.slots.push(...s); return s; };
  const arch = (v: number, d: number) => (x: number) => v * (0.9 + 0.18 * Math.sin((Math.PI * clamp(x, 0, d)) / d));

  // 1. The tune alone, or nearly.
  {
    const mel = soloLen > U ? th.notes : A, s = section('solo', 'The tune, alone', soloLen), p = pick(plan.solo), ev = shift(mel, s.t, 0.6, p);
    const ch = chords(mel, s.t, s.d, k, soloLen < whole ? 'half' : 'full');
    give(w, p, mel, s.t, arch(0.66, s.d), 'mel', manner === 'romantic' ? -1 : 0);
    const later = ch.filter((c) => c.t >= s.t + s.d / 2), line = bassline(w, ch, ev), v = voicings(w, ch, ev, 3);
    if (manner === 'baroque') { pads(w, v, ['hpd', 'hpd', 'hpd'], 'long', 0.32); bass(w, line, 'long', 0.34, ['vc']); }
    else if (manner === 'waltz') { pads(w, v, ['vn2', 'va'], 'pah', 0.26, true); bass(w, line, 'oom', 0.4, ['cb']); }
    else if (manner === 'impressionist') pads(w, v, ['harp'], 'arp', 0.34);
    else if (manner === 'classical') { pads(w, v, ['va'], 'alberti', 0.26); bass(w, line, 'pizz', 0.34, ['vc']); }
    else bass(w, line.filter((b) => later.some((c) => c.t === b.t)), 'long', 0.3, ['cb']);
  }
  // 2. Answered by another voice.
  const half = () => (rnd() < 0.5 ? A : B);
  {
    const s = section('answer', 'An answer', U), mel = soloLen < whole ? B : half(), p = pick(plan.answer), ch = chords(mel, s.t, s.d, k, 'full'), ev = shift(mel, s.t, 0.65, p), line = bassline(w, ch, ev);
    give(w, p, mel, s.t, arch(0.7, U), 'mel', p === 'hn' ? -1 : p === 'fl' && manner !== 'impressionist' ? 1 : 0);
    const v = voicings(w, ch, ev, 3);
    if (manner === 'baroque') {
      // A canon: the second violins follow one bar behind, an octave down, touched up where they would clash.
      const late = mel.filter((n) => n.t + meter < U).map((n) => { const time = n.t + meter, c = ch.findLast((x) => x.t <= s.t + time + 1e-6)!.c; let m = n.m - 12; if (strong(time, meter)) for (const off of [0, -1, 1, -2, 2, -3, 3]) if (has(c, steps(n.m - 12, off, k), k)) { m = steps(n.m - 12, off, k); break; } return { m, t: time, d: Math.min(n.d, U - time) }; });
      give(w, 'vn2', late, s.t, 0.5, 'counter'); bass(w, line, 'walk', 0.45); pads(w, v, ['hpd', 'hpd'], 'offbeat', 0.34);
    } else if (manner === 'waltz') { pads(w, v, ['vn2', 'va'], 'pah', 0.36); bass(w, line, 'oom', 0.5); }
    else if (manner === 'impressionist') { pads(w, v, ['harp'], 'arp', 0.36); pads(w, v, ['vn2', 'va'], 'long', 0.2); bass(w, line, 'long', 0.22, ['cb']); }
    else if (manner === 'classical') { pads(w, v, ['vn2', 'va'], 'offbeat', 0.3); bass(w, line, 'pulse', 0.36); give(w, 'bn', counter(w, ch, ev, len), s.t, 0.4, 'counter', -1); }
    else { pads(w, v, ['vn1', 'vn2', 'va'], 'long', 0.3); bass(w, line, 'long', 0.38); pads(w, v, ['harp'], 'arp', 0.25); }
  }
  // 3. The tune again with a second melody against it.
  {
    const s = section('counter', 'A second melody joins', U), mel = half(), [p, q] = pick(plan.second), ch = chords(mel, s.t, s.d, k, 'half'), ev = shift(mel, s.t, 0.7, p), line = bassline(w, ch, ev);
    give(w, p, mel, s.t, arch(0.76, U), 'mel', p === 'vc' ? -1 : 0);
    give(w, q, counter(w, ch, ev, manner === 'baroque' ? 1 : len), s.t, arch(0.5, U), 'counter', q === 'vc' || q === 'bn' ? -1 : 0);
    const v = voicings(w, ch, ev, 3);
    bass(w, line, manner === 'baroque' ? 'walk' : manner === 'waltz' ? 'oom' : manner === 'classical' ? 'pulse' : 'long', 0.46);
    if (manner === 'baroque') pads(w, v, ['hpd', 'hpd', 'hpd'], 'offbeat', 0.34);
    else if (manner === 'waltz') { pads(w, v, ['vn2', 'va'], 'pah', 0.4); pads(w, v.filter((_, i) => i % 4 === 0), ['glock'], 'long', 0.2); }
    else if (manner === 'impressionist') { pads(w, v, ['harp'], 'arp', 0.4); pads(w, v, ['vn1', 'vn2'], 'long', 0.2); }
    else pads(w, v, manner === 'classical' ? ['vn2'] : ['vn2', 'va', 'bn'], manner === 'classical' ? 'repeat' : 'long', 0.28);
  }
  // 4. The variation.
  {
    const kind = pick(plan.vary), s = section('variation', { inversion: 'Upside down', sequence: 'Climbing in steps', minor: k.minor ? 'Turned to major' : 'Turned to minor', augment: 'Twice as slow' }[kind], U);
    const src = half(), vk: Key = kind === 'minor' ? { tonic: k.tonic, minor: !k.minor } : k, pivot = degree(src[0].m, k).d;
    const mel = kind === 'inversion' ? src.map((n) => { const g = degree(n.m, k); return { ...n, m: pitch(2 * pivot - g.d, 0, k) }; })
      : kind === 'minor' ? src.map((n) => { const g = degree(n.m, k); return { ...n, m: pitch(g.d, g.alt && 0, vk) }; })
        : kind === 'augment' ? slice(src, 0, U / 2).map((n) => ({ m: n.m, t: n.t * 2, d: n.d * 2 }))
          : [0, 1].flatMap((i) => slice(src, 0, U / 2).map((n) => ({ m: steps(n.m, manner === 'impressionist' ? 2 + i * 2 : i + 1, k), t: n.t + (i * U) / 2, d: n.d })));
    const p: Sec = manner === 'romantic' ? (kind === 'augment' ? 'hn' : 'ob') : manner === 'baroque' ? 'fl' : manner === 'classical' ? 'cl' : manner === 'waltz' ? 'vc' : 'ob';
    const ch = chords(mel, s.t, s.d, vk, 'open'), ev = shift(mel, s.t, 0.75, p), line = bassline({ ...w, k: vk }, ch, ev), v = voicings({ ...w, k: vk }, ch, ev, 3);
    give(w, p, mel, s.t, arch(0.8, U), 'mel', p === 'vc' || p === 'hn' ? -1 : 0);
    if (manner === 'baroque') { pads(w, v, ['hpd', 'hpd', 'hpd'], 'offbeat', 0.4); bass(w, line, 'walk', 0.52); }
    else if (manner === 'waltz') { pads(w, v, ['vn1', 'vn2', 'va'], 'pah', 0.42); bass(w, line, 'oom', 0.55); }
    else if (manner === 'impressionist') { pads(w, v, ['vn1', 'vn2', 'va'], 'long', arch(0.3, U * 9)); pads(w, v, ['harp'], 'arp', 0.4); bass(w, line, 'long', 0.3, ['cb']); hit(w, 'cym', s.t, 0.12); }
    else { pads(w, v, ['vn1', 'vn2', 'va'], manner === 'classical' ? 'repeat' : 'long', 0.34); bass(w, line, 'long', 0.5); }
  }
  // 5. The build: the first bar of the tune climbing over the dominant, with a breath before the arrival.
  const soft = manner === 'impressionist' ? 0.72 : manner === 'baroque' || manner === 'classical' ? 0.9 : 1;
  {
    const s = section('build', 'Gathering over the dominant', U / 2), bars = s.d / meter, head = slice(th.notes, 0, meter);
    const five = fit(36 + mod(k.tonic + 7, 12), 'cb') , grow = (x: number) => (0.35 + 0.55 * (x - s.t) / s.d) * soft;
    for (let i = 0; i < bars; i++) {
      const up = head.map((n) => ({ ...n, m: steps(n.m, 4 + i * 2 - (bars > 2 ? 2 : 0), k), d: i === bars - 1 && n.t + n.d > meter - 0.5 ? meter - 0.5 - n.t : n.d })).filter((n) => n.d > 0.1);
      for (const p of (manner === 'impressionist' ? ['fl'] : ['vn1', 'ob']) as Sec[]) give(w, p, up, s.t + i * meter, grow(s.t + i * meter) + 0.1, 'mel', p === 'vn1' && manner !== 'romantic' ? 0 : 0);
    }
    const c = CHORDS[k.minor ? 'minor' : 'major'].find((x) => x.name === 'V7')!;
    const sl = Array.from({ length: s.d / len }, (_, i) => ({ t: s.t + i * len, d: len, c })); w.slots.push(...sl);
    const mine = w.out.filter((x) => x.r === 'mel' && x.t >= s.t), v = voicings(w, sl, mine, 3);
    const cut = v.map((x) => ({ ...x, d: Math.min(x.d, s.t + s.d - 0.5 - x.t) }));
    pads(w, cut, ['vn2', 'va', 'cl', 'hn'], manner === 'impressionist' ? 'long' : 'repeat', grow);
    for (const p of ['vc', 'cb'] as Sec[]) for (let x = 0; x < s.d - 0.5; x++) w.out.push({ t: s.t + x, d: Math.min(0.9, s.d - 0.5 - x), m: fit(p === 'cb' ? five : five + 12, p), v: grow(s.t + x), p, r: 'bass' });
    if (manner === 'impressionist') { pads(w, cut, ['harp'], 'arp', grow); roll(w, 'cym', s.t + s.d - 2, 1.5, 0.05, 0.25); }
    else { roll(w, 'timp', s.t, s.d - 0.5, 0.2, 0.85 * soft, fit(five, 'timp')); if (manner === 'romantic' || manner === 'waltz') roll(w, 'snare', s.t + s.d - meter, meter - 0.5, 0.15, 0.6); }
  }
  // 6. Everybody.
  {
    const s = section('tutti', 'Everyone', tuttiLen), mel = tuttiLen > U ? th.notes : whole > U ? B : A;
    const ch = chords(mel, s.t, s.d, k, 'full'), ev = shift(mel, s.t, 0.9, 'vn1'), line = bassline(w, ch, ev), v = voicings(w, ch, ev, 3), f = arch(0.92 * soft, s.d);
    const who: Sec[] = { baroque: ['vn1', 'ob', 'fl', 'tpt'], classical: ['vn1', 'fl', 'ob'], waltz: ['vn1', 'fl', 'cl', 'tpt'], romantic: ['vn1', 'vn2', 'fl', 'tpt'], impressionist: ['vn1', 'fl', 'ob'] }[manner] as Sec[];
    for (const p of who) give(w, p, mel, s.t, (x) => f(x) * (p === 'tpt' ? 0.75 : 1), 'mel', p === 'fl' ? 1 : p === 'vn2' ? -1 : 0);
    give(w, manner === 'romantic' ? 'hn' : 'vc', counter(w, ch, ev, manner === 'baroque' ? 1 : len), s.t, 0.6 * soft, 'counter', manner === 'romantic' ? 0 : -1);
    const low: Sec[] = manner === 'baroque' ? ['cb', 'bn', 'vc'] : manner === 'impressionist' ? ['cb', 'bn'] : ['cb', 'tbn', 'tba', 'bn', 'vc'];
    bass(w, line, manner === 'baroque' ? 'walk' : manner === 'waltz' ? 'oom' : manner === 'classical' ? 'pulse' : 'long', 0.7 * soft, low);
    if (manner === 'baroque') { pads(w, v, ['hpd', 'hpd', 'hpd'], 'offbeat', 0.55); pads(w, v, ['vn2', 'va'], 'repeat', 0.4); }
    else if (manner === 'waltz') { pads(w, v, ['vn2', 'va', 'hn'], 'pah', 0.55); pads(w, v.filter((_, i) => i % 2 === 0), ['glock'], 'long', 0.3); }
    else if (manner === 'impressionist') { pads(w, v, ['vn2', 'va', 'cl', 'hn'], 'long', 0.45); pads(w, v, ['harp'], 'arp', 0.55); pads(w, v.filter((_, i) => i % 4 === 0), ['glock'], 'long', 0.2); }
    else if (manner === 'classical') { pads(w, v, ['va'], 'alberti', 0.45); pads(w, v, ['vn2', 'cl', 'hn'], 'long', 0.45); }
    else { pads(w, v, ['va', 'cl', 'tbn'], 'long', 0.5); pads(w, v, ['harp'], 'arp', 0.55); }
    const root = (c: Chord) => fit(40 + mod(k.tonic + c.root - 40, 12), 'timp');
    for (const c of ch) {
      const down = mod(c.t - s.t, meter) < 1e-6, phrase = mod(c.t - s.t, meter * 4) < 1e-6;
      if (manner === 'impressionist') { if (phrase) hit(w, 'cym', c.t, 0.25); continue; }
      if ((c.c.fn === 'T' || c.c.fn === 'D') && down) hit(w, 'timp', c.t, 0.7, root(c.c));
      if (phrase) { hit(w, 'cym', c.t, c.t === s.t ? 0.85 * soft : 0.4); if (manner !== 'classical') hit(w, 'bd', c.t, 0.6 * soft); }
      if (manner === 'romantic' && down) hit(w, 'bd', c.t, 0.3);
      if (manner === 'waltz') { hit(w, 'snare', c.t + 1, 0.22); hit(w, 'snare', c.t + 2, 0.18); }
    }
  }
  // 7. Coda: the last notes of the tune heard again, V and then home.
  {
    const s = section('coda', 'Home', U / 2), n = s.d / len, c = CHORDS[k.minor ? 'minor' : 'major'];
    const V = c.find((x) => x.name === 'V7')!, I = c[0], IV = c.find((x) => x.fn === 'S' && x.root === 5)!;
    const sl = Array.from({ length: n }, (_, i) => ({ t: s.t + i * len, d: len, c: i < n / 2 - 1 ? (i % 2 ? IV : I) : i < n / 2 ? V : I }));
    w.slots.push(...sl);
    // The tune's line steps down to the tonic and stays there.
    const home = pitch(7, 0, k), mel: Note[] = sl.map((x, i) => ({ m: i < n / 2 - 1 ? pitch(i % 2 ? 10 : 9, 0, k) : i < n / 2 ? pitch(8, 0, k) : home, t: x.t - s.t, d: x.d })).slice(0, n / 2 + 1);
    mel.at(-1)!.d = s.d - mel.at(-1)!.t;
    const ev = shift(mel, s.t, 0.85, 'vn1'), line = bassline(w, sl, ev).slice(0, n / 2 + 1), v = voicings(w, sl, ev, 3).slice(0, n / 2 + 1), end = s.t + s.d - mel.at(-1)!.t - s.t;
    line.at(-1)!.d = v.at(-1)!.d = end;
    const loud = (manner === 'impressionist' ? 0.4 : manner === 'classical' ? 0.7 : 0.85);
    for (const p of (manner === 'impressionist' ? ['fl', 'vn1'] : ['vn1', 'fl', 'ob', 'tpt']) as Sec[]) give(w, p, mel, s.t, loud, 'mel', p === 'fl' ? 1 : 0);
    bass(w, line, 'long', loud * 0.8, manner === 'impressionist' ? ['cb'] : ['vc', 'cb', 'tba', 'bn']);
    pads(w, v, manner === 'impressionist' ? ['vn2', 'va', 'cl'] : ['vn2', 'va', 'hn', 'tbn'], 'long', loud * 0.6);
    const last = line.at(-1)!.t, tonic = fit(40 + mod(k.tonic - 40, 12), 'timp');
    if (manner === 'impressionist') pads(w, v, ['harp'], 'arp', 0.3);
    else { roll(w, 'timp', last, Math.min(end, meter) - 0.25, 0.3, 0.75, tonic); hit(w, 'timp', last + Math.min(end, meter), 0.9, tonic); hit(w, 'cym', last, 0.6 * loud); if (manner === 'baroque') pads(w, v, ['hpd', 'hpd', 'hpd'], 'long', 0.45); }
  }

  // Last look: nothing in the tune may sit a semitone from the bass on a strong beat.
  const low = w.out.filter((x) => x.r === 'bass'), mel = w.out.filter((x) => x.r === 'mel');
  for (const n of mel) {
    const against: number[] = [];
    for (let b = Math.ceil(n.t * 2 - 1e-6) / 2; b < n.t + n.d - 1e-6; b += 0.5) if (strong(b, meter)) for (const x of low) if (x.t <= b + 1e-6 && x.t + x.d > b + 1e-6) against.push(x.m);
    if (!against.some((x) => rub(n.m, x))) continue;
    const to = [-1, 1, -2, 2, -3, 3].map((i) => fit(steps(n.m, i, k), n.p)).find((m) => !against.some((x) => rub(m, x)));
    if (to !== undefined) n.m = to;
  }
  const notes = w.out.filter((n) => n.d > 0).sort((a, b) => a.t - b.t || a.p.localeCompare(b.p) || a.m - b.m);
  return { manner, seed, bpm, meter, tonic: k.tonic, minor: k.minor, beats: t, secs: seconds(t, t, bpm) + 1.5, notes, parts, slots: w.slots };
}

/** When a beat falls, in seconds: steady, then easing off over the last few beats. */
export function seconds(beat: number, end: number, bpm: number) {
  const spb = 60 / bpm, from = end - 6, past = Math.max(0, Math.min(beat, end) - from);
  return spb * (beat + (0.45 * past * past) / 12);
}
