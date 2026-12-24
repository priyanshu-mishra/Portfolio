/**
 * Phase 5 P0: Sound as physics & Android haptics (Vibration API; iOS Safari has none).
 * Off by default; allocates AudioContext lazily only after explicit user opt-in.
 */
import { live, on } from './bridge';
import { SOUND_CHANGE, soundEnabled } from '@/lib/prefs';

const SCALE = [220, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33];

export function vibrateTap(ms = 12) {
  if (live.reduced) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch { /* unsupported */ }
}

export function mountSoundscape() {
  let ctx: AudioContext | null = null;
  let lastMeltAt = -9999;
  let lastScanAt = -9999;
  let lastCityAt = -9999;

  function ensureCtx(): AudioContext | null {
    if (!soundEnabled() || live.reduced) return null;
    if (!ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq: number, dur: number, vol = 0.045, type: OscillatorType = 'sine', sweepTo?: number) {
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (sweepTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  const offVerb = on('verb', (ev) => {
    if (!soundEnabled() || live.reduced) return;
    const now = performance.now();
    if (ev.verb === 'gather') {
      tone(220, 0.42, 0.035, 'sine', 329.63);
      tone(329.63, 0.45, 0.028, 'sine', 440);
    } else if (ev.verb === 'splash') {
      const f = 260 + (ev.x01 ?? 0.5) * 300;
      tone(f, 0.28, 0.04, 'triangle', f * 0.92);
      vibrateTap(10);
    } else if (ev.verb === 'scan' && now - lastScanAt > 90) {
      lastScanAt = now;
      const f = 520 + (ev.x01 ?? 0.5) * 360;
      tone(f, 0.12, 0.025, 'sine');
    }
  });

  const offMelt = on('melt', (val) => {
    if (!soundEnabled() || live.reduced || val < 0.35) return;
    const now = performance.now();
    if (now - lastMeltAt < 500) return;
    lastMeltAt = now;
    tone(240, 0.55, 0.04, 'triangle', 75);
    vibrateTap(18);
  });

  const offCity = on('city', (idx) => {
    if (!soundEnabled() || live.reduced) return;
    const now = performance.now();
    if (now - lastCityAt < 250) return;
    lastCityAt = now;
    const base = SCALE[idx % SCALE.length];
    tone(base, 0.38, 0.03, 'sine');
  });

  // a tube rings at its own note and at the uneven overtones a struck bar has
  const offChime = on('chime', ({ hz, force }) => {
    if (!soundEnabled() || live.reduced) return;
    const long = 2.6 * Math.sqrt(293.66 / hz);
    tone(hz, long, 0.05 * force); tone(hz * 2.756, long * 0.45, 0.022 * force); tone(hz * 5.404, long * 0.18, 0.012 * force);
  });

  const onSoundChange = () => {
    if (soundEnabled()) ensureCtx();
  };
  window.addEventListener(SOUND_CHANGE, onSoundChange);

  return () => {
    offVerb();
    offMelt();
    offCity();
    offChime();
    window.removeEventListener(SOUND_CHANGE, onSoundChange);
    void ctx?.close();
    ctx = null;
  };
}
