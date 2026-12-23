/** Everything you hear is made here: noise, a few oscillators, and the arithmetic of rail joints. */
const JOINT = 25; // metres between rail joints in this made-up line
const SCALE = [146.8, 220, 246.9, 293.7, 370, 440, 493.9, 587.3]; // D major, without the fourth and seventh

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private dry!: GainNode; private echo!: GainNode;
  private wind!: GainNode; private windF!: BiquadFilterNode; private roll!: GainNode; private rainG!: GainNode; private soft!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private joint = -1; private note = 2; private drips = 0;
  on = false;

  private build() {
    const ctx = (this.ctx = new AudioContext());
    const master = (this.master = ctx.createGain()), limit = ctx.createDynamicsCompressor();
    master.gain.value = 0;
    limit.threshold.value = -10; limit.ratio.value = 16; limit.attack.value = 0.004; limit.release.value = 0.25;
    master.connect(limit).connect(ctx.destination);
    const dry = (this.dry = ctx.createGain()), delay = ctx.createDelay(0.5), fb = ctx.createGain(), echo = (this.echo = ctx.createGain()), low = ctx.createBiquadFilter();
    dry.connect(master);
    delay.delayTime.value = 0.085; fb.gain.value = 0.62; echo.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 900;
    dry.connect(delay); delay.connect(low).connect(fb).connect(delay); low.connect(echo).connect(master);
    const buf = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bed = (type: BiquadFilterType, f: number, q: number) => {
      const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buf; src.loop = true; flt.type = type; flt.frequency.value = f; flt.Q.value = q; g.gain.value = 0;
      src.connect(flt).connect(g).connect(dry); src.start(0, Math.random());
      return [g, flt] as const;
    };
    [this.wind, this.windF] = bed('bandpass', 420, 0.7);
    [this.roll] = bed('lowpass', 130, 0.6);
    [this.rainG] = bed('highpass', 2600, 0.4);
    const soft = (this.soft = ctx.createBiquadFilter()); soft.type = 'lowpass'; soft.frequency.value = 1400; soft.connect(master);
  }

  /** Only ever from a press. */
  toggle() {
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    this.on = !this.on;
    if (this.on) void ctx.resume();
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(this.on ? 0.55 : 0, ctx.currentTime, 0.2);
    this.joint = -1;
    return this.on;
  }

  private hit(t: number, f: number, q: number, level: number, len: number, type: BiquadFilterType = 'bandpass', out: AudioNode = this.dry) {
    const ctx = this.ctx!, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    src.connect(flt).connect(g).connect(out); src.start(t, Math.random(), len + 0.05);
  }

  private tone(t: number, f: number, level: number, len: number, type: OscillatorType, out: AudioNode, attack = 0.01) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
    return o;
  }

  update(speed: number, dist: number, rain: number, cloud: number, tunnel: number, night: number, dt: number) {
    const ctx = this.ctx; if (!ctx || !this.on) return;
    const t = ctx.currentTime, v = speed / 52;
    this.wind.gain.setTargetAtTime(0.015 + v * v * 0.09 + cloud * rain * 0.05, t, 0.3);
    this.windF.frequency.setTargetAtTime(260 + v * 520, t, 0.3);
    this.roll.gain.setTargetAtTime(v * (tunnel ? 0.9 : 0.5), t, 0.2);
    this.rainG.gain.setTargetAtTime(rain * 0.035 * (1 - tunnel), t, 0.2);
    this.echo.gain.setTargetAtTime(tunnel * 0.8, t, 0.08);
    // da-dum, da-dum: two axles of one bogie, then two of the next, as each joint arrives
    const j = Math.floor(dist / JOINT);
    if (j !== this.joint && speed > 1) {
      this.joint = j;
      const gap = Math.min(0.5, 2.4 / speed), bogie = Math.min(1.2, 6.5 / speed), lv = 0.1 + v * 0.22;
      for (const [at, k] of [[0, 1], [gap, 0.75], [bogie, 0.7], [bogie + gap, 0.5]]) { this.hit(t + at + 0.02, 190, 2.2, lv * k, 0.09); this.hit(t + at + 0.02, 1900, 5, lv * k * 0.18, 0.03); }
    }
    this.drips = Math.max(0, this.drips - dt);
    this.soft.frequency.setTargetAtTime(700 + (1 - night) * 2200, t, 1);
    if (Math.random() < dt * 0.55) {
      this.note = Math.min(SCALE.length - 1, Math.max(0, this.note + (Math.random() < 0.5 ? -1 : 1) * (1 + (Math.random() < 0.3 ? 1 : 0))));
      const f = SCALE[this.note] * (night > 0.6 ? 0.5 : 1);
      this.tone(t, f, 0.055, 4.5, 'triangle', this.soft, 0.02);
      if (Math.random() < 0.35) this.tone(t + 0.02, SCALE[0] * 0.5, 0.05, 7, 'sine', this.soft, 1.5);
    }
  }

  /** A drop has just landed on the glass. */
  drip(size: number) {
    if (!this.ctx || !this.on || this.drips > 0.02 || size < 0.5) return;
    this.drips = 0.045;
    this.hit(this.ctx.currentTime + Math.random() * 0.03, 1500 + (1 - size) * 5000, 9, 0.03 + (size > 0.96 ? 0.09 : 0.02), 0.035);
  }

  /** A far horn; `bend` is how far the pitch falls as it goes by. */
  horn(bend: number) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + 0.05;
    for (const f of [311, 370]) {
      const o = this.tone(t, f * (1 + bend), 0.06, 1.8, 'sawtooth', this.soft, 0.12);
      o.frequency.setValueAtTime(f * (1 + bend), t + 0.5); o.frequency.exponentialRampToValueAtTime(f * (1 - bend), t + 1.3);
    }
  }

  pass(slow: boolean) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    this.horn(0.07);
    this.hit(t + 0.02, 700, 0.5, slow ? 0.12 : 0.5, slow ? 3 : 1.1, 'lowpass');
    this.hit(t + 0.02, 70, 1, slow ? 0.2 : 0.8, 0.5, 'lowpass');
  }

  thunder(after: number) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + after;
    this.hit(t, 240, 0.6, 0.6, 1.8, 'lowpass'); this.hit(t + 0.25, 90, 0.8, 0.7, 1.9, 'lowpass');
  }

  hush(hidden: boolean) { if (this.ctx) void (hidden ? this.ctx.suspend() : this.on ? this.ctx.resume() : undefined); }

  dispose() {
    const ctx = this.ctx; if (!ctx) return;
    this.ctx = null; this.on = false;
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    setTimeout(() => void ctx.close(), 220);
  }
}
