/** Drums, wood and air, all synthesised. Built on the first press; silent until asked. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private next = 0;
  private beat = 0;

  on() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -12; limit.ratio.value = 14; limit.attack.value = 0.003;
      this.master = c.createGain(); this.master.gain.value = 0;
      this.master.connect(limit).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
    this.master.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.05);
  }
  off() { if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04); }
  close() { void this.ctx?.close(); this.ctx = null; }

  private env(at: number, peak: number, decay: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.004); g.gain.exponentialRampToValueAtTime(0.001, at + decay);
    g.connect(this.master);
    return g;
  }
  private drum(at: number, from: number, to: number, peak: number, decay: number) {
    const o = this.ctx!.createOscillator();
    o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + decay * 0.6);
    o.connect(this.env(at, peak, decay)); o.start(at); o.stop(at + decay + 0.02);
  }
  private hiss(at: number, type: BiquadFilterType, from: number, to: number, peak: number, decay: number, q = 1) {
    const s = this.ctx!.createBufferSource(), f = this.ctx!.createBiquadFilter();
    s.buffer = this.noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + decay);
    s.connect(f).connect(this.env(at, peak, decay)); s.start(at, Math.random() * 0.5); s.stop(at + decay + 0.02);
  }

  play(kind: 'whoosh' | 'hit' | 'block' | 'parry' | 'break' | 'slam' | 'land' | 'ko' | 'bell', power = 0.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (kind === 'whoosh') this.hiss(t, 'bandpass', 500, 1900 - power * 900, 0.13 + power * 0.1, 0.13 + power * 0.1, 2.2);
    else if (kind === 'hit') { this.drum(t, 190 - power * 60, 48, 0.55 + power * 0.4, 0.16 + power * 0.2); this.hiss(t, 'lowpass', 3200, 500, 0.3 + power * 0.3, 0.07 + power * 0.08); }
    else if (kind === 'block') { this.drum(t, 620, 380, 0.3, 0.07); this.hiss(t, 'bandpass', 1400, 900, 0.22, 0.05, 6); }
    else if (kind === 'parry') { this.drum(t, 1250, 1180, 0.28, 0.45); this.drum(t, 1890, 1800, 0.14, 0.35); this.hiss(t, 'highpass', 5000, 3000, 0.2, 0.06); }
    else if (kind === 'break') { this.drum(t, 130, 34, 0.9, 0.5); this.hiss(t, 'lowpass', 6000, 200, 0.5, 0.3); }
    else if (kind === 'slam') { this.drum(t, 110, 32, 0.9, 0.4); this.hiss(t, 'lowpass', 900, 90, 0.5, 0.3); }
    else if (kind === 'land') this.hiss(t, 'lowpass', 600, 120, 0.22 * power, 0.16);
    else if (kind === 'ko') { this.drum(t, 95, 26, 1, 1.4); this.hiss(t, 'lowpass', 1500, 60, 0.45, 1.1); }
    else { this.drum(t, 294, 290, 0.3, 1.1); this.drum(t, 441, 436, 0.18, 0.9); }
  }

  /** Call every frame while fighting. tension is 0 (both fresh) to 1 (someone nearly out). */
  bed(tension: number) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.12) {
      const s = this.beat % 16, t = this.next;
      if (s === 0 || s === 10 || (tension > 0.45 && s === 7)) this.drum(t, 92, 44, 0.32 + tension * 0.2, 0.3);
      if (s === 4 || s === 12 || (tension > 0.7 && s === 14)) this.drum(t, 190, 120, 0.12 + tension * 0.1, 0.14);
      if (s % 2 === 0 && tension > 0.2) this.hiss(t, 'highpass', 7000, 6000, 0.03 + tension * 0.05 * (s % 4 ? 1 : 0.5), 0.04);
      if (tension > 0.75 && s % 2) this.hiss(t, 'bandpass', 2400, 2000, 0.05, 0.03, 8);
      this.beat++; this.next += 0.15 - tension * 0.035;
    }
  }
}
