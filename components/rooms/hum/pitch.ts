/**
 * Hum to notes, in plain TypeScript: YIN pitch detection with parabolic interpolation, a median filter,
 * octave repair, segmentation on pitch and loudness, a tuning correction for people who hum between the keys,
 * then a tempo estimate and quantising.
 */
import { clamp, mod, type Note, type Tune } from './music';

export const RATE = 16000, WIN = 1024, HOP = 160;
const TMIN = Math.floor(RATE / 1100), TMAX = Math.ceil(RATE / 70);
export const FRAME = WIN + TMAX;

/** Averaged decimation: enough of a low-pass for finding a fundamental. */
export function down(x: Float32Array, sr: number) {
  const k = sr / RATE; if (k <= 1.001) return x;
  const out = new Float32Array(Math.floor(x.length / k));
  for (let i = 0; i < out.length; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let s = 0; for (let j = a; j < b; j++) s += x[j]; out[i] = s / (b - a); }
  return out;
}

const d = new Float32Array(TMAX + 1);
/** One frame: pitch as a fractional MIDI number (null when there is none) and loudness. */
export function yin(x: Float32Array, at = 0): { midi: number | null; rms: number } {
  let e = 0; for (let i = 0; i < WIN; i++) e += x[at + i] ** 2;
  const rms = Math.sqrt(e / WIN);
  if (rms < 0.004) return { midi: null, rms };
  let sum = 0, best = -1; d[0] = 1;
  for (let tau = 1; tau <= TMAX; tau++) {
    let s = 0; for (let i = 0; i < WIN; i++) { const v = x[at + i] - x[at + i + tau]; s += v * v; }
    sum += s; d[tau] = sum ? (s * tau) / sum : 1;
  }
  for (let tau = TMIN; tau < TMAX; tau++) if (d[tau] < 0.16) { while (tau + 1 < TMAX && d[tau + 1] < d[tau]) tau++; best = tau; break; }
  if (best < 0) { let lo = TMIN; for (let tau = TMIN; tau < TMAX; tau++) if (d[tau] < d[lo]) lo = tau; if (d[lo] > 0.32) return { midi: null, rms }; best = lo; }
  const a = d[best - 1], b = d[best], c = d[best + 1], den = a - 2 * b + c, tau = best + (den ? clamp((a - c) / (2 * den), -1, 1) : 0);
  return { midi: 69 + 12 * Math.log2(RATE / tau / 440), rms };
}

export interface Frame { midi: number | null; rms: number }
export function track(x: Float32Array) { const out: Frame[] = []; for (let i = 0; i + FRAME <= x.length; i += HOP) out.push(yin(x, i)); return out; }

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };

/** Heard notes in seconds, pitches already on the keys. */
export function segment(frames: Frame[]) {
  const loud = [...frames.map((f) => f.rms)].sort((a, b) => a - b), at = (q: number) => loud[Math.floor(q * (loud.length - 1))] ?? 0;
  const gate = Math.max(0.006, Math.min(at(0.1) * 3, at(0.9) * 0.25), at(0.9) * 0.08);
  const raw = frames.map((f) => (f.rms >= gate ? f.midi : null));
  const med = raw.map((v, i) => { if (v === null) return null; const w = raw.slice(Math.max(0, i - 3), i + 4).filter((q) => q !== null) as number[]; return w.length >= 3 ? median(w) : null; });
  const fixed = med.map((v, i) => {
    if (v === null) return null;
    const near = med.slice(Math.max(0, i - 30), i + 31).filter((q) => q !== null) as number[], ref = median(near), off = v - ref, oct = Math.round(off / 12);
    return oct && Math.abs(off - oct * 12) < 1 ? v - oct * 12 : v;
  });
  type Seg = { a: number; b: number; p: number[] };
  const segs: Seg[] = []; let cur: Seg | null = null, away: number[] = [], gap = 0, peak = 0, dipped = false;
  const close = () => { if (cur && cur.p.length >= 7) segs.push(cur); cur = null; away = []; };
  fixed.forEach((v, i) => {
    const r = frames[i].rms;
    if (v === null) { if (++gap >= 4) close(); return; }
    gap = 0;
    // The same note sung twice: the voice dips and comes back without stopping.
    if (cur && r < peak * 0.45) dipped = true;
    if (cur && dipped && r > peak * 0.7) close();
    if (!cur) { cur = { a: i, b: i, p: [v] }; peak = r; dipped = false; return; }
    peak = Math.max(peak, r);
    if (Math.abs(v - median(cur.p.slice(-40))) > 0.7) {
      away.push(v);
      // A new note once it has settled somewhere else; a slide keeps moving and is not counted until it lands.
      if (away.length >= 7 && Math.max(...away.slice(-7)) - Math.min(...away.slice(-7)) < 0.8) { const p = away.slice(-7); close(); cur = { a: i - 6, b: i, p }; peak = r; dipped = false; }
    } else { away = []; cur.p.push(v); cur.b = i; }
  });
  close();
  // A scoop up or down into a note is part of that note.
  for (let i = segs.length - 2; i >= 0; i--) { const s = segs[i], n = segs[i + 1]; if (s.p.length < 16 && n.a - s.b <= 2 && Math.abs(median(s.p) - median(n.p)) < 2.2) { n.a = s.a; segs.splice(i, 1); } }
  if (!segs.length) return [];
  const centre = segs.map((s) => ({ v: median(s.p.slice(Math.floor(s.p.length * 0.15), Math.ceil(s.p.length * 0.9))), w: s.p.length }));
  // How far off the keys the whole hum sits: the circular mean of every note's fraction.
  let sx = 0, sy = 0; for (const c of centre) { sx += c.w * Math.cos(2 * Math.PI * c.v); sy += c.w * Math.sin(2 * Math.PI * c.v); }
  const offset = Math.atan2(sy, sx) / (2 * Math.PI);
  return segs.map((s, i) => ({ m: Math.round(centre[i].v - offset), on: (s.a * HOP) / RATE, off: ((s.b + 1) * HOP) / RATE }));
}

/** Seconds to beats: the tempo whose eighth-note grid the onsets sit on best, leaning towards a walking pace. */
export function quantise(heard: { m: number; on: number; off: number }[]): Tune {
  if (!heard.length) return { notes: [], bpm: 96 };
  const h = heard.slice(0, 48), gaps = h.slice(1).map((n, i) => n.on - h[i].on);
  let bpm = 96, best = Infinity;
  for (let b = 60; b <= 144; b += 2) {
    const u = 30 / b; let err = 0;
    for (const g of gaps) { const k = Math.max(1, Math.round(g / u)); err += ((g - k * u) / u) ** 2 + (k % 2 ? 0.03 : 0); }
    err = err / Math.max(1, gaps.length) + 0.12 * Math.log2(b / 96) ** 2;
    if (err < best) { best = err; bpm = b; }
  }
  const u = 30 / bpm, notes: Note[] = []; let t = 0;
  h.forEach((n, i) => {
    const next = h[i + 1], span = next ? next.on - n.on : n.off - n.on, held = n.off - n.on;
    const d = clamp(Math.round(span / u), 1, 8) / 2, sung = clamp(Math.round(held / u), 1, 8) / 2;
    notes.push({ m: n.m, t, d: Math.min(d, next ? d : sung) }); t += d;
  });
  return { notes: place(notes), bpm };
}

/** Moves the whole tune by octaves so it sits on a treble stave. */
export function place(notes: Note[]) {
  if (!notes.length) return notes;
  const mid = median(notes.map((n) => n.m)), shift = Math.round((74 - mid) / 12) * 12;
  return notes.map((n) => ({ ...n, m: n.m + shift - (mod(n.m + shift, 1) || 0) }));
}

export const transcribe = (x: Float32Array, sr: number) => quantise(segment(track(down(x, sr))));
