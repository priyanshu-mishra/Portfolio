/** Small synthesised sounds: a press tick, a thread snapping, a coin. Built on the first press that asks. */
export class Press {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  on = false;

  toggle(): boolean {
    this.on = !this.on;
    if (this.on && !this.ctx) {
      const ctx = (this.ctx = new AudioContext()), out = (this.out = ctx.createGain()), limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -12; limit.ratio.value = 16; limit.attack.value = 0.003;
      out.gain.value = 0;
      out.connect(limit).connect(ctx.destination);
      const n = (this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)).getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    }
    if (this.ctx && this.out) {
      void this.ctx.resume();
      this.out.gain.setTargetAtTime(this.on ? 0.35 : 0, this.ctx.currentTime, 0.05);
    }
    if (this.on) this.coin();
    return this.on;
  }

  private hiss(freq: number, q: number, dur: number, level: number, to = freq, delay = 0) {
    if (!this.on || !this.ctx || !this.out) return;
    const t = this.ctx.currentTime + delay, src = this.ctx.createBufferSource(), band = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    band.type = 'bandpass'; band.Q.value = q;
    band.frequency.setValueAtTime(freq, t); band.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(band).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  private tone(freq: number, dur: number, level: number, delay = 0) {
    if (!this.on || !this.ctx || !this.out) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  tick() { this.hiss(1900, 6, 0.05, 0.5); this.hiss(300, 3, 0.09, 0.4, 200, 0.02); }
  coin() { this.tone(2093, 0.5, 0.18); this.tone(3137, 0.35, 0.1, 0.01); }
  snap() { this.hiss(4200, 1.5, 0.16, 0.9, 500); this.tone(130, 0.3, 0.3); }
  /** The unravelling: thread after thread giving way. */
  unravel() { for (let i = 0; i < 14; i++) this.hiss(3200 - i * 170, 9, 0.09, 0.35, 1400 - i * 60, i * 0.085); this.tone(98, 1.2, 0.2); }

  dispose() { this.on = false; void this.ctx?.close(); this.ctx = null; }
}
