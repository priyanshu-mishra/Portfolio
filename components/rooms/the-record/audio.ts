/** The record's sound: a slow chord that tightens with the loss limit, a plucked line that follows the return,
 *  a low struck note on a breach and a whisper of surface noise. Created only from a press. */
import type { Rec } from './data';

export const DAYS_PER_SECOND = (100 / 3 / 60) * 21; // 33⅓ rpm, 21 days a turn
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Calm to tense: major tenth, suspended ninth, minor third, then a tritone. */
const CHORDS = [[38, 45, 54], [38, 45, 52], [38, 45, 53], [38, 44, 53]];

export interface Sound { tick(prev: number, day: number, speed: number, dt: number): void; suspend(on: boolean): void; dispose(): void }

export function createSound(rec: Rec): Sound {
  const ctx = new AudioContext(), sr = ctx.sampleRate;
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -12; limit.ratio.value = 14; limit.attack.value = 0.004;
  master.gain.setValueAtTime(0, ctx.currentTime); master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.4);
  master.connect(limit).connect(ctx.destination);

  const echo = ctx.createDelay(1), feed = ctx.createGain(), damp = ctx.createBiquadFilter(), send = ctx.createGain();
  echo.delayTime.value = 0.27; feed.gain.value = 0.34; damp.type = 'lowpass'; damp.frequency.value = 1500; send.gain.value = 0.35;
  send.connect(echo).connect(damp).connect(feed).connect(echo); damp.connect(master);

  const noise = ctx.createBuffer(1, sr * 5, sr), nd = noise.getChannelData(0);
  for (let i = 0, lp = 0; i < nd.length; i++) { lp += 0.25 * (Math.random() * 2 - 1 - lp); nd[i] = lp * 0.018; }
  for (let p = 0; p < 40; p++) { const at = Math.floor(Math.random() * (nd.length - 90)), a = (Math.random() - 0.5) * (p % 9 ? 0.07 : 0.2); for (let i = 0; i < 90; i++) nd[at + i] += a * Math.exp(-i / 14); }
  const surf = ctx.createBufferSource(), surfGain = ctx.createGain();
  surf.buffer = noise; surf.loop = true; surfGain.gain.value = 0; surf.connect(surfGain).connect(master); surf.start();

  const bedFilter = ctx.createBiquadFilter(), bed = ctx.createGain();
  bedFilter.type = 'lowpass'; bedFilter.frequency.value = 500; bed.gain.value = 0; bedFilter.connect(bed).connect(master);
  const voices = [0, 1, 2, 3, 4, 5].map((i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = hz(CHORDS[0][i >> 1]); o.detune.value = i % 2 ? 6 : -5;
    g.gain.value = [0.4, 0.26, 0.2][i >> 1]; o.connect(g).connect(bedFilter); o.start();
    return o;
  });

  // Karplus-Strong plucks, made once per pitch and direction.
  const made = new Map<string, AudioBuffer>();
  function pluck(midi: number, reversed: boolean) {
    const key = `${midi}${reversed}`;
    let b = made.get(key);
    if (b) return b;
    b = ctx.createBuffer(1, Math.floor(sr * 1.1), sr);
    const d = b.getChannelData(0), period = Math.round(sr / hz(midi));
    for (let i = 0, lp = 0; i < period; i++) { lp += 0.45 * (Math.random() * 2 - 1 - lp); d[i] = lp; }
    for (let i = period; i < d.length; i++) d[i] = 0.4985 * (d[i - period] + d[i - period + 1]);
    for (let i = 0; i < 300; i++) d[d.length - 1 - i] *= i / 300;
    if (reversed) d.reverse();
    made.set(key, b);
    return b;
  }
  function note(midi: number, vel: number, when: number, rate: number, reversed: boolean) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = pluck(midi, reversed); s.playbackRate.value = rate; g.gain.value = vel;
    s.connect(g); g.connect(master); g.connect(send); s.start(when);
  }
  function strike(when: number, rate: number, reversed: boolean) {
    [[1, 0.34], [2.01, 0.12], [2.99, 0.06], [4.2, 0.025]].forEach(([mul, vol]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz(38) * mul * rate;
      if (reversed) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + 0.7); g.gain.linearRampToValueAtTime(0, when + 0.73); }
      else { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, when + 2.6 / Math.sqrt(mul)); }
      o.connect(g); g.connect(master); o.start(when); o.stop(when + 2.8);
    });
  }

  let chord = 0, lastNote = 0, lastStrike = 0;
  return {
    tick(prev, day, speed, dt) {
      const now = ctx.currentTime, v = Math.abs(speed), moving = Math.min(v / 4, 1);
      const rate = Math.min(1.5, Math.max(0.6, Math.sqrt(v / DAYS_PER_SECOND)));
      const lim = Math.abs(rec.lim[Math.round(day)]), tension = Math.min(1, Math.max(0, Math.log(lim / 110) / Math.log(6)));
      const c = Math.min(3, Math.floor(tension * 4));
      if (c !== chord) { chord = c; voices.forEach((o, i) => o.frequency.setTargetAtTime(hz(CHORDS[c][i >> 1]), now, 0.5)); }
      voices.forEach((o, i) => o.detune.setTargetAtTime((i % 2 ? 6 : -5) + 600 * Math.log2(rate), now, 0.15));
      bedFilter.frequency.setTargetAtTime(380 + 1100 * tension, now, 0.4);
      bed.gain.setTargetAtTime(0.16 * moving, now, 0.25);
      surfGain.gain.setTargetAtTime(0.5 * moving, now, 0.08);
      surf.playbackRate.setTargetAtTime(Math.max(0.3, rate), now, 0.05);

      const a = Math.round(prev), b = Math.round(day);
      if (a === b || v < 0.5) return;
      const dir = b > a ? 1 : -1, span = Math.abs(b - a);
      for (let j = 1; j <= Math.min(span, 60); j++) {
        const k = a + dir * j, when = now + 0.03 + (j / span) * dt;
        if (rec.breach[k] && when - lastStrike > 0.12) { strike(when, rate, dir < 0); lastStrike = when; }
        if (when - lastNote < 0.065) continue;
        lastNote = when;
        const ret = rec.ret[k], deg = Math.max(-8, Math.min(9, Math.round(ret / 38)));
        const midi = 62 + 12 * Math.floor(deg / 7) + DORIAN[((deg % 7) + 7) % 7];
        note(midi, (k % 5 ? 0.075 : 0.12) + 0.13 * Math.min(Math.abs(ret) / 260, 1), when, rate, dir < 0);
      }
    },
    suspend(on) { void (on ? ctx.suspend() : ctx.resume()); },
    dispose() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => void ctx.close(), 250);
    },
  };
}
