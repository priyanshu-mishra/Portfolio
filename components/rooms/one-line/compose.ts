/**
 * The composer. A line becomes a theme (two answering phrases), a search finds chords under it, a bass walks
 * between their roots, a second melody is written against both, and the form keeps developing the opening motif.
 * Same line, band and section number: same notes.
 */
import { at, traits, type Line, type Traits } from './gesture';
import { clamp, distance, door, isTone, minorish, mod, MODE_NAME, palette, pcName, pcs, SCALE, seeded, step, type Chord, type Harmony, type Mode, type Rnd } from './theory';
import { arrange } from './arrange';
import type { Band } from './bands';

export type Role = 'lead' | 'counter' | 'bass' | 'chords' | 'pulse' | 'answer';
export const ROLES: readonly Role[] = ['lead', 'counter', 'bass', 'chords', 'pulse', 'answer'];
/** t and d in beats; o is the player's own timing in seconds; g is a pitch to slide from. */
export interface Note { p: Role; t: number; d: number; m: number; v: number; o: number; voice?: string; g?: number; orn?: boolean }
export interface Slot { t: number; d: number; c: Chord; voicing: number[] }
export type Kind = 'intro' | 'theme' | 'development' | 'lift' | 'climax' | 'outro';
export interface Say { t: number; head: string; tail: string }
export interface Section {
  index: number; kind: Kind; variation: number; t0: number; bars: number; tonic: number; mode: Mode; notes: Note[]; slots: Slot[]; says: Say[];
  /** How full the band is, one value a bar. */
  energy: number[]; carry: Carry;
  /** What is being done to the motif, two bars at a time. */
  ops: readonly Op[];
}
/** What the next section needs to know: where every part stopped, and the roots last heard under the theme. */
export interface Carry { heard: number[]; chord: Chord | null; voicing: number[]; bass: number; counter: number | null; lead: number | null }
export const FRESH: Carry = { heard: [], chord: null, voicing: [], bass: 0, counter: null, lead: null };
export interface Raw { t: number; d: number; deg: number; pin?: 'end' | 'home' | 'peak'; orn?: boolean }

const FIRST: [Kind, number][] = [['intro', 8], ['theme', 8], ['development', 8], ['lift', 4], ['climax', 8], ['outro', 4]];
const LATER: [Kind, number][] = [['intro', 4], ['theme', 8], ['development', 8], ['lift', 4], ['climax', 8], ['outro', 4]];
export const FORM = FIRST.length;
export const place = (index: number) => { const variation = Math.floor(index / FORM), [kind, bars] = (variation ? LATER : FIRST)[index % FORM]; return { variation, kind, bars }; };

/* The theme */

/** Bars of rhythm in sixteenths. The hand's speed picks between them. */
const CELLS: readonly { d: readonly number[]; sync: number }[] = [
  ...[[8, 8], [12, 4], [6, 2, 8], [4, 4, 8], [8, 4, 4], [4, 12], [6, 2, 4, 4], [4, 4, 4, 4], [2, 2, 4, 8], [4, 2, 2, 8], [4, 4, 2, 2, 4], [8, 2, 2, 4], [6, 2, 2, 2, 4], [2, 2, 4, 2, 2, 4], [4, 2, 2, 4, 2, 2], [2, 2, 2, 2, 8], [2, 2, 2, 2, 4, 4], [2, 2, 2, 2, 2, 2, 4], [2, 2, 2, 2, 2, 2, 2, 2]].map((d) => ({ d, sync: 0 })),
  ...[[6, 10], [3, 3, 10], [6, 6, 4], [3, 3, 2, 8], [2, 4, 2, 8], [6, 4, 6], [3, 5, 8], [3, 3, 4, 6], [2, 4, 4, 6], [3, 3, 2, 3, 5], [3, 3, 2, 2, 2, 4], [2, 4, 2, 2, 4, 2], [3, 3, 2, 3, 3, 2]].map((d) => ({ d, sync: 1 })),
];
const ENDS: readonly (readonly number[])[] = [[16], [8, 8], [4, 12], [4, 4, 8], [2, 2, 4, 8], [4, 2, 2, 8]];

interface Theme { raw: Raw[]; motif: Raw[]; steps: number }
/** Eight bars from the whole line. Contour comes from the hand; the opening rhythm returns to start the answer. */
export function themeOf(line: Line, band: Band): Theme {
  const tr = traits(line), steps = Math.round(4 + 7 * clamp(tr.range * 1.15, 0, 1)), endY = at(line.y, 1);
  const degAt = (u: number) => ((at(line.y, u) - endY) / Math.max(0.08, tr.range)) * steps;
  const base = clamp(3.6 - 1.05 * Math.log2(line.secs / 2), 2, 6);
  const turning = (u: number) => Math.abs(at(line.y, u - 0.02) - 2 * at(line.y, u) + at(line.y, u + 0.02)) * 30;
  const cells: (readonly number[])[] = [];
  for (let b = 0; b < 8; b++) {
    if (b === 4 || b === 5) { cells.push(cells[b - 4]); continue; }
    const mean = [0.1, 0.3, 0.5, 0.7, 0.9].reduce((s, f) => s + at(line.s, (b + f) / 8), 0) / 5, end = b === 3 || b === 7;
    const want = clamp(base * 2 ** ((mean - 0.5) * 2.4), 1, 8) * (end ? 0.5 : 1);
    let best: readonly number[] = ENDS[0], cost = Infinity;
    for (const c of end ? ENDS.map((d) => ({ d, sync: 0 })) : CELLS) {
      let x = Math.abs(c.d.length - want) * 1.1 + Math.abs(c.sync - band.sync) * (end ? 0 : 0.9) + (b === 1 && c.d === cells[0] ? -0.35 : 0);
      for (let i = 0, p = 0; i < c.d.length; p += c.d[i++]) x -= turning((b + p / 16) / 8) * 0.5;
      if (x < cost) { cost = x; best = c.d; }
    }
    cells.push(best);
  }
  const raw: Raw[] = [];
  cells.forEach((cell, b) => { let p = 0; for (const s of cell) { raw.push({ t: b * 4 + p / 4, d: s / 4, deg: degAt((b * 4 + p / 4 + Math.min(0.5, s / 8)) / 32) }); p += s; } });
  // A pause of the hand is a breath: the note under it goes, unless it opens or closes a phrase.
  line.rest.forEach((r, k) => {
    if (!r) return;
    const t = (k / (line.y.length - 1)) * 32, i = raw.findIndex((n) => n.t <= t && n.t + n.d > t);
    if (i > 0 && i < raw.length - 1 && raw[i].t % 16 !== 0) { if (raw[i].d > 1) { raw[i].d /= 2; } else if (raw[i].t % 16 < 12) raw.splice(i, 1); }
  });
  raw.at(-1)!.pin = 'home';
  raw.filter((n) => n.t < 16).at(-1)!.pin = 'end';
  const top = raw.reduce((a, n) => (n.deg > a.deg && !n.pin ? n : a), raw[0]);
  if (!top.pin) top.pin = 'peak';
  let motif = raw.filter((n) => n.t < 4);
  if (motif.length < 3) motif = raw.filter((n) => n.t < 8).map((n) => ({ ...n, t: n.t / 2, d: n.d / 2 }));
  return { raw, motif: motif.map((n) => ({ t: n.t, d: n.d, deg: Math.round(n.deg) })), steps };
}

/* The chords: a shortest path through every chord the key allows */

interface Want { t: number; d: number; ok?: (c: Chord) => boolean; only?: Chord }
function rhythmFit(c: Chord, raw: Raw[], w: Want, key: { tonic: number; mode: Mode }, rich: boolean) {
  let cost = 0;
  for (const n of raw) {
    const len = Math.min(n.t + n.d, w.t + w.d) - Math.max(n.t, w.t);
    if (len <= 0) continue;
    const m = step(key.tonic, key.mode, Math.round(n.deg)), beat = n.t % 4, weight = Math.min(len, 2) * (beat === 0 ? 1.5 : beat === 2 ? 1.2 : beat % 1 === 0 ? 0.8 : 0.45) * (n.pin ? 1.6 : 1);
    if (isTone(c, m)) continue;
    const rub = c.iv.some((i) => mod(m - c.root - i, 12) === 1), under = c.iv.some((i) => mod(c.root + i - m, 12) === 1);
    cost += weight * (rub ? 1.5 : under ? 1 : rich ? 0.35 : 0.7);
  }
  return cost;
}
function follow(a: Chord, b: Chord, functional: boolean) {
  if (a.to !== undefined && a.why === 'leading' && mod(b.root, 12) !== a.to) return a.root === b.root ? 3 : 30;
  if (a === b) return functional ? 1.1 : 0.7;
  const move = mod(b.root - a.root, 12);
  let c = [0.9, 0.5, 0.15, 0.45, 0.45, -0.55, 0.9, 0.25, 0.1, 0, 0.2, 0.5][move];
  const f = a.fn + b.fn;
  c += ({ SD: -0.35, DT: -0.6, DS: functional ? 1.2 : 0.1, DD: 0.4, TT: 0.1, ST: functional ? 0.35 : -0.1 } as Record<string, number>)[f] ?? 0;
  return c + distance(a, b) * 0.07;
}
/** Viterbi: the cheapest whole progression, not the best chord at each bar. */
export function harmonise(raw: Raw[], wants: Want[], key: { tonic: number; mode: Mode }, h: Harmony, earned: number, from: Chord | null, heard: number[], rnd: Rnd): Chord[] {
  const all = palette(key.tonic, key.mode, h), taste = all.map(() => rnd() * 0.5);
  let prev: { c: Chord; cost: number; path: Chord[] }[] = from ? [{ c: from, cost: 0, path: [] }] : [];
  wants.forEach((w, i) => {
    const pool = w.only ? [w.only] : all.filter((c) => !w.ok || w.ok(c));
    prev = pool.map((c) => {
      const own = (w.only ? 0 : taste[all.indexOf(c)] + c.cost * (c.why && c.cost > 1 ? 1.35 - earned : 1)) + rhythmFit(c, raw, w, key, h.ninths) + (w.t % 16 === 0 && c.fn === 'T' ? -0.3 : 0) + (i && !w.ok && c.root === heard[i] ? 0.8 : 0);
      if (!prev.length) return { c, cost: own + (i || c.fn === 'T' ? 0 : 1), path: [c] };
      let best = prev[0], low = Infinity;
      for (const p of prev) { const x = p.cost + follow(p.c, c, h.functional) + (p.path.at(-2) === c ? 0.75 : p.path.at(-3) === c || p.path.at(-4) === c ? 0.35 : 0); if (x < low) { low = x; best = p; } }
      return { c, cost: low + own, path: [...best.path, c] };
    });
  });
  return prev.reduce((a, b) => (b.cost < a.cost ? b : a)).path;
}

/* The melody, once more, now that it knows its chords */

export const strong = (n: { t: number; d: number }) => n.t % 2 === 0 || n.d >= 1;
/** The scale step, bent where the chord needs its own version of that letter. */
export function sung(deg: number, c: Chord, key: { tonic: number; mode: Mode }) {
  const m = step(key.tonic, key.mode, deg);
  if (isTone(c, m)) return m;
  const S = SCALE[key.mode];
  for (const x of [1, -1]) if (isTone(c, m + x) && !S.includes(mod(m + x - key.tonic, 12))) return m + x;
  return m;
}
function refine(raw: Raw[], chordAt: (t: number) => Chord, key: { tonic: number; mode: Mode }, from: number | null, reach: number): number[] {
  const D = 9, peak = raw.findIndex((n) => n.pin === 'peak'), hi = peak < 0 ? 99 : Math.round(raw[peak].deg);
  let prev: { deg: number; cost: number; path: number[]; tone: boolean; step: number }[] = [];
  raw.forEach((n, i) => {
    const c = chordAt(n.t), mid = Math.round(n.deg), now: typeof prev = [];
    for (let k = 0; k < D; k++) {
      const deg = mid - 4 + k, m = sung(deg, c, key), tone = isTone(c, m), altered = m !== step(key.tonic, key.mode, deg);
      let own = Math.abs(deg - n.deg) * reach + (altered && !tone ? 9 : 0);
      if (!tone) own += strong(n) ? 7 : 0.25;
      if (n.pin === 'home') own += mod(deg, 7) === 0 ? 0 : 40;
      if (n.pin === 'end') own += (tone ? 0 : 20) + (mod(deg, 7) ? 0 : 12);
      if (peak >= 0) own += i === peak ? (deg < hi ? 1.5 * (hi - deg) : 0) : deg >= hi + 1 ? 5 : deg === hi ? 1.2 : 0;
      let low = Infinity, best: (typeof prev)[number] | null = null;
      if (!prev.length) low = from === null ? 0 : Math.max(0, Math.abs(m - from) - 7) * 0.3;
      for (const p of prev) {
        const j = deg - p.deg, a = Math.abs(j);
        let x = p.cost + [0.55, 0, 0.25, 0.55, 0.8, 1.2, 3, 1.5][Math.min(a, 7)] + (a > 7 ? 4 : 0);
        if (!p.tone && a > 1) x += 5;
        if (!tone && a > 1) x += 3;
        if (Math.abs(p.step) > 3 && (a > 2 || Math.sign(j) === Math.sign(p.step))) x += 0.8;
        if (x < low) { low = x; best = p; }
      }
      now.push({ deg, cost: low + own, path: best ? [...best.path, deg] : [deg], tone, step: best ? deg - best.deg : 0 });
    }
    prev = now;
  });
  return prev.length ? prev.reduce((a, b) => (b.cost < a.cost ? b : a)).path : [];
}

/* Bass, inner parts, second melody */

const near = (pc: number, to: number, lo: number, hi: number) => { let best = lo + mod(pc - lo, 12); for (let m = best; m <= hi; m += 12) if (Math.abs(m - to) < Math.abs(best - to)) best = m; return best; };
/** Upper parts: the arrangement of the chord that moves each player the least. */
function voice(c: Chord, prev: number[], bass: number, band: Band): number[] {
  const all = c.iv.map((i) => mod(c.root + i, 12)), n = band.parts, [lo, hi] = band.range.chords;
  const use = all.length > n ? [all[1], ...all.slice(3), all[2], all[0]].slice(0, n) : all.length < n ? [...all, all[0]].slice(0, n) : all;
  let best: number[] = [], low = Infinity;
  for (let s = 0; s < use.length; s++) for (const open of [0, 1]) {
    const once = [...new Set(use)].sort((a, b) => mod(a - use[s], 12) - mod(b - use[s], 12)), v = [...once, ...use.slice(once.length)]; // a doubled root goes on top
    let last = lo - 1;
    for (let i = 0; i < v.length; i++) { last = last + 1 + mod(v[i] - last - 1, 12); v[i] = last; }
    if (open && v.length > 2) v[1] += 12;
    v.sort((a, b) => a - b);
    for (const up of [0, 12]) {
      const w = v.map((x) => x + up);
      if (w.at(-1)! > hi + 4) continue;
      
      let cost = Math.max(0, w.at(-1)! - hi) + Math.abs((w[0] + w.at(-1)!) / 2 - (lo + hi) / 2) * 0.12 + (w[0] - bass < 5 ? 3 : 0);
      for (let i = 1; i < w.length; i++) cost += w[i] - w[i - 1] <= 1 ? 1.2 : w[i] < 50 && w[i] - w[i - 1] < 5 ? 1 : 0;
      if (prev.length) cost += w.reduce((a, x) => a + Math.min(...prev.map((p) => Math.abs(p - x))), 0) * 0.5 + Math.abs(w.at(-1)! - prev.at(-1)!) * 0.2;
      if (cost < low) { low = cost; best = w; }
    }
  }
  return best;
}

/** Fifths or octaves that two parts reach by moving the same way together. Returns the offending notes of `b`. */
export function parallels(a: Note[], b: Note[]): Note[] {
  const bad: Note[] = [], sound = (ns: Note[], t: number) => { let r: Note | null = null; for (const n of ns) if (n.t <= t + 1e-6 && n.t + n.d > t + 1e-6) r = n; return r; };
  for (const n of b) {
    const x = sound(a, n.t), x0 = sound(a, n.t - 0.01), n0 = sound(b, n.t - 0.01);
    if (!x || !x0 || !n0 || n0 === n) continue;
    const now = mod(n.m - x.m, 12), was = mod(n0.m - x0.m, 12), da = x.m - x0.m, db = n.m - n0.m;
    if (now === was && (now === 0 || now === 7) && da * db > 0) bad.push(n);
  }
  return bad;
}
const pitchAt = (ns: Note[], t: number) => { for (let i = ns.length - 1; i >= 0; i--) if (ns[i].t <= t + 1e-6 && ns[i].t + ns[i].d > t + 1e-6) return ns[i].m; return null; };

/** A second melody, two notes a bar, chosen as one path: chord tones, contrary motion, no parallel fifths or octaves. */
function counterpoint(slots: Slot[], lead: Note[], bass: Note[], t0: number, bars: number, key: { tonic: number; mode: Mode }, band: Band, from: number | null, busy: boolean): Note[] {
  const [lo, hi] = band.range.counter, grid = Array.from({ length: bars * 2 }, (_, i) => t0 + i * 2), chord = (t: number) => slots.findLast((s) => s.t <= t + 1e-6)!.c;
  type P = { m: number | null; cost: number; path: (number | null)[] };
  let prev: P[] = [{ m: from, cost: 0, path: [] }];
  grid.forEach((t, i) => {
    const c = chord(t), L = pitchAt(lead, t), B = pitchAt(bass, t), L0 = i ? pitchAt(lead, t - 2) : null, B0 = i ? pitchAt(bass, t - 2) : null;
    const opts: (number | null)[] = [null]; for (let m = lo; m <= hi; m++) if (isTone(c, m)) opts.push(m);
    prev = opts.map((m) => {
      if (m === null) { const p = prev.reduce((a, b) => (b.cost < a.cost ? b : a)); return { m: p.m, cost: p.cost + 2.6, path: [...p.path, null] }; }
      let own = Math.abs(m - (lo + hi) / 2) * 0.03;
      if (L !== null) { const g = Math.abs(L - m); own += [1, 11, 13].includes(g) ? 4 : g === 0 ? 1.6 : mod(g, 12) === 0 ? 0.6 : mod(g, 12) === 7 ? 0.25 : 0; if (m > L && band.under) own += 1.2; }
      let low = Infinity, best = prev[0];
      for (const p of prev) {
        const a = p.m === null ? 0 : m - p.m, z = Math.abs(a);
        let x = p.cost + (p.m === null ? 0.4 : z === 0 ? 0.7 : z <= 2 ? 0 : z <= 4 ? 0.35 : z <= 5 ? 0.8 : z <= 7 ? 1.3 : z <= 9 ? 2.4 : 6);
        if (p.m !== null) for (const [n0, n1] of [[L0, L], [B0, B]]) {
          if (n0 === null || n1 === null) continue;
          const d = (n1 - n0) * a; x += d < 0 ? -0.35 : d > 0 ? 0.2 : 0;
          const was = mod(p.m - n0, 12), now = mod(m - n1, 12);
          if (d > 0 && (now === 0 || now === 7)) x += was === now ? 60 : 0.6;
        }
        if (x < low) { low = x; best = p; }
      }
      return { m, cost: low + own, path: [...best.path, m] };
    });
  });
  const path = prev.reduce((a, b) => (b.cost < a.cost ? b : a)).path, out: Note[] = [], S = SCALE[key.mode];
  path.forEach((m, i) => {
    if (m === null) return;
    const t = grid[i], last = out.at(-1);
    if (last && last.m === m && last.t + last.d === t && t % 4 !== 0) { last.d += 2; return; }
    const n: Note = { p: 'counter', t, d: 2, m, v: 0.6, o: 0 }; out.push(n);
    // Second species: walk through the gap of a third while the lead is holding.
    const next = path[i + 1], c = chord(t + 1);
    if (busy && next != null && Math.abs(next - m) >= 3 && Math.abs(next - m) <= 4 && !lead.some((l) => l.t > t + 0.5 && l.t < t + 1.5)) {
      const dir = Math.sign(next - m), mid = [m + dir * 2, m + dir].find((x) => x !== next && (S.includes(mod(x - key.tonic, 12)) || isTone(c, x)) && !(pitchAt(lead, t + 1) !== null && [1, 11, 13].includes(Math.abs(pitchAt(lead, t + 1)! - x))));
      if (mid !== undefined) { n.d = 1; out.push({ ...n, t: t + 1, d: 1, m: mid, v: 0.5 }); }
    }
  });
  for (let k = 0; k < 4; k++) { const bad = [...parallels(bass, out), ...parallels(lead, out)]; if (!bad.length) break; for (const b of bad) out.splice(out.indexOf(b), 1); }
  return out;
}

/* What happens to the motif */

export type Op = 'sequence' | 'inversion' | 'augmentation' | 'fragments' | 'backwards';
const PLANS: readonly (readonly Op[])[] = [['sequence', 'inversion', 'augmentation', 'fragments'], ['inversion', 'sequence', 'backwards', 'fragments'], ['fragments', 'augmentation', 'inversion', 'sequence'], ['backwards', 'sequence', 'fragments', 'inversion'], ['augmentation', 'inversion', 'fragments', 'backwards']];
function transform(op: Op, m: Raw[], bar: number, lift: number): Raw[] {
  const at = (n: Raw[], t: number, k: number) => n.map((x) => ({ t: x.t + t, d: x.d, deg: x.deg + k })), axis = m[0].deg;
  if (op === 'sequence') return [...at(m, bar * 4, lift), ...at(m, bar * 4 + 4, lift + (lift > 0 ? -1 : 1))];
  if (op === 'inversion') { const f = m.map((x) => ({ ...x, deg: 2 * axis - x.deg })); return [...at(f, bar * 4, lift + 2), ...at(f, bar * 4 + 4, lift + 3)]; }
  if (op === 'augmentation') return m.map((x) => ({ t: bar * 4 + x.t * 2, d: x.d * 2, deg: x.deg + lift }));
  if (op === 'backwards') { const f = m.map((x) => ({ t: 4 - x.t - x.d, d: x.d, deg: x.deg })).reverse(); return [...at(f, bar * 4, lift), ...at(f, bar * 4 + 4, lift + 1)]; }
  return fragments(m, bar, 2, lift);
}
/** The first three notes, said again and again, a step higher each time. */
function fragments(m: Raw[], bar: number, bars: number, lift: number): Raw[] {
  let k = m.slice(0, 3); const len = Math.min(2, Math.ceil(k.at(-1)!.t + Math.min(1, k.at(-1)!.d))), out: Raw[] = [];
  if (k[0].t >= len) k = m.slice(0, 1);
  for (let t = 0, i = 0; t < bars * 4; t += len, i++) for (const n of k) if (n.t < len) out.push({ t: bar * 4 + t + n.t, d: Math.min(n.d, len - n.t), deg: n.deg + lift + i % 4 });
  return out;
}
const TELL: Record<Op, [string, string]> = {
  sequence: ['Your opening, climbing', 'The first bar of your line is repeated from a different step each time.'],
  inversion: ['Your opening, upside down', 'Where your hand went up, the tune now goes down by the same amount.'],
  augmentation: ['Your opening, at half speed', 'Same notes, twice as long.'],
  fragments: ['Your first three notes', 'Cut short and repeated a step higher.'],
  backwards: ['Your opening, backwards', 'The last note of the first bar comes first.'],
};

/* A section */

export interface Ask { line: Line; reply: Line | null; band: Band; index: number; t0: number; carry: Carry; lock?: { slots: Slot[]; before: number } }
const TURNS = [0, 5, 2, 9, 7, 4] as const;
/** The key of a variation: picked from where the line starts, then moved each time round. */
export function keyOf(line: Line, band: Band, variation: number) {
  const tr = traits(line), dark = tr.drift < 0.04, mode = band.modes[dark ? 1 : 0], home = band.keys[Math.min(band.keys.length - 1, Math.floor(clamp(tr.start, 0, 0.999) * band.keys.length))];
  return { tonic: mod(home + TURNS[variation % TURNS.length], 12), mode, dark, tr };
}
const LOW = ['low', 'in the middle', 'high'] as const;
export const keyWhy = (tr: Traits, mode: Mode) => `You started ${LOW[Math.min(2, Math.floor(tr.start * 3))]} and ended ${tr.drift < -0.04 ? 'lower' : tr.drift > 0.04 ? 'higher' : 'about level'}, so the key is ${minorish(mode) ? 'a darker one' : 'a bright one'}.`;

export function compose({ line, reply, band, index, t0, carry, lock }: Ask): Section {
  const { variation, kind, bars } = place(index), rnd = seeded(index * 31 + 7, band.seed, ...line.y.map((v) => Math.round(v * 127)));
  const { tonic: pc, mode, tr } = keyOf(line, band, variation), theme = themeOf(line, band), says: Say[] = [];
  const name = `${pcName(pc, pc, mode)} ${MODE_NAME[mode]}`;

  // 1. What the lead will try to say, in scale steps from the start of the section.
  let raw: Raw[] = [];
  const say = (bar: number, head: string, tail: string) => says.push({ t: t0 + bar * 4, head, tail });
  if (kind === 'intro' && !variation) { raw = theme.raw.map((n) => ({ ...n })); say(0, 'Your line, alone', keyWhy(tr, mode)); say(2, 'The others come in', `The first four bars ask, so they stop short of ${pcName(pc, pc, mode)}. The next four answer.`); }
  else if (kind === 'intro') { raw = transform('augmentation', theme.motif, 0, 0); say(0, `Again, in ${name}`, 'A new key, and different things will happen to your opening.'); }
  else if (kind === 'theme' || kind === 'climax') {
    raw = theme.raw.map((n) => ({ ...n }));
    if (kind === 'theme') say(0, variation ? 'Your line, varied' : 'Your line, with company', variation ? 'The long notes are filled in, and the key has moved.' : 'A second melody joins. It moves down where yours moves up, when it can.');
    else say(0, 'Everyone', 'Your whole line again, with the lead doubled and every player in.');
    if (variation || kind === 'climax') raw = decorate(raw, rnd, variation ? 0.75 : 0.4);
  } else if (kind === 'development') {
    PLANS[(variation + Math.round(tr.peak * 4)) % PLANS.length].forEach((op, i) => { raw.push(...transform(op, theme.motif, i * 2, [1, 2, 0, 1][i])); say(i * 2, ...TELL[op]); });
  } else if (kind === 'lift') { raw = fragments(theme.motif, 0, 3, 1); raw.push({ t: 12, d: 3, deg: Math.max(...raw.map((n) => n.deg)) + 1, pin: 'end' }); say(0, 'Winding up', `The bass stays on ${pcName(pc + (band.h.functional ? 7 : 10), pc, mode)}, the note that wants to go home.`); }
  else { raw = theme.motif.slice(0, 4).map((n) => ({ t: n.t * 2, d: n.d * 2, deg: n.deg })).filter((n) => n.t < 8); raw.push({ t: 8, d: 4, deg: 0, pin: 'home' }); say(0, 'Letting go', 'Your first notes, slower, and home.'); }
  raw.sort((a, b) => a.t - b.t);

  // Put the tune where this player sounds best.
  const mean = theme.raw.reduce((s, n) => s + n.deg * n.d, 0) / 32, tonic = (() => { const want = band.range.lead + (kind === 'climax' ? band.climb : 0), m = step(60 + pc, mode, Math.round(mean)); return 60 + pc + 12 * Math.round((want - m) / 12); })(), key = { tonic, mode };

  // 2. Chords.
  const h = band.h, r = (x: number) => (c: Chord) => mod(c.root - pc, 12) === x, half = (c: Chord) => (h.roots ? [5, 7, 10].some((x) => r(x)(c)) : h.functional ? r(7)(c) && c.iv[1] === 4 : [5, 7, 10].some((x) => r(x)(c)) && c.fn !== 'T' && !(c.iv[2] === 6));
  const home = (c: Chord) => r(0)(c) && c.why !== 'leading', open = kind === 'development' || kind === 'lift';
  const per = bars === 8 ? band.rhythm : [1, 1, 1, 1], wants: Want[] = [];
  per.forEach((k, b) => { for (let i = 0; i < k; i++) wants.push({ t: b * 4 + (i * 4) / k, d: 4 / k }); });
  if (!open || !index) wants[0].ok = home;
  const at4 = wants.filter((w) => w.t < 16).at(-1)!, last = wants.at(-1)!;
  if (bars === 8 && !open) { at4.ok = half; wants.find((w) => w.t === 16)!.ok = (c) => c.fn === 'T'; }
  if (open) last.ok = half; else if (kind !== 'outro') { last.ok = home; wants.at(-2)!.ok = half; if (kind === 'intro' && bars === 4) wants.at(-2)!.ok = undefined; }
  if (kind === 'lift') for (const w of wants.slice(2)) w.ok = half;
  if (kind === 'outro') {
    wants[2].ok = home; wants[1].ok = (c) => c.fn !== 'T'; const next = keyOf(line, band, variation + 1);
    last.ok = undefined; last.only = h.roots ? undefined : door(next.tonic, next.mode); if (h.roots) last.ok = half;
  }
  if (lock) for (const w of wants) { const s = lock.slots.find((x) => x.t < lock.before && Math.abs(x.t - t0 - w.t) < 0.01); if (s) { w.only = s.c; w.ok = undefined; } }
  const earned = clamp(tr.rough * 0.55 + tr.range * 0.35 + (kind === 'climax' ? 0.25 : 0) + variation * 0.08, 0, 1.1);
  const chords = harmonise(raw, wants, key, h, earned, carry.chord, bars === 8 && !open ? carry.heard : [], rnd), slots: Slot[] = wants.map((w, i) => ({ t: t0 + w.t, d: w.d, c: chords[i], voicing: [] }));
  const chordAt = (t: number) => slots.findLast((s) => s.t <= t0 + t + 1e-6)!.c;

  // 3. The lead, fitted to the chords.
  const degs = refine(raw, chordAt, key, carry.lead, open ? 0.75 : 0.6);
  const lead: Note[] = raw.map((n, i) => ({ p: 'lead', t: t0 + n.t, d: n.d, m: sung(degs[i], chordAt(n.t), key), v: 0.7 + (n.pin === 'peak' ? 0.18 : 0), o: 0, orn: n.orn }));

  // 4. Bass, inner parts, second melody, then each player's own way of doing it.
  const energy = Array.from({ length: bars }, (_, b) => ({ intro: variation ? 0.22 : 0.1 + b * 0.055, theme: 0.5 + b * 0.012, development: 0.55 + b * 0.02, lift: 0.6 + b * 0.12, climax: 1, outro: 0.4 - b * 0.09 })[kind]);
  let bassAt = carry.bass || near(pc, band.range.bass[0] + 9, ...band.range.bass), voicing = carry.voicing;
  const roots = slots.map((s, i) => {
    const pedal = band.pedal ? pc : kind === 'lift' ? mod(pc + (h.functional ? 7 : 10), 12) : null;
    let low = near(pedal ?? s.c.root, bassAt, ...band.range.bass);
    // First inversion when it turns a leap into a step.
    const after = slots[i + 1], third = mod(s.c.root + s.c.iv[1], 12);
    if (pedal === null && h.functional && after && i && s.t % 16 !== 0 && s.c !== after.c && wants[i].ok !== half) { const x = near(third, bassAt, ...band.range.bass), y = near(after.c.root, x, ...band.range.bass); if (Math.abs(x - bassAt) + Math.abs(y - x) < Math.abs(low - bassAt) + Math.abs(near(after.c.root, low, ...band.range.bass) - low) - 3) low = x; }
    bassAt = low; voicing = s.voicing = voice(s.c, voicing, low, band);
    return low;
  });
  const notes = arrange({ band, kind, variation, t0, bars, slots, roots, lead, energy, key, rnd, counter: (bass) => (kind === 'intro' ? [] : counterpoint(slots, lead, bass, t0, bars, key, band, carry.counter, kind !== 'outro')) });
  if (reply) notes.push(...answer(reply, slots, key, band, t0, bars, kind));

  const lastOf = (p: Role) => notes.filter((n) => n.p === p && !n.voice).reduce<Note | null>((a, n) => (!a || n.t >= a.t ? n : a), null)?.m ?? null;
  return { index, kind, variation, ops: kind === 'development' ? PLANS[(variation + Math.round(tr.peak * 4)) % PLANS.length] : [], t0, bars, tonic, mode, notes: perform(notes, band, energy, t0, rnd), slots, says, energy, carry: { heard: bars === 8 && !open ? chords.map((c) => c.root) : carry.heard, chord: slots.at(-1)!.c, voicing, bass: roots.at(-1)!, counter: lastOf('counter'), lead: lastOf('lead') } };

  function decorate(ns: Raw[], random: Rnd, chance: number): Raw[] {
    const out: Raw[] = [];
    ns.forEach((n, i) => {
      const next = ns[i + 1];
      if (!next || n.pin === 'home' || n.pin === 'end' || n.d < 1 || random() > chance) { out.push(n); return; }
      const gap = Math.round(next.deg) - Math.round(n.deg), a = Math.abs(gap);
      if (a >= 2 && a <= 3) { const k = a - 1, s = 0.5; out.push({ ...n, d: n.d - k * s }); for (let j = 1; j <= k; j++) out.push({ t: n.t + n.d - (k - j + 1) * s, d: s, deg: Math.round(n.deg) + Math.sign(gap) * j, orn: true }); }
      else if (a <= 1 && n.d >= 1.5) { const up = random() > 0.35 ? 1 : -1; out.push({ ...n, d: n.d - 1 }, { t: n.t + n.d - 1, d: 0.5, deg: n.deg + up, orn: true }, { t: n.t + n.d - 0.5, d: 0.5, deg: n.deg, orn: true }); }
      else out.push(n);
    });
    return out;
  }
}

/** The second line speaks where the first one is holding its breath: the last bar of every phrase. */
function answer(reply: Line, slots: Slot[], key: { tonic: number; mode: Mode }, band: Band, t0: number, bars: number, kind: Kind): Note[] {
  const out: Note[] = [], tr = traits(reply), n = reply.secs > 2.5 ? 3 : reply.secs > 0.9 ? 4 : 6, len = 3 / n, steps = 3 + 5 * tr.range;
  for (let b = kind === 'development' ? 1 : 3; b < bars; b += kind === 'development' ? 2 : 4) {
    const raw: Raw[] = Array.from({ length: n }, (_, i) => ({ t: b * 4 + 1 + i * len, d: len, deg: ((at(reply.y, i / (n - 1)) - (tr.lo + tr.hi) / 2) / Math.max(0.1, tr.range)) * steps, pin: i === n - 1 ? 'end' : undefined }));
    const chordAt = (t: number) => slots.findLast((s) => s.t <= t0 + t + 1e-6)!.c, k = { ...key, tonic: key.tonic + 12 * Math.round((band.range.answer - key.tonic) / 12) };
    refine(raw, chordAt, k, null, 0.6).forEach((deg, i) => out.push({ p: 'answer', t: t0 + raw[i].t, d: raw[i].d, m: sung(deg, chordAt(raw[i].t), k), v: 0.62, o: 0 }));
  }
  return out;
}

/** People: louder in the middle of a phrase and on the beat, never exactly on time. */
function perform(notes: Note[], band: Band, energy: number[], t0: number, rnd: Rnd): Note[] {
  for (const n of notes) {
    const b = (n.t - t0) % 4, bar = clamp(Math.floor((n.t - t0) / 4), 0, energy.length - 1), arch = Math.sin((((n.t - t0) % 16) / 16) * Math.PI), e = energy[bar];
    const beat = b === 0 ? 1.06 : b === 2 ? 1.02 : b % 1 === 0 ? 0.97 : 0.9;
    n.v = clamp(n.v * (0.62 + 0.42 * e) * (n.p === 'pulse' ? 1 : beat * (0.94 + 0.12 * arch)) * (0.96 + rnd() * 0.08), 0.05, 1);
    const swung = band.swing && Math.abs(((n.t * 4) % 2) - 1) < 0.01 ? band.swing : 0;
    n.o = swung + (rnd() + rnd() - 1) * band.loose + (n.p === 'lead' ? band.lay : 0);
  }
  notes.sort((a, b) => a.t - b.t);
  // Players who slide between notes know where they are sliding from.
  const last: Partial<Record<Role, Note>> = {};
  for (const n of notes) { if (n.voice || !band.glide[n.p]) continue; const l = last[n.p]; if (l && Math.abs(l.t + l.d - n.t) < 0.06 && l.m !== n.m && Math.abs(l.m - n.m) <= 7) n.g = l.m; last[n.p] = n; }
  return notes;
}

/** The first bar of the line as it was first said: what the development keeps coming back to. */
export const motifOf = (line: Line, band: Band) => themeOf(line, band).motif;
export { pcs };
