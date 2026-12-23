/** A lookahead clock on AudioContext time (frames only ever read it), and the offline bounce. */
import { VOICES, has, hitTime, offsetMs, paramsAt, patternForBar, stepSeconds, type State } from './logic';
import { hit, makeKit, type Kit } from './synth';

export interface Feed { state: State; pattern: number; felt: boolean }
const AHEAD = 0.15;

function playStep(kit: Kit, { state, felt }: Feed, p: number, step: number, barStart: number, now: number) {
  for (let v = 0; v < VOICES.length; v++) {
    if (!has(state.patterns[p], v, step)) continue;
    hit(kit, v, Math.max(now, hitTime(barStart, step, state.tempo, offsetMs(state, p, v, step, felt))), paramsAt(state, p, v, step));
  }
}

export class Transport {
  private kit: Kit | null = null;
  private timer = 0;
  private step = 0; private bar = 0; private barStart = 0;
  private queue: { at: number; step: number; pattern: number }[] = [];
  constructor(private feed: () => Feed) {}

  private open(): Kit {
    const kit = (this.kit ??= makeKit(new AudioContext({ latencyHint: 'interactive' })));
    void (kit.ctx as AudioContext).resume();
    return kit;
  }
  /** Hear one voice when it is chosen or programmed while stopped. */
  audition(voice: number, step: number) {
    const kit = this.open(), f = this.feed();
    hit(kit, voice, kit.ctx.currentTime + 0.01, paramsAt(f.state, f.pattern, voice, step));
  }
  start() {
    const kit = this.open(), g = kit.master.gain, t = kit.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(0.6, t + 0.03);
    this.step = 0; this.bar = 0; this.barStart = t + 0.08; this.queue = [];
    clearInterval(this.timer);
    this.timer = window.setInterval(this.tick, 25);
    this.tick();
  }
  stop() {
    clearInterval(this.timer); this.timer = 0; this.queue = [];
    const kit = this.kit;
    if (kit) kit.master.gain.setTargetAtTime(0, kit.ctx.currentTime, 0.02);
  }
  private tick = () => {
    const kit = this.kit!, f = this.feed(), now = kit.ctx.currentTime, dur = stepSeconds(f.state.tempo);
    while (this.barStart + this.step * dur < now + AHEAD) {
      const p = patternForBar(f.state, this.bar, f.pattern);
      playStep(kit, f, p, this.step, this.barStart, now);
      this.queue.push({ at: this.barStart + this.step * dur, step: this.step, pattern: p });
      // Advance by the step length in force now, so a tempo change never jumps.
      if (++this.step === 16) { this.step = 0; this.bar++; this.barStart += 16 * dur; }
    }
    // Keep a little history: what is heard trails the clock by the output latency.
    while (this.queue.length > 1 && this.queue[1].at <= now - 0.5) this.queue.shift();
  };
  /** The grid step being heard now and how far through it we are, or null. */
  position(): { step: number; pattern: number; frac: number } | null {
    const kit = this.kit; if (!kit || !this.timer) return null;
    const ctx = kit.ctx as AudioContext, now = ctx.currentTime - (ctx.outputLatency || 0);
    let q = null;
    for (const e of this.queue) if (e.at <= now) q = e;
    return q && { step: q.step, pattern: q.pattern, frac: Math.min(1, (now - q.at) / stepSeconds(this.feed().state.tempo)) };
  }
  dispose() {
    this.stop();
    const ctx = this.kit?.ctx as AudioContext | undefined;
    this.kit = null;
    if (ctx) setTimeout(() => void ctx.close(), 150);
  }
}

/** Four bars of what you hear, as a 16-bit stereo WAV. */
export async function bounce(f: Feed): Promise<Blob> {
  const rate = 44100, bar = 16 * stepSeconds(f.state.tempo), lead = 0.05;
  const ctx = new OfflineAudioContext(2, Math.ceil((lead + bar * 4 + 0.8) * rate), rate), kit = makeKit(ctx);
  for (let b = 0; b < 4; b++) for (let s = 0; s < 16; s++) playStep(kit, f, patternForBar(f.state, b, f.pattern), s, lead + b * bar, 0);
  const buf = await ctx.startRendering(), n = buf.length, view = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true); view.setUint32(24, rate, true);
  view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = (x: number) => Math.max(-1, Math.min(1, x)) * 32767;
  for (let i = 0; i < n; i++) { view.setInt16(44 + i * 4, pcm(L[i]), true); view.setInt16(46 + i * 4, pcm(R[i]), true); }
  return new Blob([view.buffer], { type: 'audio/wav' });
}
