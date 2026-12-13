/**
 * Side quests sound. An AnalyserNode splits the signal into bass, mids and highs for the rings.
 * Plays a file from /public/audio when one was present at build time, otherwise a generated placeholder.
 */
import { gsap } from 'gsap';
import { live } from './bridge';

const NOTES = [220, 261.6, 329.6, 392, 440, 523.3];

export function createAudio(src: string) {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ac = new Ctx();
  const analyser = ac.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.78;
  analyser.connect(ac.destination);
  const bins = new Uint8Array(analyser.frequencyBinCount);
  const hz = ac.sampleRate / analyser.fftSize;
  const band = (lo: number, hi: number) => {
    const a = Math.max(1, Math.floor(lo / hz)), b = Math.min(bins.length - 1, Math.ceil(hi / hz));
    let s = 0; for (let i = a; i <= b; i++) s += bins[i];
    return s / ((b - a + 1) * 255);
  };

  let el: HTMLAudioElement | null = null;
  let timer: number | null = null;
  let playing = false;

  function read() {
    analyser.getByteFrequencyData(bins);
    live.bass = Math.min(1, band(20, 250) * 1.6);
    live.mid = Math.min(1, band(250, 2000) * 1.8);
    live.high = Math.min(1, band(2000, 8000) * 2.4);
  }

  function hit(n: number) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = 'sine';
    o.frequency.value = NOTES[(n * 2 + (n % 3)) % NOTES.length] * (n % 8 === 7 ? 0.5 : 1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.9);
    o.connect(g).connect(analyser);
    o.start(t); o.stop(t + 1);
    live.beat = 1;
    window.setTimeout(() => { live.beat = 0; }, 140);
  }

  async function start() {
    await ac.resume();
    if (src) {
      el ??= Object.assign(new Audio(src), { loop: true, crossOrigin: 'anonymous' });
      if (!el.dataset.wired) { ac.createMediaElementSource(el).connect(analyser); el.dataset.wired = '1'; }
      await el.play();
    } else {
      let n = 0;
      hit(n++);
      timer = window.setInterval(() => hit(n++), 380);
    }
    playing = true;
    gsap.ticker.add(read);
  }

  function stop() {
    if (timer !== null) { window.clearInterval(timer); timer = null; }
    el?.pause();
    gsap.ticker.remove(read);
    playing = false;
    live.beat = 0; live.bass = 0; live.mid = 0; live.high = 0;
  }

  return { start, stop, get playing() { return playing; }, close: () => { stop(); void ac.close(); } };
}
