/** How each band turns a melody, a bass line and some chords into parts for its players. */
import type { Band } from './bands';
import type { Kind, Note, Role, Slot } from './compose';
import { clamp, isTone, mod, SCALE, type Mode, type Rnd } from './theory';

export interface Job {
  band: Band; kind: Kind; variation: number; t0: number; bars: number; slots: Slot[]; roots: number[]; lead: Note[]; energy: number[]; key: { tonic: number; mode: Mode }; rnd: Rnd;
  counter: (bass: Note[]) => Note[];
}

export function arrange(j: Job): Note[] {
  const { band, kind, variation, t0, bars, slots, roots, energy, rnd, key } = j, notes: Note[] = [], id = band.style;
  const put = (p: Role, t: number, d: number, m: number, v: number, voice?: string) => { if (t < t0 + bars * 4 - 1e-6) notes.push({ p, t, d, m, v, o: 0, voice }); };
  const E = (t: number) => energy[clamp(Math.floor((t - t0) / 4), 0, bars - 1)], bar = (t: number) => Math.floor((t - t0) / 4 + 1e-6), first = kind === 'intro' && !variation;
  const [bl, bh] = band.range.bass, fifth = (r: number, s: Slot) => { const pc = mod(s.c.root + s.c.iv[2], 12); let m = r + mod(pc - r, 12); if (m > bh) m -= 12; return m < bl ? r : m; };
  const oct = (r: number) => (r + 12 <= bh + 5 ? r + 12 : r - 12 >= bl ? r - 12 : r);
  /** The note before a change of root: a step of the key, or a half step when the band leans that way. */
  const approach = (r: number, next: number) => {
    const S = SCALE[key.mode], dir = next === r ? (rnd() > 0.5 ? 1 : -1) : Math.sign(r - next); // from the side the bass is already on
    if (id === 'midnight' && rnd() > 0.45) return next + dir;
    for (const k of [2, 1]) if (S.includes(mod(next + dir * k - key.tonic, 12))) return next + dir * k;
    return next + dir;
  };
  const each = (f: (s: Slot, r: number, next: number, i: number, e: number) => void) => slots.forEach((s, i) => f(s, roots[i], roots[i + 1] ?? roots[i], i, E(s.t)));
  const joins = first ? { bass: 4, chords: 2, pulse: 5 } : kind === 'intro' ? { bass: 1, chords: 0, pulse: 2 } : { bass: 0, chords: 0, pulse: 0 };

  // Lead: alone at first; at the climax it is doubled.
  notes.push(...j.lead);
  if (kind === 'climax') {
    const double = { strings: ['ensemble', -12], midnight: ['synth', 12], desert: ['guitar', -12], film: ['ensemble', 12], drone: ['flute', 12] }[id] as [string, number];
    for (const n of j.lead) if (n.d >= 0.5) put('lead', n.t, n.d, n.m + double[1], n.v * 0.55, double[0]);
  }

  if (id === 'strings') {
    each((s, r, next, i, e) => {
      if (bar(s.t) >= joins.bass) {
        const walk = s.d >= 4 && r !== next && kind !== 'outro' && (kind !== 'lift');
        if (kind === 'climax' && s.d >= 4) { put('bass', s.t, 1.5, r, 0.85); put('bass', s.t + 1.5, 0.5, r, 0.6); put('bass', s.t + 2, 1, fifth(r, s), 0.75); put('bass', s.t + 3, 1, approach(r, next), 0.75); }
        else if (walk) { put('bass', s.t, e > 0.5 ? 2 : 3, r, 0.7); if (e > 0.5) put('bass', s.t + 2, 1, fifth(r, s), 0.55); put('bass', s.t + 3, 1, approach(r, next), 0.58); }
        else put('bass', s.t, s.d, r, 0.7);
      }
      if (bar(s.t) < joins.chords) return;
      const v = s.voicing, low = r + (r < 43 ? 12 : 0);
      if (kind === 'outro' || (first && bar(s.t) < 4)) { [low, ...v].forEach((m, k) => put('chords', s.t + k * 0.09, s.d - k * 0.09, m, 0.42)); return; }
      if (kind === 'development' && bar(s.t) % 4 < 2) { for (let t = 0; t < s.d; t++) { if (t % 2 === 0) put('chords', s.t + t, 0.9, low, 0.46); for (const m of v) put('chords', s.t + t + 0.5, 0.42, m, 0.34); } return; }
      const wide = [low, v[0], v[1], v[2], v[0] + 12, v[2], v[1], v[0]], fast = kind === 'climax' ? 0.25 : 0.5, run = kind === 'climax' ? [low, v[0], v[1], v[2], v[0] + 12, v[1] + 12, v[0] + 12, v[2]] : wide;
      for (let t = 0, k = 0; t < s.d - 1e-6; t += fast, k++) put('chords', s.t + t, k % 8 === 0 ? 2 : 0.9, run[k % 8], (k % 4 === 0 ? 0.48 : 0.34) + (kind === 'climax' ? 0.06 : 0));
    });
    for (let b = joins.pulse; b < bars; b++) {
      if (kind === 'outro' || (kind === 'intro' && variation)) break;
      const s = (t: number) => slots.findLast((x) => x.t <= t + 1e-6)!, T = t0 + b * 4;
      const at = kind === 'climax' ? [1, 1.5, 3, 3.5] : kind === 'development' ? [0.5, 1, 1.5, 2.5, 3, 3.5] : kind === 'lift' ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] : b % 2 ? [1, 2, 3, 3.5] : [1, 2, 3];
      at.forEach((x, k) => { const v = s(T + x).voicing; put('pulse', T + x, 0.5, v[(k + b) % v.length] - (kind === 'climax' ? 0 : 0), 0.45 + (kind === 'lift' ? b * 0.1 : 0)); });
      if (b === bars - 1 && kind !== 'development') [0, 1, 2, 3].forEach((k) => put('pulse', T + 3 + k * 0.25, 0.25, s(T + 3).voicing[0] + [0, 0, 0, 0][k], 0.4 + k * 0.09));
    }
  }

  if (id === 'midnight') {
    each((s, r, next, i, e) => {
      const B = bar(s.t);
      if (B >= joins.bass) {
        if (kind === 'outro' || kind === 'intro' || s.d < 4) { put('bass', s.t, s.d * 0.85, r, 0.75); if (s.d >= 4 && kind !== 'outro') put('bass', s.t + 3.5, 0.4, approach(r, next), 0.6); }
        else {
          const P: [number, number, number, number][] = B % 2 ? [[0, 0.7, r, 0.9], [0.75, 0.2, r, 0.5], [1.5, 0.45, oct(r), 0.7], [2.5, 0.7, r, 0.8], [3.25, 0.2, fifth(r, s), 0.55], [3.5, 0.42, approach(r, next), 0.7]] : [[0, 1.1, r, 0.9], [1.75, 0.2, r, 0.5], [2.25, 0.6, fifth(r, s), 0.72], [3, 0.4, r, 0.7], [3.75, 0.2, approach(r, next), 0.62]];
          for (const [t, d, m, v] of P) put('bass', s.t + t, d, m, v * (0.85 + e * 0.15));
        }
      }
      if (B < joins.chords) return;
      const hits: [number, number, number][] = s.d < 4 ? [[0, 1.6, 0.5]] : kind === 'intro' || kind === 'outro' ? [[0, 3.6, 0.46]] : B % 2 ? [[0, 0.7, 0.5], [1.25, 0.3, 0.36], [2.5, 1.3, 0.48]] : [[0, 1.4, 0.52], [1.75, 0.8, 0.42], [3.25, 0.5, 0.38]];
      for (const [t, d, v] of hits) s.voicing.forEach((m, k) => put('chords', s.t + t + k * 0.012, d, m, v - k * 0.015));
    });
    kit(['X..x......x..x..', 'X.....x...X.....', 'X..x......X...x.', 'X.....x.x.x...x.'], ['....X.......X...', '....X..o.o..X..o', '....X.......X.o.', '....X..o....X.oo'], (b, e) => {
      for (let i = 0; i < 16; i++) {
        const t = b * 4 + i / 4;
        if (e > 0.32 && i % 2 === 0) hit('hat', t, i % 4 === 2 ? 0.5 : 0.3); else if (e > 0.55 && rnd() > 0.35) hit('hat', t, 0.17);
        if (e > 0.48) hit('shaker', t, i % 4 === 0 ? 0.2 : i % 2 ? 0.26 : 0.34);
        if (e > 0.5 && i % 8 === 6 && b % 2) hit('open', t, 0.34);
        if (e > 0.55 && [3, 6, 11, 14][b % 4] === i) hit('rim', t, 0.4);
      }
    });
  }

  if (id === 'desert') {
    each((s, r, next, i, e) => {
      const B = bar(s.t);
      if (B >= joins.bass) {
        if (kind === 'outro' || s.d < 4) put('bass', s.t, s.d, r, 0.75);
        else { put('bass', s.t, 1.5, r, 0.8); if (e > 0.4) put('bass', s.t + 1.5, 0.5, r, 0.5); put('bass', s.t + 2, e > 0.4 ? 1 : 2, fifth(r, s), 0.62); if (e > 0.4) { put('bass', s.t + 3, 0.5, B % 2 ? oct(r) : fifth(r, s), 0.5); put('bass', s.t + 3.5, 0.5, approach(r, next), 0.6); } }
      }
      if (B < joins.chords) return;
      const v = s.voicing, low = r + 12;
      if (kind === 'outro' || kind === 'intro') { [low, ...v].forEach((m, k) => put('chords', s.t + k * 0.11, s.d, m, 0.46)); return; }
      const run = B % 2 ? [low, v[1], v[2], v[0], v[1], v[2], v[0], v[1]] : [low, v[0], v[1], v[2], v[1], v[0], v[2], v[1]];
      for (let k = 0; k < s.d * 2; k++) if (!(kind === 'theme' && k % 8 === 5 && rnd() > 0.4)) put('chords', s.t + k / 2, 2, run[k % 8], k % 8 === 0 ? 0.55 : k % 2 ? 0.34 : 0.42);
      if (kind === 'climax') v.forEach((m, k) => { put('chords', s.t + k * 0.03, 2, m, 0.42); if (s.d >= 4) put('chords', s.t + 2.5 - k * 0.03, 1.5, m, 0.36); });
    });
    kit(['X.........x.....', 'X.......x.x.....', 'X.....x...x.....', 'X.........x...x.'], ['........o.......', '....o.......o...', '........X.......', '....X.......X...'], (b, e) => {
      for (let i = 0; i < 8; i++) { if (e > 0.3) hit('brush', b * 4 + i / 2, i % 2 ? 0.34 : 0.22); if (e > 0.55) hit('shaker', b * 4 + i / 2 + (i % 2 ? 0.02 : 0), i % 2 ? 0.3 : 0.18); }
      if (e > 0.6 && b % 4 === 3) { hit('tom', b * 4 + 2.5, 0.5, 45); hit('tom', b * 4 + 3, 0.56, 41); }
    });
  }

  if (id === 'film') {
    each((s, r, next, i, e) => {
      const B = bar(s.t), v = s.voicing, drive = kind === 'development' || kind === 'climax' || kind === 'lift';
      if (B >= joins.bass) {
        put('bass', s.t, s.d, r, drive ? 0.5 : 0.62, 'lowstrings');
        if (drive || (kind === 'theme' && B >= 4)) { const q = kind === 'theme' ? 0.5 : 0.25, up = r + 12, f = fifth(r + 12, s), pat = [r + 12, r + 12, f + (f < r + 12 ? 12 : 0), r + 12, up, up, up + (s.c.iv[1]), up]; for (let t = 0, k = 0; t < s.d - 1e-6; t += q, k++) put('bass', s.t + t, q * 0.8, q === 0.5 ? pat[(k * 2) % 8] : pat[k % 8], (k % 4 === 0 ? 0.72 : 0.44) * (0.75 + e * 0.25), 'spicc'); }
      }
      if (B < joins.chords) return;
      v.forEach((m, k) => put('chords', s.t, s.d * 0.96, m, (kind === 'climax' ? 0.66 : 0.42) - k * 0.02, kind === 'theme' || kind === 'intro' || kind === 'outro' ? 'ensemble' : undefined));
    });
    const root = (t: number) => { let m = roots[slots.indexOf(slots.findLast((x) => x.t <= t0 + t + 1e-6)!)]; while (m < 41) m += 12; while (m > 53) m -= 12; return m; };
    for (let b = joins.pulse; b < bars; b++) {
      const e = energy[b], T = b * 4, m = root(T);
      if (kind === 'intro' || kind === 'outro') { if (b % 4 === 0 || b === 5) hit('timp', T, 0.4, m); continue; }
      hit('timp', T, 0.5 + e * 0.35, m);
      if (e > 0.5 && b % 2) { hit('timp', T + 3, 0.45, root(T + 3)); hit('timp', T + 3.5, 0.52, root(T + 3.5)); }
      if (kind === 'development' || kind === 'climax') for (const [x, v] of (b % 2 ? [[0, 0.7], [0.75, 0.4], [1.5, 0.6], [2.5, 0.55], [3, 0.4], [3.25, 0.42], [3.5, 0.55]] : [[0, 0.75], [1.5, 0.5], [2, 0.42], [3, 0.6]])) hit('taiko', T + x, v * (0.6 + e * 0.4), 36);
      if (kind === 'climax') { if (b % 4 === 0) hit('crash', T, b ? 0.5 : 0.8); for (const x of [1, 3]) hit('snare', T + x, 0.4); }
      if (kind === 'lift') for (let k = 0; k < 16; k++) hit('timp', T + k / 4, 0.18 + ((b * 16 + k) / 64) * 0.5, root(T + k / 4));
    }
    if (kind === 'lift') { hit('swell', bars * 4 - 6, 0.8, 60, 6); for (let k = 0; k < 8; k++) hit('snare', bars * 4 - 2 + k / 4, 0.2 + k * 0.06); }
    if (kind === 'theme' || kind === 'development') hit('swell', bars * 4 - 6, 0.36, 60, 6);
  }

  if (id === 'drone') {
    for (let b = joins.bass; b < bars; b += 2) put('bass', t0 + b * 4, Math.min(8, (bars - b) * 4), roots[0], 0.6);
    // Four plucks to a cycle: the fifth (or the chord's own note), then the tonic three times, the last one low.
    const S = key.tonic + 12 * Math.round((62 - key.tonic) / 12);
    for (let t = first ? 0 : 0, k = 0; t < bars * 4; t++, k++) { const c = slots.findLast((s) => s.t <= t0 + t + 1e-6)!.c, five = isTone(c, S + 7) ? S - 5 : isTone(c, S + 5) ? S - 7 : S - 2; put('chords', t0 + t, 4, [five, S, S, S - 12][k % 4], [0.5, 0.42, 0.44, 0.52][k % 4]); }
    hands();
  }

  // The second melody is written last, against the bass exactly as it will be played.
  const low = notes.filter((n) => n.p === 'bass' && n.voice !== 'spicc').sort((a, b) => a.t - b.t);
  if (!(kind === 'intro' && !variation)) {
    const c = j.counter(low);
    if (id === 'midnight') for (const n of c) { put('counter', n.t, 0.5, n.m, 0.6); if (n.d >= 1.5 && energy[bar(n.t)] > 0.5) put('counter', n.t + 0.75, 0.4, n.m, 0.3); }
    else notes.push(...c);
    if (kind === 'climax' && id === 'strings') each((s) => { put('counter', s.t, s.d, s.voicing[1], 0.42, 'ensemble'); put('counter', s.t, s.d, s.voicing[2], 0.36, 'ensemble'); });
  }
  return notes;

  function hit(voice: string, t: number, v: number, m = 60, d = 0.25) { put('pulse', t0 + t, d, m, v, voice); }
  /** Kick and snare from patterns that change with the energy, a fill in the last bar, a crash after it. */
  function kit(kicks: string[], snares: string[], top: (b: number, e: number) => void) {
    const soft = id === 'desert';
    for (let b = joins.pulse; b < bars; b++) {
      const e = energy[b], T = b * 4, last = b === bars - 1 && kind !== 'outro' && kind !== 'intro';
      if (kind === 'outro' && b > 1) break;
      const k = kicks[(b + variation) % 2 + (e > 0.55 ? 2 : 0)], s = snares[(b % 2) + (e > 0.55 ? 2 : 0)];
      for (let i = 0; i < 16; i++) {
        if (last && i >= 8) break;
        if (k[i] !== '.' && e > 0.2 && !(kind === 'lift' && b >= 2 && !soft)) hit(soft ? 'softkick' : 'kick', T + i / 4, k[i] === 'X' ? 0.9 : 0.62);
        if (s[i] !== '.' && e > 0.3) hit(soft ? 'brushsnare' : 'snare', T + i / 4, s[i] === 'X' ? 0.8 : 0.24);
      }
      if (last && !soft) { const f = [[2, 0.5], [2.25, 0.35], [2.5, 0.6], [2.75, 0.3], [3, 0.7], [3.25, 0.45], [3.5, 0.8], [3.75, 0.6]]; for (const [x, v] of f) if (kind === 'lift' || rnd() > 0.25) hit(kind === 'lift' ? 'snare' : rnd() > 0.5 ? 'rim' : 'snare', T + x, v * 0.85); if (kind === 'lift') hit('riser', T, 0.6, 60, 4); }
      if (last && soft) for (const [x, m] of [[2, 50], [2.5, 47], [3, 45], [3.5, 41]]) hit('tom', T + x, 0.45 + x * 0.06, m);
      if (b === 0 && kind === 'climax') hit('crash', T, soft ? 0.4 : 0.6);
      top(b, last && kind === 'lift' ? 0.3 : e);
    }
  }
  /** Sixteen beats as four fours, the low drum leaving the third four and coming back to announce the return. */
  function hands() {
    const T = key.tonic % 12, high = 60 + (T > 6 ? T - 12 : T) + 0, cycle = ['dha', 'dhin', 'dhin', 'dha', 'dha', 'dhin', 'dhin', 'dha', 'dha', 'tin', 'tin', 'na', 'na', 'dhin', 'dhin', 'dha'];
    const say = (w: string, t: number, v: number) => {
      if (w === 'dha' || w === 'na') hit('na', t, v * 0.85, high); if (w === 'dhin' || w === 'tin') hit('tin', t, v * 0.8, high);
      if (w === 'dha' || w === 'dhin' || w === 'ge') hit('ge', t, v * 0.9, high - 24); if (w === 'te' || w === 're') hit('te', t, v * (w === 'te' ? 0.6 : 0.48), high);
    };
    for (let b = joins.pulse; b < bars; b++) {
      const e = energy[b];
      if ((kind === 'outro' && b > 1)) break;
      // A phrase said three times that lands on one: how a cycle announces that something is about to change.
      if (b === bars - 1 && kind !== 'intro' && kind !== 'outro') { for (let k = 0; k < 3; k++) ['dha', 'te', 'te', 'dha', ''].forEach((w, i) => w && say(w, b * 4 + k * 1.25 + i / 4 + 0.25, 0.7 + k * 0.1)); continue; }
      for (let q = 0; q < 4; q++) {
        const t = b * 4 + q, i = (b % 4) * 4 + q; say(cycle[i], t, (i === 0 ? 0.95 : 0.75) * (0.65 + e * 0.35));
        if (e > 0.5) { const f = rnd(); if (f > 0.45) say('te', t + 0.5, 0.6); if (e > 0.65 && f > 0.3) { say('re', t + 0.75, 0.6); if (f > 0.6) say('te', t + 0.25, 0.5); } if (e > 0.7 && q === 3) say('ge', t + 0.5, 0.6); }
      }
    }
  }
}
