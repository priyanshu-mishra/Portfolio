/** A stand-in hummer for the check: vibrato, slides between notes, breath noise, and a chosen amount out of tune. */
import type { Tune } from './music';

export function hum(tune: Tune, sr: number, { cents = 0, seed = 1, noise = 0.012 } = {}) {
  let s = seed; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647) * 2 - 1;
  const spb = 60 / tune.bpm, end = tune.notes.at(-1)!.t + tune.notes.at(-1)!.d, out = new Float32Array(Math.ceil((end * spb + 0.8) * sr));
  let phase = 0, prev = tune.notes[0].m;
  for (const n of tune.notes) {
    const from = Math.floor((0.25 + n.t * spb) * sr), len = Math.floor(n.d * spb * sr), sung = Math.floor(len * 0.9);
    for (let i = 0; i < sung; i++) {
      const t = i / sr, glide = Math.max(0, 1 - t / 0.07), m = n.m + cents / 100 + (prev - n.m) * glide * 0.6 + 0.4 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t / 0.2);
      phase += (2 * Math.PI * 440 * 2 ** ((m - 12 - 69) / 12)) / sr;
      const env = Math.min(1, t / 0.035, (sung - i) / sr / 0.04);
      out[from + i] = env * 0.22 * (Math.sin(phase) + 0.45 * Math.sin(2 * phase) + 0.2 * Math.sin(3 * phase));
    }
    prev = n.m;
  }
  for (let i = 0; i < out.length; i++) out[i] += rnd() * noise;
  return out;
}
