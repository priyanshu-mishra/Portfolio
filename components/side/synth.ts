/**
 * A small drum machine, all of it synthesised. A timer looks ahead and books notes on the audio clock, so the
 * timing is exact however busy the page is. It writes the levels the rings listen to into live.bass, mid and high.
 */
import { gsap } from 'gsap';
import { live } from '@/components/stage/bridge';

export const TRACKS = ['Kick', 'Snare', 'Hat', 'Bass'] as const;
export const STEPS = 8;
const BASS = [55, 55, 65.4, 55, 73.4, 65.4, 49, 55];

export function createSynth() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ac = new Ctx(), out = ac.createDynamicsCompressor(), an = ac.createAnalyser(), vol = ac.createGain();
  vol.gain.value = 0.7; an.fftSize = 512; an.smoothingTimeConstant = 0.72; out.connect(vol).connect(an).connect(ac.destination);
  const noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const bins = new Uint8Array(an.frequencyBinCount), hz = ac.sampleRate / an.fftSize;
  const band = (lo: number, hi: number) => { const a = Math.max(1, Math.floor(lo / hz)), b = Math.min(bins.length - 1, Math.ceil(hi / hz)); let s = 0; for (let i = a; i <= b; i++) s += bins[i]; return s / ((b - a + 1) * 255); };
  const env = (t: number, peak: number, len: number) => { const g = ac.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); g.connect(out); return g; };
  const hiss = (t: number, hzLow: number, peak: number, len: number) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = hzLow; s.connect(f).connect(env(t, peak, len)); s.start(t); s.stop(t + len); };
  const osc = (t: number, type: OscillatorType, from: number, to: number, peak: number, len: number) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * 0.6); o.connect(env(t, peak, len)); o.start(t); o.stop(t + len); };
  function hit(track: number, step: number, at = 0) {
    void ac.resume(); const t = Math.max(ac.currentTime, at);
    if (track === 0) osc(t, 'sine', 150, 42, 0.95, 0.32); else if (track === 1) { hiss(t, 1400, 0.42, 0.17); osc(t, 'triangle', 220, 150, 0.3, 0.11); } else if (track === 2) hiss(t, 7500, 0.22, 0.06); else osc(t, 'sawtooth', BASS[step] * 1.01, BASS[step], 0.2, 0.26);
  }
  let timer = 0, next = 0, step = 0; const later = new Set<number>();
  const read = () => { an.getByteFrequencyData(bins); live.bass = Math.min(1, band(20, 250) * 1.5); live.mid = Math.min(1, band(250, 2000) * 1.8); live.high = Math.min(1, band(2000, 9000) * 2.6); live.beat *= 0.9; };
  const look = () => {
    while (next < ac.currentTime + 0.12) {
      const { seq, bpm, swing } = live.toy, len = 30 / bpm, s = step, at = next + (s % 2 ? len * swing : 0);
      for (let k = 0; k < TRACKS.length; k++) if (seq[k * STEPS + s]) hit(k, s, at);
      const id = window.setTimeout(() => { later.delete(id); live.toy.step = s; if (seq[s]) live.beat = 1; }, Math.max(0, (at - ac.currentTime) * 1000)); later.add(id);
      next += len; step = (step + 1) % STEPS;
    }
  };
  const stop = () => { window.clearInterval(timer); timer = 0; later.forEach((id) => window.clearTimeout(id)); later.clear(); gsap.ticker.remove(read); live.toy.step = -1; live.beat = live.bass = live.mid = live.high = 0; };
  return {
    hit, stop,
    async start() { await ac.resume(); if (timer) return; step = 0; next = ac.currentTime + 0.06; timer = window.setInterval(look, 30); gsap.ticker.add(read); },
    close() { stop(); void ac.close(); },
  };
}
