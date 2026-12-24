/**
 * The sound: recordings from public/audio-kits, seated in stereo, in a synthesised hall behind a limiter.
 * The same graph plays live and renders the WAV, so the file is what you heard.
 */
import { SETS, type Sample } from '../one-line/samples';
import { seconds, type Ev, type Piece } from './compose';
import { fit, ORCH, SECS, type Sec } from './music';

export type Seat = 'lead' | 'rest';
export type Seats = Partial<Record<Sec, Seat>>;

/** What is really played once a section has been featured (it takes the tune) or rested. */
export function performed(piece: Piece, seats: Seats): Ev[] {
  const lead = SECS.filter((s) => seats[s] === 'lead');
  const out = piece.notes.filter((n) => !seats[n.p] || (seats[n.p] === 'lead' && (ORCH[n.p].drum || n.p === 'timp')));
  for (const s of lead) {
    if (ORCH[s].drum || s === 'timp') continue;
    let last = -1;
    for (const n of piece.notes) if (n.r === 'mel' && n.t > last) { last = n.t; out.push({ ...n, p: s, m: fit(n.m, s), v: Math.min(1, n.v * 1.15), pizz: false }); }
  }
  return out.sort((a, b) => a.t - b.t);
}

const STRINGS: Sec[] = ['vn1', 'vn2', 'va', 'vc', 'cb'];
const HELD = new Set(['violin', 'viola', 'cello', 'flute', 'oboe', 'clarinet', 'bassoon', 'horn', 'trumpet', 'trombone', 'tuba']);
const TRIM: Partial<Record<Sec, number>> = { vn1: 0.85, vn2: 0.6, va: 0.65, vc: 0.75, cb: 0.8, fl: 0.7, ob: 0.55, cl: 0.6, bn: 0.55, hn: 0.55, tpt: 0.45, tbn: 0.4, tba: 0.45, harp: 1, hpd: 0.45, glock: 0.3, timp: 0.9, snare: 0.5, bd: 0.8, cym: 0.45 };

function sampleFor(p: Sec, m: number, pizz?: boolean): Sample {
  let name = ORCH[p].set!;
  // A section asked for notes below its recordings borrows its lower neighbour's, not a stretched tape.
  if (pizz && STRINGS.includes(p)) name = m < 52 ? 'upright' : 'pizz';
  else if (p === 'va' && m < 57) name = 'cello';
  else if (p === 'vc' && m < 43) name = 'upright';
  return SETS[name].reduce((a, b) => (Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a));
}
const HIT: Partial<Record<Sec, string>> = { snare: 'snare.mp3', bd: 'bassdrum.mp3', cym: 'cymbal.mp3' };
const fileOf = (n: Ev) => (ORCH[n.p].set ? sampleFor(n.p, n.m, n.pizz)[2] : HIT[n.p]);

interface Rec { buf: AudioBuffer; loop?: [number, number] }
const shelf = new Map<string, Rec>(), coming = new Map<string, Promise<void>>();
/** Held notes outlast the recording, so its middle is made into a seamless loop by cross-fading its end into its start. */
function looped(buf: AudioBuffer): Rec {
  const sr = buf.sampleRate, a = Math.floor(sr * 1.2), b = buf.length - Math.floor(sr * 0.5), x = Math.floor(sr * 0.6);
  if (b - a < x * 2) return { buf };
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < x; i++) { const u = (i + 1) / x, k = b - x + i; d[k] = d[k] * Math.cos((u * Math.PI) / 2) + d[a - x + i] * Math.sin((u * Math.PI) / 2); }
  }
  return { buf, loop: [a / sr, b / sr] };
}
/** Fetches only what these notes need. Rejects if a recording cannot be had. */
export async function load(ctx: BaseAudioContext, notes: Ev[]) {
  const files = [...new Set(notes.flatMap((n) => fileOf(n) ?? []))];
  await Promise.all(files.filter((f) => !shelf.has(f)).map((f) => coming.get(f) ?? coming.set(f, fetch(`/audio-kits/${f}`)
    .then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b))
    .then((b) => { shelf.set(f, HELD.has(f.split('-')[0]) ? looped(b) : { buf: b }); }).finally(() => coming.delete(f))).get(f)!));
}

export class Hall {
  readonly volume: GainNode;
  private buses = new Map<Sec, GainNode>();
  private live = new Set<AudioScheduledSourceNode>();
  private send: GainNode;
  private noise: AudioBuffer;
  constructor(readonly ctx: BaseAudioContext) {
    const sr = ctx.sampleRate, mix = ctx.createGain(), glue = ctx.createDynamicsCompressor(), limit = ctx.createDynamicsCompressor(), top = ctx.createWaveShaper(), verb = ctx.createConvolver(), wet = ctx.createGain();
    this.volume = ctx.createGain(); this.send = ctx.createGain();
    mix.gain.value = 0.4;
    glue.threshold.value = -18; glue.knee.value = 14; glue.ratio.value = 1.8; glue.attack.value = 0.03; glue.release.value = 0.3;
    limit.threshold.value = -5; limit.knee.value = 2; limit.ratio.value = 16; limit.attack.value = 0.002; limit.release.value = 0.15;
    // A ceiling under full scale, whatever arrives.
    top.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); });
    let s = 7; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647) * 2 - 1;
    const ir = ctx.createBuffer(2, Math.floor(sr * 2.4), sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; low += (rnd() - low) * (0.55 * Math.exp(-t) + 0.08); d[i] = t < 0.018 ? 0 : low * Math.exp(-t * 2.7); } }
    verb.buffer = ir; wet.gain.value = 0.42;
    this.send.connect(verb).connect(wet).connect(mix); mix.connect(this.volume).connect(glue).connect(limit).connect(top).connect(ctx.destination);
    for (const p of SECS) {
      const g = ctx.createGain(), pan = ctx.createStereoPanner(); pan.pan.value = ORCH[p].pan * 0.85;
      g.connect(pan); pan.connect(mix); pan.connect(this.send); this.buses.set(p, g);
    }
    this.noise = ctx.createBuffer(1, sr / 2, sr); const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = rnd();
  }
  level(p: Sec, v: number) { this.buses.get(p)!.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  private keep(src: AudioScheduledSourceNode) { this.live.add(src); src.onended = () => { this.live.delete(src); src.disconnect(); }; }
  private voice(buf: AudioBuffer, when: number, to: AudioNode, amp: number, attack: number, end: number, release: number, rate: number, offset = 0, loop?: [number, number]) {
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = buf; src.playbackRate.value = rate;
    if (loop) { src.loop = true; src.loopStart = loop[0]; src.loopEnd = loop[1]; }
    g.gain.setValueAtTime(attack ? 0 : amp, when); if (attack) g.gain.linearRampToValueAtTime(amp, when + attack);
    g.gain.setTargetAtTime(0, Math.max(end, when + attack), release / 3);
    src.connect(g).connect(to); src.start(when, offset); src.stop(Math.max(end, when + attack) + release * 2); this.keep(src);
  }
  private drum(when: number, to: AudioNode, midi: number, amp: number) {
    const { ctx } = this, f = 440 * 2 ** ((midi - 69) / 12);
    for (const [mult, a, decay] of [[1, 0.9, 1.1], [1.5, 0.35, 0.5], [1.99, 0.18, 0.3]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * mult * 1.05, when); o.frequency.exponentialRampToValueAtTime(f * mult, when + 0.12);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(amp * a, when + 0.006); g.gain.setTargetAtTime(0, when + 0.01, decay / 3);
      o.connect(g).connect(to); o.start(when); o.stop(when + decay * 1.6); this.keep(o);
    }
    const n = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = this.noise; low.type = 'lowpass'; low.frequency.value = f * 4;
    g.gain.setValueAtTime(amp * 0.6, when); g.gain.setTargetAtTime(0, when, 0.025); n.connect(low).connect(g).connect(to); n.start(when); n.stop(when + 0.2); this.keep(n);
  }
  play(n: Ev, when: number, dur: number) {
    const to = this.buses.get(n.p)!, amp = n.v ** 1.5 * (TRIM[n.p] ?? 0.6) * 1.8;
    if (n.p === 'timp') return this.drum(when, to, n.m, amp * 0.55);
    const file = fileOf(n), rec = file ? shelf.get(file) : undefined; if (!rec) return;
    if (ORCH[n.p].drum) return this.voice(rec.buf, when, to, amp, 0, when + 2.5, 0.2, 1);
    const [root] = sampleFor(n.p, n.m, n.pizz), rate = 2 ** ((n.m - root) / 12), held = rec.loop && !n.pizz;
    // A section is several players: a few copies, a touch out of tune and a touch late.
    const desk = n.pizz ? [[0, 0], [5, 0.014]] : STRINGS.includes(n.p) ? [[0, 0], [-7, 0.013], [6, 0.024]] : n.p === 'hn' ? [[0, 0], [-5, 0.015]] : [[0, 0]];
    for (const [cents, late] of desk) {
      const r = rate * 2 ** (cents / 1200);
      if (held) this.voice(rec.buf, when + late, to, amp / Math.sqrt(desk.length), STRINGS.includes(n.p) ? Math.min(0.09, dur * 0.3) : 0.025, when + late + dur * 0.97, STRINGS.includes(n.p) ? 0.28 : 0.14, r, dur < 0.7 && STRINGS.includes(n.p) ? 0.14 : 0, rec.loop);
      else this.voice(rec.buf, when + late, to, amp / Math.sqrt(desk.length), 0, when + late + Math.max(dur, n.pizz ? 0.6 : 1.4), 0.3, r);
    }
  }
  silence() { for (const s of this.live) { try { s.stop(); } catch { /* not started */ } s.disconnect(); } this.live.clear(); }
}

/** Plays a piece on the audio clock, looking a quarter of a second ahead. The visitor may lean on the tempo. */
export class Band {
  events: Ev[] = [];
  playing = false;
  private hall: Hall | null = null;
  private piece: Piece | null = null;
  private seats: Seats = {};
  private next = 0; private anchor = { time: 0, beat: 0 }; private held = 0; private lean = 1; private loud = 1; private timer = 0; private run = 0;
  constructor(private done: () => void) {}
  private desk() {
    if (!this.hall || this.hall.ctx.state === 'closed') { this.hall = new Hall(new AudioContext({ latencyHint: 'interactive' })); this.hall.volume.gain.value = this.loud; }
    return this.hall;
  }
  private get ctx() { return this.hall?.ctx as AudioContext; }
  now() { return this.ctx?.currentTime ?? 0; }
  timeOf(beat: number) { const p = this.piece!; return this.anchor.time + (seconds(beat, p.beats, p.bpm) - seconds(this.anchor.beat, p.beats, p.bpm)) / this.lean; }
  beat() {
    const p = this.piece; if (!p) return 0;
    if (!this.playing) return this.held;
    let lo = this.anchor.beat - 1, hi = p.beats + 8; const t = this.now();
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (this.timeOf(mid) < t) lo = mid; else hi = mid; }
    return lo;
  }
  set(piece: Piece, seats: Seats) { if (piece !== this.piece) { this.halt(); this.piece = piece; this.held = 0; } this.seats = seats; this.events = performed(piece, seats); this.seek(); for (const s of SECS) this.hall?.level(s, seats[s] === 'rest' ? 0 : seats[s] === 'lead' ? 1.4 : Object.values(seats).includes('lead') ? 0.75 : 1); }
  private seek() { const b = this.playing ? this.beat() + 0.05 : this.held; const i = this.events.findIndex((n) => n.t >= b); this.next = i < 0 ? this.events.length : i; }
  /** Call from a press. */
  async play() {
    const p = this.piece; if (!p) return;
    const run = ++this.run, hall = this.desk(), ctx = this.ctx;
    await ctx.resume();
    await load(ctx, [...p.notes, ...performed(p, this.seats)]);
    if (run !== this.run) return;
    for (const s of SECS) hall.level(s, 1);
    if (this.held >= p.beats - 0.1) this.held = 0;
    this.anchor = { time: ctx.currentTime + 0.12, beat: this.held };
    this.playing = true; this.set(p, this.seats);
    const i = this.events.findIndex((n) => n.t >= this.held); this.next = i < 0 ? this.events.length : i;
    clearInterval(this.timer); this.timer = window.setInterval(() => this.tick(), 30); this.tick();
  }
  private tick() {
    const p = this.piece!, hall = this.hall!;
    for (; this.next < this.events.length; this.next++) {
      const n = this.events[this.next], at = this.timeOf(n.t); if (at > this.now() + 0.25) break;
      // Late by more than a moment (a sleeping tab): leave it out rather than play a pile of notes at once.
      if (at > this.now() - 0.1) hall.play(n, Math.max(at, this.now()), this.timeOf(n.t + n.d) - at);
    }
    if (this.now() > this.timeOf(p.beats) + 1.5) { this.halt(); this.held = 0; this.done(); }
  }
  private halt() { this.run++; clearInterval(this.timer); this.playing = false; this.hall?.silence(); }
  pause() { const b = Math.max(0, this.beat()); this.halt(); this.held = b; }
  rewind() { this.halt(); this.held = 0; }
  tempo(x: number) { if (this.playing) { const beat = this.beat(); this.anchor = { time: this.now(), beat }; } this.lean = x; }
  loudness(x: number) { this.loud = x; if (this.hall) this.hall.volume.gain.setTargetAtTime(x, this.now(), 0.08); }
  /** A single note, for the keys and the stave. */
  async note(m: number, dur = 0.45) {
    const hall = this.desk(), n: Ev = { t: 0, d: 1, m: fit(m, 'fl'), v: 0.8, p: 'fl', r: 'mel' };
    await this.ctx.resume(); await load(this.ctx, [n]); hall.level('fl', 1); hall.play(n, this.now() + 0.01, dur);
  }
  close() { this.halt(); void this.ctx?.close(); this.hall = null; }
}

export async function render(piece: Piece, seats: Seats, loud = 1, lean = 1) {
  const sr = 44100, ctx = new OfflineAudioContext(2, Math.ceil((piece.secs / lean + 2) * sr), sr), hall = new Hall(ctx), events = performed(piece, seats);
  await load(ctx, events); hall.volume.gain.value = loud;
  const at = (b: number) => 0.05 + seconds(b, piece.beats, piece.bpm) / lean;
  for (const n of events) hall.play(n, at(n.t), at(n.t + n.d) - at(n.t));
  const buf = await ctx.startRendering();
  return { ch: [buf.getChannelData(0), buf.getChannelData(1)], sr };
}
