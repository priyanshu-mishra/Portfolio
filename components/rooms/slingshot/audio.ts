/** One soft tone per body, louder and bent by nearness and approach. Synthesised; no samples. */
const NOTES = [130.81, 196, 293.66, 329.63, 440, 493.88, 587.33, 659.25];

export class Sky {
  private ctx = new AudioContext();
  private out: GainNode;
  private voices: { osc: OscillatorNode; gain: GainNode; base: number; last: number }[] = [];

  constructor() {
    const lim = this.ctx.createDynamicsCompressor();
    lim.threshold.value = -12; lim.ratio.value = 20; lim.attack.value = 0.003;
    this.out = this.ctx.createGain(); this.out.gain.value = 0;
    this.out.connect(lim).connect(this.ctx.destination);
    this.on(true);
  }

  on(yes: boolean) {
    if (yes) void this.ctx.resume();
    this.out.gain.setTargetAtTime(yes ? 0.5 : 0, this.ctx.currentTime, 0.08);
  }

  private voice(i: number) {
    while (this.voices.length <= i) {
      const k = this.voices.length, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = k % 3 === 0 ? 'triangle' : 'sine'; osc.frequency.value = NOTES[k % NOTES.length]; gain.gain.value = 0;
      osc.connect(gain).connect(this.out); osc.start();
      this.voices.push({ osc, gain, base: NOTES[k % NOTES.length], last: -1 });
    }
    return this.voices[i];
  }

  /** d is the distance to body i; the change since last call gives the Doppler bend. */
  hear(i: number, d: number, dt: number) {
    const v = this.voice(i), now = this.ctx.currentTime;
    const closing = v.last < 0 || dt <= 0 ? 0 : (v.last - d) / dt;
    v.last = d;
    const near = Math.max(0, 1 - d / 230);
    v.gain.gain.setTargetAtTime(near * near * 0.34, now, 0.05);
    v.osc.frequency.setTargetAtTime(v.base * (1 + Math.max(-0.18, Math.min(0.18, closing / 420))), now, 0.04);
  }

  hush() {
    for (const v of this.voices) { v.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); v.last = -1; }
  }

  private note(f: number, at: number, len: number, level: number, type: OscillatorType = 'sine', fall = 0) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (fall) o.frequency.exponentialRampToValueAtTime(fall, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + Math.min(0.12, len / 4)); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.05);
    o.onended = () => g.disconnect();
  }

  arrive() { [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => this.note(f, i * 0.09, 3.2, 0.16)); }
  thud() { this.note(150, 0, 0.5, 0.4, 'triangle', 38); }
  twang(p: number) { this.note(110 + p * 160, 0, 0.45, 0.28, 'triangle', 70 + p * 60); }
  tick() { this.note(880, 0, 0.16, 0.12); }
  close() { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02); setTimeout(() => void this.ctx.close(), 90); }
}
