/** Paper crackle and a soft flap, synthesised: short bursts of filtered noise. Made only after a press. */
export class Paper {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private due = 0;

  /** call from a press or key handler */
  wake() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -14; limit.ratio.value = 12; limit.attack.value = 0.002;
      this.out = ctx.createGain();
      this.out.gain.value = 0;
      this.out.connect(limit).connect(ctx.destination);
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      // noise with a few hard ticks in it, which is what makes it paper and not wind
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.004 ? 1 : 0.28);
    }
    void this.ctx.resume();
    this.out.gain.setTargetAtTime(0.5, this.ctx.currentTime, 0.05);
  }

  mute() {
    if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
  }

  private burst(at: number, freq: number, q: number, level: number, length: number) {
    const ctx = this.ctx!, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), env = ctx.createGain();
    src.buffer = this.noise;
    band.type = 'bandpass'; band.frequency.value = freq; band.Q.value = q;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.002);
    env.gain.exponentialRampToValueAtTime(0.001, at + length);
    src.connect(band).connect(env).connect(this.out);
    src.start(at, Math.random() * 0.8, length + 0.01);
  }

  /** speed is the mean angular speed of the creases, radians a second */
  rustle(speed: number, dt: number) {
    if (!this.ctx || this.ctx.state !== 'running' || speed < 0.04) return;
    this.due += Math.min(90, speed * 70) * dt;
    const loud = Math.min(1, 0.2 + speed * 0.6);
    for (let n = 0; this.due >= 1 && n < 3; n++, this.due--) {
      this.burst(this.ctx.currentTime + Math.random() * dt, 1800 + Math.random() ** 2 * 5200, 0.9, loud * (0.15 + Math.random() * 0.5), 0.008 + Math.random() * 0.022);
    }
    this.due = Math.min(this.due, 3);
  }

  /** the sheet slapping air when let go */
  flap(strength: number) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.burst(this.ctx.currentTime, 320, 0.7, 0.7 * strength, 0.16);
    this.burst(this.ctx.currentTime + 0.015, 2600, 0.6, 0.35 * strength, 0.09);
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
