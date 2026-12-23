/** Loads recordings, and is the mixing desk for one band: six strips, a hall, a tape echo, and a kick that makes room for itself. */
import type { Band } from './bands';
import { ROLES, type Note, type Role } from './compose';
import { resolve, type Picks } from './instruments';
import { DRUMS, hallKey, held, SR, zone, type Sound } from './voices';

const dB = (x: number) => 10 ** (x / 20);
export type Bank = Map<string, AudioBuffer>;
export const keyFor = (n: Note, band: Band, picks: Picks = {}) => { const r = resolve(n, band, picks); return zone(r.synth, r.m, n.v).key; };

// Decoded recordings belong to no particular context, so one shelf serves playing and saving.
const shelf = new Map<string, AudioBuffer>(), coming = new Map<string, Promise<void>>();
export const loaded = (file: string) => shelf.has(file);
/** Fetch and decode what is not here yet. A failure is forgotten, so it is tried again later; the synth voice covers it. */
export const load = (ctx: BaseAudioContext, files: readonly string[]) => Promise.all(files.filter((f) => !shelf.has(f)).map((f) => coming.get(f) ?? coming.set(f, fetch(`/audio-kits/${f}`)
  .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((b) => { shelf.set(f, b); }).catch(() => {}).finally(() => coming.delete(f))).get(f)!));
export function toBuffer(ctx: BaseAudioContext, s: Sound) { const b = ctx.createBuffer(s.ch.length, s.ch[0].length, SR); s.ch.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i)); return b; }

/** The last thing before the speakers: glue, a limiter, and a ceiling nothing passes. */
export function master(ctx: BaseAudioContext, level: number) {
  const input = ctx.createGain(), glue = ctx.createDynamicsCompressor(), limit = ctx.createDynamicsCompressor(), top = ctx.createWaveShaper(), out = ctx.createGain();
  input.gain.value = 0.36; glue.threshold.value = -22; glue.knee.value = 12; glue.ratio.value = 2; glue.attack.value = 0.025; glue.release.value = 0.22;
  limit.threshold.value = -6; limit.knee.value = 3; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.11;
  top.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.19 * Math.tanh((a - 0.7) / 0.19)); });
  out.gain.value = level;
  input.connect(glue).connect(limit).connect(top).connect(out).connect(ctx.destination);
  return { input, out };
}

export class Rig {
  readonly out: GainNode;
  private strips = {} as Record<Role, { input: GainNode; on: GainNode; low: BiquadFilterNode }>;
  private duck: GainNode;
  private hall: ConvolverNode;
  private nodes: AudioNode[] = [];
  private lfo: OscillatorNode;
  constructor(private ctx: BaseAudioContext, readonly band: Band, private bank: Bank, to: AudioNode, spb: number) {
    const keep = <T extends AudioNode>(n: T) => (this.nodes.push(n), n), gain = (v: number) => { const g = keep(ctx.createGain()); g.gain.value = v; return g; };
    const eq = (type: BiquadFilterType, f: number, q: number, g = 0) => { const b = keep(ctx.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
    const sum = gain(1), warm = keep(ctx.createWaveShaper()), k = band.drive;
    this.out = gain(dB(band.gain));
    warm.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * k) / k); warm.oversample = '2x';
    this.duck = gain(1); this.duck.connect(sum); sum.connect(warm).connect(this.out).connect(to);
    this.hall = keep(ctx.createConvolver()); this.hall.normalize = false; const room = gain(1), wet = gain(band.hall.level);
    room.connect(this.hall).connect(wet).connect(this.duck);
    // Tape: every repeat is duller than the last and never quite at the same speed.
    const echo = gain(1), tape = keep(ctx.createDelay(2)), back = gain(band.echo.back), dull = eq('lowpass', band.echo.dark, 0.5), thin = eq('highpass', 220, 0.6), wow = gain(0.0011);
    this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 0.55; this.lfo.connect(wow).connect(tape.delayTime); this.lfo.start(); tape.delayTime.value = Math.min(1.9, band.echo.beats * spb);
    echo.connect(tape).connect(dull).connect(thin).connect(back).connect(tape); thin.connect(this.duck); const damp = gain(0.35); thin.connect(damp).connect(room);
    for (const r of ROLES) {
      const m = band.mix[r], input = gain(dB(m.db)), on = gain(1), pan = keep(ctx.createStereoPanner()); pan.pan.value = m.pan;
      const low = eq('highpass', m.hp, 0.7); input.connect(low).connect(eq('peaking', m.bell[0], 0.9, m.bell[1])).connect(eq('highshelf', 5000, 0.7, m.air)).connect(on).connect(pan).connect(r === 'pulse' ? sum : this.duck);
      const a = gain(m.room), b = gain(m.echo); pan.connect(a).connect(room); if (m.echo) pan.connect(b).connect(echo);
      this.strips[r] = { input, on, low };
    }
    this.hang();
  }
  /** The hall arrives from the worker a moment after the band does. */
  hang() { const b = this.bank.get(hallKey(this.band.hall)); if (b && !this.hall.buffer) this.hall.buffer = b; }

  hear(role: Role, on: boolean, t: number, fade = 0.05) { const g = this.strips[role].on.gain; g.cancelScheduledValues(t); g.setTargetAtTime(on ? 1 : 0, t, fade); }

  /** A guest on a part may sit lower than the band's own player, so the strip stops cutting the bottom off. */
  open(role: Role, guest: boolean) { const hp = this.band.mix[role].hp; this.strips[role].low.frequency.value = guest ? Math.min(hp, 60) : hp; }

  play(n: Note, when: number, spb: number, picks: Picks = {}): boolean {
    const { ctx, band } = this, v = resolve(n, band, picks), voice = v.synth, rec = v.sample && shelf.get(v.sample[2]), drum = DRUMS.has(voice);
    let b = rec, rate = 1;
    if (rec) rate = v.hit ? 1 : 2 ** ((v.m - v.sample![0]) / 12);
    else {
      const z = zone(voice, v.m, n.v); let base = z.base; b = this.bank.get(z.key);
      // Not rendered yet: borrow the nearest one that is.
      if (!b) for (const k of [2, -2, 4, -4, 6, -6]) { const o = this.bank.get(`${voice}.${z.base + k}.${z.soft}`) ?? this.bank.get(`${voice}.${z.base + k}.${1 - z.soft}`); if (o && !drum) { b = o; base += k; break; } }
      rate = drum ? 1 : 2 ** ((v.m - base) / 12);
    }
    if (!b) return false;
    const src = ctx.createBufferSource(), g = ctx.createGain(), t = Math.max(when, ctx.currentTime), amp = n.v ** 1.35 * 1.5 * (rec ? v.sample![3] : 1); src.buffer = b;
    src.playbackRate.setValueAtTime(rate, t);
    if (n.g !== undefined && !drum) { src.playbackRate.setValueAtTime(rate * 2 ** ((n.g - n.m) / 12), t); src.playbackRate.exponentialRampToValueAtTime(rate, t + (band.glide[n.p] ?? 0.05)); }
    src.connect(g).connect(this.strips[n.p].input); g.gain.setValueAtTime(amp, t);
    if (voice === 'swell' || voice === 'riser') { const full = voice === 'swell' ? 4 : 2.5, want = n.d * spb; src.start(t + Math.max(0, want - full), Math.max(0, full - want)); return true; }
    src.start(t);
    if (drum) { if (voice === 'kick' && band.duck) { const d = this.duck.gain; d.setTargetAtTime(dB(-band.duck), t, 0.005); d.setTargetAtTime(1, t + 0.05, 0.085); } return true; }
    const long = held(voice), end = t + Math.max(0.05, n.d * spb * (long ? 0.98 : 1.15)), rel = long ? (voice === 'lowdrone' ? 0.4 : 0.075) : rec ? 0.22 : voice === 'moog' ? 0.02 : 0.14;
    g.gain.setTargetAtTime(0, end, rel); src.stop(end + rel * 7);
    return true;
  }
  leave(t: number) { this.out.gain.setTargetAtTime(0, t, 0.28); setTimeout(() => this.dispose(), Math.max(0, t - this.ctx.currentTime) * 1000 + 3000); }
  dispose() { try { this.lfo.stop(); } catch { /* already stopped */ } for (const n of this.nodes) n.disconnect(); }
}
