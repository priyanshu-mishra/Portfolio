/**
 * Device tiers for the sim body: capacity choice, start-up calibration and the runtime governor.
 * Pure logic (no GL), so the numbers live in one place.
 *
 *   T1 162^2 = 26,244   T2 256^2 = 65,536   T3 384^2 = 147,456   T4 512^2 = 262,144 (?tier=4 only)
 */
export type Tier = 1 | 2 | 3 | 4;
export const TIER_N: Record<Tier, number> = { 1: 162 * 162, 2: 256 * 256, 3: 384 * 384, 4: 512 * 512 };
export const TIER_SIDE: Record<Tier, number> = { 1: 162, 2: 256, 3: 384, 4: 512 };

/** ?tier=1..4 forces a fixed tier (no calibration, no governor): for QA and perf runs. */
export function forcedTier(): Tier | null {
  try {
    const v = Number(new URLSearchParams(location.search).get('tier'));
    return v === 1 || v === 2 || v === 3 || v === 4 ? v : null;
  } catch { return null; }
}

/**
 * Texture side of the allocation. 384 needs MAX_TEXTURE_SIZE >= 4096, a fine pointer and at least 4 GB
 * (navigator.deviceMemory, when reported); otherwise 256. A forced tier allocates exactly that tier.
 * While the opening sequence is still to play the allocation stays at 256: building 384^2 targets costs
 * about 65 ms (about 540 ms at 6x CPU throttle) and would push the first frame of the intro back.
 */
export function chooseSide(maxTexture: number, forced: Tier | null, introPending = false): number {
  if (forced) return Math.min(TIER_SIDE[forced], maxTexture);
  if (introPending) return 256;
  let coarse = false, mem: number | undefined;
  try { coarse = matchMedia('(pointer: coarse)').matches; } catch { /* no matchMedia */ }
  try { mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory; } catch { /* unknown */ }
  return maxTexture >= 4096 && !coarse && (mem === undefined || mem >= 4) ? 384 : 256;
}

const pct = (a: number[], q: number) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

export interface Sample { real: number; gpuMs: number | null; hidden: boolean; intro: boolean }
export type Decision = { tier: Tier } | { classicNext: true } | null;

const WARMUP = 10, CAL_END = 70, WINDOW = 90;

/**
 * Calibration: start at T2, skip 10 frames of compile warm-up, time frames 11..70. Promote to T3 if the
 * allocation allows and the GPU p50 < 5 ms (timer query) or, without a timer, the rAF p90 <= 17.5 ms; demote
 * to T1 if the rAF p90 > 22 ms. Applied when the intro is not running (frozen while it runs).
 * Governor: rolling 90-frame windows (hidden frames, frames over 100 ms and the first window after resuming
 * ignored). p90 > 24 ms in two consecutive windows drops one tier, and there is never a step back up. At T1,
 * p90 > 33 ms for 3 windows sets sessionStorage['engine'] = 'classic' for the next load; engines never hot-swap.
 */
export class TierController {
  tier: Tier;
  private frames = 0; private dts: number[] = []; private gpu: number[] = [];
  private pending: Tier | null | undefined;      // undefined = calibration not decided yet
  private win: number[] = []; private slow = 0; private slow33 = 0; private skipWindow = false;
  private dropped = false; private gaveUp = false;

  constructor(start: Tier, private maxTier: Tier, private enabled: boolean) { this.tier = start; if (!enabled) this.pending = null; }

  /** The tab came back: forget the window in progress and ignore the next one. */
  resume() { this.win.length = 0; this.skipWindow = true; this.slow = 0; this.slow33 = 0; }

  frame(s: Sample): Decision {
    if (!this.enabled || this.gaveUp) return null;
    if (s.hidden || s.real * 1000 > 100) return null;
    if (this.pending === undefined) {
      this.frames++;
      if (this.frames > WARMUP && this.frames <= CAL_END) { this.dts.push(s.real * 1000); if (s.gpuMs != null) this.gpu.push(s.gpuMs); }
      if (this.frames === CAL_END) this.pending = this.decide();
    }
    if (this.pending !== undefined) {
      if (s.intro) return null;
      const next = this.pending;
      this.pending = null;
      if (next && next !== this.tier) { this.tier = next; if (next === 1) this.dropped = true; return { tier: next }; }
      return null;
    }
    return null;
  }

  private decide(): Tier | null {
    const p90 = pct(this.dts, 0.9), g = this.gpu.length ? pct(this.gpu, 0.5) : null;
    const t3 = this.maxTier >= 3;
    if (p90 > 22) return 1;
    if (t3 && ((g != null && g < 5) || (g == null && p90 <= 17.5))) return 3;
    return null;
  }

  /** Governor: call once per frame after calibration has settled (and never during the intro). */
  govern(s: Sample): Decision {
    if (!this.enabled || this.gaveUp || this.pending !== null || s.hidden || s.intro) return null;
    if (s.real * 1000 > 100) return null;
    this.win.push(s.real * 1000);
    if (this.win.length < WINDOW) return null;
    const p90 = pct(this.win, 0.9);
    this.win.length = 0;
    if (this.skipWindow) { this.skipWindow = false; return null; }
    this.slow = p90 > 24 ? this.slow + 1 : 0;
    if (this.tier === 1) {
      this.slow33 = p90 > 33 ? this.slow33 + 1 : 0;
      if (this.slow33 >= 3) {
        try { sessionStorage.setItem('engine', 'classic'); } catch { /* storage blocked */ }
        this.gaveUp = true;
        return { classicNext: true };
      }
    }
    if (this.slow >= 2 && this.tier > 1) {
      this.slow = 0; this.dropped = true;
      this.tier = (this.tier - 1) as Tier;
      return { tier: this.tier };
    }
    return null;
  }

  get canPromote() { return !this.dropped; }
}
