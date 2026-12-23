/** A lab timer's tick and water in a tray. Nothing exists until it is switched on. */
export class LabSound {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private water: GainNode | null = null;

  set(on: boolean) {
    if (on && !this.ac) this.build();
    if (!this.ac || !this.master) return;
    if (on) void this.ac.resume();
    this.master.gain.setTargetAtTime(on ? 0.22 : 0, this.ac.currentTime, 0.08);
  }

  private build() {
    const ac = (this.ac = new AudioContext()), lim = ac.createDynamicsCompressor();
    lim.threshold.value = -12; lim.ratio.value = 20; lim.attack.value = 0.003; lim.connect(ac.destination);
    this.master = ac.createGain(); this.master.gain.value = 0; this.master.connect(lim);
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, last = 0; i < d.length; i++) { last = last * 0.93 + (Math.random() * 2 - 1) * 0.07; d[i] = last * 3; }
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter();
    src.buffer = buf; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 0.7;
    this.water = ac.createGain(); this.water.gain.value = 0;
    src.connect(bp).connect(this.water).connect(this.master); src.start();
  }

  slosh(level: number) { if (this.ac) this.water?.gain.setTargetAtTime(Math.min(1, level) * 0.6, this.ac.currentTime, 0.15); }

  tick(strong = false) {
    const ac = this.ac; if (!ac || !this.master) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.frequency.value = strong ? 1250 : 880; g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(strong ? 0.5 : 0.22, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.09);
  }

  dispose() { void this.ac?.close(); this.ac = null; this.master = null; this.water = null; }
}
