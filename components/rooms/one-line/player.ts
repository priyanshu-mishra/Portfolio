/** The conductor: composes ahead, keeps the tempo map, hands notes to the band and takes changes at the next beat or bar. */
import type { Band } from './bands';
import { compose, FORM, FRESH, ROLES, type Carry, type Note, type Role, type Say, type Section, type Slot } from './compose';
import type { Line } from './gesture';
import { resolve, type Picks } from './instruments';
import { load, loaded, keyFor, master, Rig, toBuffer, type Bank } from './rig';
import { hallKey, render, SR } from './voices';

export interface Piece extends Section { from: Carry; next: number }
interface Mark { beat: number; time: number; spb: number }

/** Tempo of one bar: the band's own, leaned on by how fast the line was drawn, easing off at the very end. */
export function spbOf(band: Band, line: Line, s: { kind: string; bars: number }, bar: number) {
  const hand = Math.min(1.07, Math.max(0.94, 1.04 - 0.045 * Math.log2(line.secs / 1.5))), rubato = band.style === 'midnight' || band.style === 'drone' ? 0 : 1;
  const ease = s.kind === 'outro' ? [1, 0.97, 0.92, 0.9][bar] ?? 1 : s.kind === 'climax' && bar === 0 ? 0.97 : 1;
  return 60 / (band.bpm * hand * (rubato ? ease : 1));
}

/** Notes rendered in a worker when there is one, on the page when there is not. */
class Bench {
  private worker: Worker | null = null;
  private waiting: string[] = [];
  onmessage: (() => void) | null = null;
  constructor(private ctx: BaseAudioContext, readonly bank: Bank = new Map()) {
    try {
      this.worker = new Worker(new URL('./voices.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<{ key: string; ch: Float32Array[] }>) => { this.add(e.data.key, e.data.ch); };
      this.worker.onerror = () => { this.worker = null; this.slow(); };
    } catch { this.worker = null; }
  }
  private add(key: string, ch: Float32Array[]) { this.bank.set(key, toBuffer(this.ctx, { ch })); this.waiting = this.waiting.filter((k) => k !== key); this.onmessage?.(); }
  want(keys: Iterable<string>) {
    const all = new Set(keys); this.waiting = [...all].filter((k) => !this.bank.has(k));
    // shortcut: drops the oldest renderings past 190; raise it if a band ever needs more than that at once.
    if (this.bank.size > 190) for (const k of this.bank.keys()) { if (this.bank.size <= 150) break; if (!all.has(k) && !k.startsWith('hall')) this.bank.delete(k); }
    if (this.worker) this.worker.postMessage(this.waiting); else this.slow();
  }
  private slow() { const k = this.waiting[0]; if (k) setTimeout(() => { if (this.bank.has(k)) return; this.add(k, render(k).ch); this.slow(); }, 0); }
  ready(keys: string[]) { return keys.every((k) => this.bank.has(k)); }
  close() { this.worker?.terminate(); this.worker = null; this.waiting = []; }
}

export class Player {
  pieces: Piece[] = [];
  readonly bands: { beat: number; band: Band }[] = [];
  playing = false;
  /** Goes up whenever the written music changes. */
  version = 0;
  muted = new Set<Role>();
  solo: Role | null = null;
  thin = false;
  /** Instruments the visitor has chosen, and for a change just made, the beat it starts on and what played before. */
  picks: Picks = {};
  private turns: Partial<Record<Role, { at: number; was?: string }>> = {};
  private ctx: AudioContext | null = null;
  private bench: Bench | null = null;
  private desk: ReturnType<typeof master> | null = null;
  private rigs: { beat: number; rig: Rig }[] = [];
  private marks: Mark[] = [];
  private timer = 0; private wait = 0;
  constructor(public line: Line, public band: Band, public reply: Line | null, private changed: () => void) {}

  /** Call from a press. Resolves when the first note is about to sound. */
  async start(at = 0.9) {
    const ctx = (this.ctx ??= new AudioContext({ latencyHint: 'interactive', sampleRate: SR })); void ctx.resume();
    this.bench ??= new Bench(ctx); this.desk ??= master(ctx, 0); this.halt();
    this.pieces = []; this.marks = []; this.bands.length = 0; this.bands.push({ beat: 0, band: this.band });
    this.add(FRESH, 0, 0); this.turns = {};
    const first = this.pieces[0].notes.filter((n) => n.t < 8), files = first.flatMap((n) => resolve(n, this.band, this.picks).sample?.[2] ?? []), t0 = performance.now(), run = ++this.wait;
    this.fetch(-1);
    // Give the recordings a moment. After that the synth voices stand in, so there is never silence.
    const ready = () => first.every((n) => { const f = resolve(n, this.band, this.picks).sample?.[2]; return (f && loaded(f)) || (this.bench!.ready([keyFor(n, this.band, this.picks)]) && (!f || performance.now() - t0 > 1800)); });
    void load(ctx, files);
    while (!ready() && performance.now() - t0 < 6000) await new Promise((r) => setTimeout(r, 20));
    if (run !== this.wait || !this.ctx) return;
    const when = Math.max(ctx.currentTime + 0.12, ctx.currentTime + at - (performance.now() - t0) / 1000);
    for (const m of this.marks) m.time += when;
    this.rigs = [{ beat: 0, rig: new Rig(ctx, this.band, this.bench.bank, this.desk.input, this.marks[0].spb) }]; for (const r of ROLES) if (this.picks[r]) this.rigs[0].rig.open(r, true); this.bench.onmessage = () => this.rigs.forEach((r) => r.rig.hang());
    this.listen(); this.fade(1); this.playing = true;
    clearInterval(this.timer); this.timer = window.setInterval(this.tick, 40); this.tick(); this.changed();
  }
  private fade(to: number) { const g = this.desk!.out.gain, t = this.ctx!.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to * 0.8, t + (to ? 0.06 : 0.12)); }
  pause() { if (!this.playing || !this.ctx) return; this.playing = false; clearInterval(this.timer); this.fade(0); const c = this.ctx; setTimeout(() => { if (!this.playing) void c.suspend(); }, 160); this.changed(); }
  resume() { if (this.playing || !this.ctx || !this.pieces.length) return; this.playing = true; void this.ctx.resume().then(() => this.fade(1)); this.timer = window.setInterval(this.tick, 40); this.changed(); }
  /** Stop for good: the next start is a new piece. */
  halt() { this.wait++; clearInterval(this.timer); this.playing = false; const t = this.ctx?.currentTime ?? 0; if (this.desk && this.ctx) this.fade(0); for (const r of this.rigs) r.rig.leave(t); this.rigs = []; this.pieces = []; this.changed(); }

  /** Where the music is, in beats, as heard. */
  beat() { const c = this.ctx; if (!c || !this.marks.length || !this.rigs.length) return -1; return this.beatAt(c.currentTime - (c.outputLatency || 0)); }
  private beatAt(t: number) { const m = this.marks.findLast((x) => x.time <= t) ?? this.marks[0]; return m.beat + (t - m.time) / m.spb; }
  private timeOf(b: number) { const m = this.marks.findLast((x) => x.beat <= b + 1e-6) ?? this.marks[0]; return m.time + (b - m.beat) * m.spb; }
  bandAt(b: number) { return (this.bands.findLast((x) => x.beat <= b + 1e-6) ?? this.bands[0])?.band ?? this.band; }
  pieceAt(b: number) { return this.pieces.findLast((p) => p.t0 <= b + 1e-6) ?? this.pieces[0]; }
  slotAt(b: number): Slot | undefined { return this.pieceAt(b)?.slots.findLast((s) => s.t <= b + 1e-6); }
  sayAt(b: number): Say | undefined { return this.pieceAt(b)?.says.findLast((s) => s.t <= b + 1e-6); }

  private make(from: Carry, index: number, t0: number, lock?: { slots: Slot[]; before: number }): Piece { return { ...compose({ line: this.line, reply: this.reply, band: this.band, index, t0, carry: from, lock }), from, next: 0 }; }
  private mark(p: Piece, from = p.t0) { for (let b = 0; b < p.bars; b++) { const beat = p.t0 + b * 4; if (beat < from - 1e-6) continue; const l = this.marks.at(-1); this.marks.push({ beat, time: l ? l.time + (beat - l.beat) * l.spb : 0, spb: spbOf(this.band, this.line, p, b) }); } }
  private add(from: Carry, index: number, t0: number) { const p = this.make(from, index, t0); this.pieces.push(p); this.mark(p); this.version++; return p; }
  private ahead(beat: number) { let l = this.pieces.at(-1)!; while (l.t0 + l.bars * 4 < beat + 64) l = this.add(l.carry, l.index + 1, l.t0 + l.bars * 4); while (this.pieces.length > 2 && this.pieces[1].t0 < beat - 40) this.pieces.shift(); while (this.marks.length > 2 && this.marks[1].beat < beat - 40) this.marks.shift(); }
  private picksAt(t: number): Picks { const out = { ...this.picks }; for (const [r, x] of Object.entries(this.turns) as [Role, { at: number; was?: string }][]) if (t < x.at - 1e-6) out[r] = x.was; return out; }
  private fetch(beat: number) {
    const keys: string[] = [hallKey(this.band.hall)], seen: string[] = [], files = new Set<string>();
    for (const p of this.pieces) for (const n of p.notes) if (n.t >= beat && n.t < beat + 72) {
      const band = this.bandAt(n.t), picks = this.picksAt(n.t), file = resolve(n, band, picks).sample?.[2];
      if (file) files.add(file);
      if (!file || !loaded(file)) seen.push(keyFor(n, band, picks));
    }
    if (this.ctx) void load(this.ctx, [...files]);
    this.bench?.want([...seen.slice(0, 12), ...keys, ...seen.slice(12)]);
  }
  /** Give a part to someone else, from the next beat. Undefined hands it back to the band's own player. */
  pick(role: Role, id: string | undefined) {
    const at = this.rigs.length ? this.soon(1) : 0, was = this.picks[role];
    this.picks = { ...this.picks, [role]: id }; this.turns[role] = { at, was };
    for (const { rig } of this.rigs) rig.open(role, !!id);
    if (this.rigs.length) this.fetch(this.beatAt(this.ctx!.currentTime));
    this.version++;
  }
  private known = 0;
  private tick = () => {
    const c = this.ctx!, look = document.hidden ? 2.6 : 0.2, now = c.currentTime, to = this.beatAt(now + look);
    this.ahead(this.beatAt(now));
    if (this.pieces.at(-1)!.index !== this.known) { this.known = this.pieces.at(-1)!.index; this.fetch(this.beatAt(now)); }
    for (const p of this.pieces) while (p.next < p.notes.length && p.notes[p.next].t < to) { const n = p.notes[p.next++], spb = this.marks.findLast((m) => m.beat <= n.t + 1e-6)?.spb ?? 0.6, rig = this.rigs.findLast((r) => r.beat <= n.t + 1e-6)?.rig; rig?.play(n, this.timeOf(n.t) + n.o, spb, this.picksAt(n.t)); }
  };

  /** Rewrite everything from a beat on. Chords already sounding stay; so do notes already played. */
  private rewrite(from: number, lock: boolean) {
    const i = this.pieces.findLastIndex((p) => p.t0 < from - 1e-6); if (i < 0) return;
    const old = this.pieces[i], p = this.make(old.from, old.index, old.t0, lock ? { slots: old.slots, before: from } : undefined);
    p.notes = [...old.notes.filter((n) => n.t < from), ...p.notes.filter((n) => n.t >= from)]; p.next = Math.min(old.next, p.notes.filter((n) => n.t < from).length);
    p.slots = [...old.slots.filter((s) => s.t < from), ...p.slots.filter((s) => s.t >= from)]; p.says = [...old.says.filter((s) => s.t < from), ...p.says.filter((s) => s.t >= from)];
    this.pieces.length = i; this.pieces.push(p); this.marks = this.marks.filter((m) => m.beat < from - 1e-6); this.mark(p, from); this.version++;
    this.ahead(this.beatAt(this.ctx!.currentTime)); this.fetch(this.beatAt(this.ctx!.currentTime));
  }
  private soon(grid: number) { return Math.ceil((this.beatAt(this.ctx!.currentTime + 0.26) + 0.01) / grid) * grid; }
  bend(line: Line) { this.line = line; if (this.rigs.length) this.rewrite(this.soon(1), true); }
  answer(line: Line | null) { this.reply = line; if (this.rigs.length) this.rewrite(this.soon(1), true); }
  /** A different band from the next bar. Returns the beat it starts on. */
  swap(band: Band) {
    if (band === this.band) return -1;
    this.band = band; if (!this.rigs.length) return -1;
    const at = this.soon(4), t = this.timeOf(at);
    while (this.bands.at(-1)!.beat >= at) { this.bands.pop(); this.rigs.pop()?.rig.dispose(); }
    if (!this.bands.length) this.bands.push({ beat: at, band });
    const last = this.rigs.at(-1); this.bands.push({ beat: at, band }); this.rewrite(at, false);
    this.rigs.push({ beat: at, rig: new Rig(this.ctx!, band, this.bench!.bank, this.desk!.input, spbOf(band, this.line, { kind: '', bars: 8 }, 1)) }); last?.rig.leave(t); if (this.rigs.length > 3) this.rigs.shift();
    for (const r of ROLES) if (this.picks[r]) this.rigs.at(-1)!.rig.open(r, true);
    this.listen(); return at;
  }
  /** Notes already rendered, for a bounce to start from. */
  get bank() { return this.bench?.bank; }
  /** Who can be heard right now. */
  on(r: Role) { return this.thin ? r === 'lead' : this.solo ? r === this.solo : !this.muted.has(r); }
  listen(fade = 0.04) { const t = this.ctx?.currentTime ?? 0; for (const { rig } of this.rigs) for (const r of ROLES) rig.hear(r, this.on(r), t, fade); }
  dispose() { this.halt(); this.bench?.close(); const c = this.ctx; this.ctx = null; if (c) setTimeout(() => void c.close(), 250); }
}

/** One whole time through the form. */
export function score(line: Line, reply: Line | null, band: Band) { const out: Section[] = []; let carry = FRESH, t0 = 0; for (let i = 0; i < FORM; i++) { const s = compose({ line, reply, band, index: i, t0, carry }); out.push(s); carry = s.carry; t0 += s.bars * 4; } return out; }

/** The same desk, the same notes, faster than real time. `progress` runs from 0 to 1. */
export async function bounce(line: Line, reply: Line | null, band: Band, on: (r: Role) => boolean, picks: Picks = {}, bank?: Bank, progress: (x: number) => void = () => {}): Promise<AudioBuffer> {
  const parts = score(line, reply, band), marks: Mark[] = []; let time = 0.1;
  for (const s of parts) for (let b = 0; b < s.bars; b++) { const spb = spbOf(band, line, s, b); marks.push({ beat: s.t0 + b * 4, time, spb }); time += spb * 4; }
  const ctx = new OfflineAudioContext(2, Math.ceil((time + 3) * SR), SR), made: Bank = new Map(bank), notes: Note[] = parts.flatMap((s) => s.notes).filter((n) => on(n.p)).sort((a, b) => a.t - b.t);
  const files = [...new Set(notes.flatMap((n) => resolve(n, band, picks).sample?.[2] ?? []))];
  progress(0.02); await load(ctx, files); progress(0.1);
  // Synth sounds are only computed where no recording covers the note, shared between a few workers.
  const keys = [...new Set([hallKey(band.hall), ...notes.flatMap((n) => { const f = resolve(n, band, picks).sample?.[2]; return f && loaded(f) ? [] : [keyFor(n, band, picks)]; })])].filter((k) => !made.has(k));
  const benches = Array.from({ length: Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) }, () => new Bench(ctx, made));
  let have = 0;
  await Promise.all(benches.map((bench, i) => { const mine = keys.filter((_, k) => k % benches.length === i); return new Promise<void>((done) => { bench.onmessage = () => { progress(0.1 + 0.4 * (++have / Math.max(1, keys.length))); if (bench.ready(mine)) done(); }; if (!mine.length) done(); else bench.want(mine); }); }));
  for (const b of benches) b.close();
  const desk = master(ctx, 1), rig = new Rig(ctx, band, made, desk.input, marks[0].spb); for (const r of ROLES) if (picks[r]) rig.open(r, true);
  // Hand the notes over a few seconds at a time: quicker to mix, and it says how far it has got.
  let next = 0, m = 0; const STEP = 4, at = (n: Note) => { while (m < marks.length - 1 && marks[m + 1].beat <= n.t + 1e-6) m++; return marks[m].time + (n.t - marks[m].beat) * marks[m].spb + n.o; };
  const feed = (until: number) => { while (next < notes.length) { const t = at(notes[next]); if (t > until) break; rig.play(notes[next++], t, marks[m].spb, picks); } };
  const whole = ctx.length / SR;
  if (typeof ctx.suspend !== 'function') feed(Infinity);
  else { feed(STEP + 1); for (let t = STEP; t < whole; t += STEP) void ctx.suspend(t).then(() => { feed(t + STEP + 1); progress(0.5 + 0.5 * (t / whole)); return ctx.resume(); }); }
  return ctx.startRendering();
}
export function wav(buf: AudioBuffer): Blob {
  const n = buf.length, v = new DataView(new ArrayBuffer(44 + n * 4)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, pcm(L[i]), true); v.setInt16(46 + i * 4, pcm(R[i]), true); }
  return new Blob([v.buffer], { type: 'audio/wav' });
}
