/** Modal synthesis: a bank of decaying sine modes in an AudioWorklet, with a rendered-buffer fallback. */
import { PARTIALS, STRINGS, type Excite } from './model';

const N = STRINGS * PARTIALS;
const WORKLET = `
const N=${N};
registerProcessor('sympathetic', class extends AudioWorkletProcessor {
  constructor(){ super();
    const f=()=>new Float32Array(N);
    this.e=f(); this.r=f(); this.de=f(); this.dr=f(); this.c=f().fill(1); this.s=f(); this.wc=f(); this.ws=f(); this.gl=f(); this.gr=f();
    this.port.onmessage=({data})=>{ for(const x of data){ const i=x.i, now=this.e[i]-this.r[i];
      if(x.add){this.e[i]+=x.a;this.r[i]+=x.a;} else {this.e[i]=x.a;this.r[i]=x.a-now;}
      this.de[i]=Math.exp(-1/(x.tau*sampleRate)); this.dr[i]=Math.exp(-1/(x.rise*sampleRate));
      const w=2*Math.PI*x.f/sampleRate; this.wc[i]=Math.cos(w); this.ws[i]=Math.sin(w);
      this.gl[i]=Math.cos((x.pan+1)*Math.PI/4); this.gr[i]=Math.sin((x.pan+1)*Math.PI/4);
    }};
  }
  process(_, outputs){
    const L=outputs[0][0], R=outputs[0][1]||L;
    for(let i=0;i<N;i++){
      let e=this.e[i], r=this.r[i]; if(e<1e-5 && Math.abs(r)<1e-5) continue;
      let c=this.c[i], s=this.s[i]; const wc=this.wc[i], ws=this.ws[i], de=this.de[i], dr=this.dr[i], gl=this.gl[i], gr=this.gr[i];
      for(let k=0;k<L.length;k++){ const t=c*wc-s*ws; s=c*ws+s*wc; c=t; const v=(e-r)*s; L[k]+=v*gl; R[k]+=v*gr; e*=de; r*=dr; }
      const m=1.5-0.5*(c*c+s*s); this.c[i]=c*m; this.s[i]=s*m; this.e[i]=e; this.r[i]=r;
    }
    return true;
  }
});`;

export class Sound {
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private bus: GainNode | null = null;
  private master: GainNode | null = null;
  private starting: Promise<void> | null = null;

  /** Call from a press. Builds the graph the first time, resumes it after. */
  private start(): Promise<void> {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    return (this.starting ??= (async () => {
      const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
      void ctx.resume();
      const bus = (this.bus = ctx.createGain()), master = (this.master = ctx.createGain()), limit = ctx.createDynamicsCompressor();
      master.gain.setValueAtTime(0, ctx.currentTime); master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.05);
      limit.threshold.value = -10; limit.knee.value = 4; limit.ratio.value = 16; limit.attack.value = 0.003; limit.release.value = 0.2;
      // Body: a few broad wooden resonances.
      let tail: AudioNode = bus;
      for (const [f, q, db] of [[190, 3, 5], [420, 2.5, 3.5], [1150, 1.4, 2], [3200, 0.8, -3]]) {
        const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = db; tail.connect(b); tail = b;
      }
      tail.connect(master).connect(limit).connect(ctx.destination);
      try {
        const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
        try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
        this.node = new AudioWorkletNode(ctx, 'sympathetic', { numberOfInputs: 0, outputChannelCount: [2] });
        this.node.connect(bus);
      } catch { this.node = null; }
    })());
  }

  async play(list: Excite[]) {
    await this.start();
    if (this.node) this.node.port.postMessage(list);
    else this.render(list);
  }

  /** shortcut: without a worklet each pluck is its own buffer, so re-plucks overlap instead of replacing. */
  private render(list: Excite[]) {
    const ctx = this.ctx; if (!ctx || !this.bus) return;
    const sr = ctx.sampleRate, buf = ctx.createBuffer(2, sr * 4, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
    for (const x of list) {
      const w = (2 * Math.PI * x.f) / sr, de = Math.exp(-1 / (x.tau * sr)), dr = Math.exp(-1 / (x.rise * sr));
      const gl = Math.cos(((x.pan + 1) * Math.PI) / 4), gr = Math.sin(((x.pan + 1) * Math.PI) / 4);
      let e = x.a, r = x.a;
      for (let k = 0; k < L.length; k++) { const v = (e - r) * Math.sin(w * k) * Math.min(1, (L.length - k) / 2000); L[k] += v * gl; R[k] += v * gr; e *= de; r *= dr; }
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(this.bus); src.start();
  }

  hush(hidden: boolean) { if (this.ctx) void (hidden ? this.ctx.suspend() : this.ctx.resume()); }

  dispose() {
    const ctx = this.ctx; if (!ctx) return;
    this.ctx = null;
    this.master?.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    setTimeout(() => void ctx.close(), 180);
  }
}
