/** Five synthesised voices into a shared room, soft saturation and a limiter. Works live and offline. */
import type { Params } from './logic';

export interface Kit { ctx: BaseAudioContext; dry: GainNode; send: GainNode; master: GainNode; noise: AudioBuffer }

export function makeKit(ctx: BaseAudioContext): Kit {
  const sr = ctx.sampleRate;
  let seed = 7;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 2147483648 - 1;
  const noise = ctx.createBuffer(1, sr, sr);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = rnd(); });
  // A short, dull room.
  const ir = ctx.createBuffer(2, Math.round(sr * 0.45), sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let low = 0;
    for (let i = Math.round(sr * 0.008); i < d.length; i++) { low += (rnd() - low) * 0.45; d[i] = low * Math.exp(-i / (sr * 0.085)); }
  }
  const dry = ctx.createGain(), send = ctx.createGain(), room = ctx.createConvolver(), shape = ctx.createWaveShaper();
  const limit = ctx.createDynamicsCompressor(), master = ctx.createGain();
  room.buffer = ir;
  shape.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6));
  shape.oversample = '2x';
  limit.threshold.value = -8; limit.knee.value = 3; limit.ratio.value = 16; limit.attack.value = 0.002; limit.release.value = 0.12;
  send.connect(room).connect(dry);
  dry.connect(shape).connect(limit).connect(master).connect(ctx.destination);
  master.gain.value = 0.6;
  return { ctx, dry, send, master, noise };
}

/** An envelope gain: up in `attack`, then an exponential fall to silence over `decay`. */
function env(k: Kit, t: number, peak: number, decay: number, attack = 0.002, room = 0) {
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + attack + decay);
  g.gain.linearRampToValueAtTime(0, t + attack + decay + 0.01);
  g.connect(k.dry);
  if (room) { const s = k.ctx.createGain(); s.gain.value = room; g.connect(s).connect(k.send); }
  return g;
}
function osc(k: Kit, type: OscillatorType, f: number, t: number, len: number, to: AudioNode) {
  const o = k.ctx.createOscillator();
  o.type = type; o.frequency.value = f; o.connect(to); o.start(t); o.stop(t + len);
  return o;
}
function hiss(k: Kit, t: number, len: number, to: AudioNode) {
  const s = k.ctx.createBufferSource();
  s.buffer = k.noise; s.loop = true; s.connect(to); s.start(t, (t * 7.3) % 0.9); s.stop(t + len);
}
function filter(k: Kit, type: BiquadFilterType, f: number, q: number, to: AudioNode) {
  const b = k.ctx.createBiquadFilter();
  b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to);
  return b;
}

export function hit(k: Kit, voice: number, t: number, p: Params) {
  const r = 2 ** (p.tune / 12), tone = p.tone / 100, long = p.decay / 100;
  if (voice === 0) {
    const d = 0.14 + long * 0.55, o = osc(k, 'sine', 50 * r, t, d + 0.05, env(k, t, 1.1, d, 0.001));
    o.frequency.setValueAtTime((140 + tone * 140) * r, t);
    o.frequency.exponentialRampToValueAtTime(48 * r, t + 0.085);
    hiss(k, t, 0.02, filter(k, 'highpass', 1800, 0.7, env(k, t, 0.05 + tone * 0.3, 0.012, 0.001)));
  } else if (voice === 1) {
    const d = 0.08 + long * 0.3, body = env(k, t, 0.34, d * 0.55, 0.001, 0.2);
    for (const f of [184, 331]) { const o = osc(k, 'triangle', f * r, t, d + 0.05, body); o.frequency.setValueAtTime(f * r * 1.3, t); o.frequency.exponentialRampToValueAtTime(f * r, t + 0.03); }
    hiss(k, t, d + 0.03, filter(k, 'highpass', 900, 0.7, filter(k, 'peaking', (2200 + tone * 4000) * r, 1, env(k, t, 0.3 + tone * 0.25, d, 0.001, 0.3))));
  } else if (voice === 2) {
    const d = 0.025 + long * 0.32, out = filter(k, 'highpass', 6200 + tone * 3000, 0.9, env(k, t, 0.2, d, 0.001, 0.07));
    const band = filter(k, 'bandpass', 8500 + tone * 3000, 0.6, out);
    for (const m of [2, 3.0, 4.16, 5.43, 6.79, 8.21]) osc(k, 'square', 205 * m * r, t, d + 0.03, band);
    const air = k.ctx.createGain(); air.gain.value = 0.9; air.connect(out); hiss(k, t, d + 0.03, air);
  } else if (voice === 3) {
    const d = 0.1 + long * 0.6, f = 55 * r;
    const lp = filter(k, 'lowpass', 120, 6, env(k, t, 0.38, d, 0.004));
    lp.frequency.setValueAtTime(220 + tone * tone * 3200, t);
    lp.frequency.exponentialRampToValueAtTime(110 + tone * 200, t + d * 0.7);
    osc(k, 'sawtooth', f, t, d + 0.05, lp); osc(k, 'square', f * 1.004, t, d + 0.05, lp);
    osc(k, 'sine', f, t, d + 0.05, env(k, t, 0.34, d, 0.004));
  } else {
    // A minor seventh, two slightly detuned saws to a note.
    const d = 0.08 + long * 0.55, lp = filter(k, 'lowpass', 400, 2.5, env(k, t, 0.075, d, 0.006, 0.55));
    lp.frequency.setValueAtTime(700 + tone * 4200, t);
    lp.frequency.exponentialRampToValueAtTime(350 + tone * 600, t + d);
    for (const semi of [0, 3, 7, 10]) for (const cents of [-7, 7]) osc(k, 'sawtooth', 220 * r * 2 ** ((semi * 100 + cents) / 1200), t, d + 0.05, lp);
  }
}
