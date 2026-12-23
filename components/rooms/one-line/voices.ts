/**
 * Every sound in the room, computed one note at a time: plucked strings as a loop of delay and loss
 * (Karplus and Strong), bowed ones as the sawtooth a bow really makes, sent through a wooden body, piano and
 * drums as sums of decaying modes, keys as frequency modulation. No recordings.
 */
export const SR = 44100;
const { sin, cos, tan, exp, min, max, floor, round, abs, tanh, PI } = Math;
export interface Sound { ch: Float32Array[] }
type Eq = readonly (readonly [f: number, q: number, db: number])[];

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const dice = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }; };

/** Biquad, in place. */
function bq(x: Float32Array, kind: 'lp' | 'hp' | 'bp' | 'pk', f: number, q: number, db = 0) {
  const w = (2 * PI * min(f, SR * 0.45)) / SR, c = cos(w), al = sin(w) / (2 * q), A = 10 ** (db / 40);
  let b0, b1, b2, a0 = 1 + al, a2 = 1 - al; const a1 = -2 * c;
  if (kind === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (kind === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; } else if (kind === 'bp') { b0 = al; b1 = 0; b2 = -al; } else { b0 = 1 + al * A; b1 = a1; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
const body = (x: Float32Array, eq: Eq) => { for (const [f, q, db] of eq) bq(x, 'pk', f, q, db); return x; };
const buf = (secs: number) => new Float32Array(round(secs * SR));
const tail = (x: Float32Array, secs = 0.03) => { const n = round(secs * SR); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };
/** Same loudness for every note of every instrument, so the mixer's numbers mean something. */
function level(ch: Float32Array[], target: number, win = 0.08) {
  const n = round(win * SR); let best = 0;
  for (let i = 0; i < ch[0].length; i += n) { let s = 0; for (const c of ch) for (let k = i; k < min(i + n, c.length); k++) s += c[k] * c[k]; best = max(best, s / n / ch.length); }
  const g = target / max(1e-6, best ** 0.5); for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g;
  return { ch };
}
const peak = (x: Float32Array, to = 0.9): Sound => { let p = 1e-6; for (const v of x) p = max(p, abs(v)); for (let i = 0; i < x.length; i++) x[i] *= to / p; return { ch: [tail(x, 0.01)] }; };
const blep = (t: number, d: number) => { if (t < d) { t /= d; return t + t - t * t - 1; } if (t > 1 - d) { t = (t - 1) / d; return t * t + t + t + 1; } return 0; };

interface Bow { secs: number; attack: number; vib: number; rate: number; hush: number; players: number; air: number; lp: number; hp: number; eq: Eq; short?: number; bite?: number }
function bowed(m: number, soft: number, o: Bow, seed: number): Sound {
  const chs = o.players > 1 ? 2 : 1, out = Array.from({ length: chs }, () => buf(o.secs)), rnd = dice(seed), n = out[0].length, f0 = hz(m);
  for (let p = 0; p < o.players; p++) {
    let ph = (rnd() + 1) / 2, drift = 0, amp = 0; const cents = o.players > 1 ? rnd() * 9 : 0, vp = rnd() * PI, rate = o.rate * (1 + rnd() * 0.06), late = o.players > 1 ? (rnd() + 1) * 0.014 : 0, pan = o.players > 1 ? (p / (o.players - 1)) * 1.3 - 0.65 : 0, gl = cos(((pan + 1) * PI) / 4), gr = sin(((pan + 1) * PI) / 4);
    let wob = 0, hiss = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR - late; if (t < 0) continue;
      if (i % 64 === 0) { drift += rnd() * 0.5 - drift * 0.004; wob += (rnd() - wob) * 0.02; }
      const vg = min(1, max(0, (t - 0.16) / 0.4)), v = sin(2 * PI * rate * t + vp) * vg;
      const f = f0 * (1 + (cents + drift * 0.35 + v * o.vib - 14 * exp(-t / 0.018) * (o.bite ?? 1)) * 0.0005778), d = f / SR;
      ph += d; if (ph >= 1) ph -= 1;
      const target = o.short ? exp(-max(0, t - 0.02) / o.short) : 1 + wob * 0.12; amp += (target - amp) * (1 - exp(-1 / (o.attack * (soft ? 1.5 : 1) * SR)));
      const saw = 2 * ph - 1 - blep(ph, d); hiss += (rnd() - hiss) * 0.5;
      const s = (saw + hiss * o.air * (0.5 + 0.5 * ph) * (1 + 2.5 * exp(-t / 0.05))) * amp * (1 + v * 0.05);
      if (chs === 1) out[0][i] += s; else { out[0][i] += s * gl; out[1][i] += s * gr; }
    }
  }
  for (const c of out) { bq(c, 'hp', o.hp, 0.7); body(c, o.eq); bq(c, 'lp', soft ? o.lp * 0.6 : o.lp, 0.6); bq(c, 'lp', o.hush, 0.6); tail(c, 0.06); }
  return level(out, 0.16);
}
const VIOLIN: Eq = [[285, 5, 4], [470, 4, 5], [700, 3, -3], [1250, 2, -2], [2600, 1.4, 4]], CELLO: Eq = [[110, 3, 3], [220, 3, 3], [400, 3, -2], [650, 2.5, 2], [1500, 1.5, -2], [2300, 1.6, 3]], VIOLA: Eq = [[230, 4, 4], [370, 4, 3], [600, 3, 2], [1100, 2, -3], [2000, 1.6, 2.5]];

interface Pluck { secs: number; t60: number; dull: number; pick: number; soft: number; eq?: Eq; lp?: number; drive?: number; vib?: number; buzz?: number; thump?: number; noise?: number }
function plucked(m: number, quiet: number, o: Pluck, seed: number): Sound {
  const x = buf(o.secs), rnd = dice(seed), f = hz(m), D = SR / f - o.dull, L = Math.ceil(D) + 8, line = new Float32Array(L), n = x.length;
  // The pluck: noise, softened by the finger, with a notch where the string was touched.
  const ex = new Float32Array(Math.ceil(D)); let lp = 0; const a = min(1, o.soft * (quiet ? 0.6 : 1) * (0.6 + f / 900));
  for (let k = 0; k < 2; k++) for (let i = 0; i < ex.length; i++) { lp += ((k ? ex[i] : rnd() * 0.45 + (i < ex.length * o.pick ? 1 : -o.pick / (1 - o.pick))) - lp) * a; ex[i] = lp; }
  let mean = 0; for (const v of ex) mean += v / ex.length; for (let i = 0; i < ex.length; i++) ex[i] -= mean;
  const t60 = o.t60 * (1.25 - 0.5 * min(1, max(0, (m - 40) / 50))), rho = 10 ** (-3 / (f * t60)); let w = 0, last = 0, env = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; let d = D; if (o.vib) d *= 1 - o.vib * 0.0005778 * sin(2 * PI * 5.1 * t) * min(1, max(0, (t - 0.2) / 0.5));
    // A curved bridge shortens the string as it swings, which keeps feeding the high partials.
    if (o.buzz) { env += (abs(last) - env) * 0.02; d -= o.buzz * max(0, last) * min(1, t * 6); }
    let r = w - d; while (r < 0) r += L; const i0 = floor(r), fr = r - i0, p0 = line[(i0 - 1 + L) % L], p1 = line[i0], p2 = line[(i0 + 1) % L], p3 = line[(i0 + 2) % L];
    const y = i < ex.length ? 0 : p1 + 0.5 * fr * (p2 - p0 + fr * (2 * p0 - 5 * p1 + 4 * p2 - p3 + fr * (3 * (p1 - p2) + p3 - p0)));
    const s = (i < ex.length ? ex[i] : 0) + rho * ((1 - o.dull) * y + o.dull * last); last = y; line[w] = s; w = (w + 1) % L; x[i] = s;
  }
  if (o.thump) for (let i = 0; i < SR * 0.12; i++) x[i] += o.thump * sin(2 * PI * 92 * (i / SR)) * exp(-i / SR / 0.025) + o.thump * 0.5 * rnd() * exp(-i / SR / 0.004);
  bq(x, 'hp', max(30, f * 0.6), 0.7); if (o.eq) body(x, o.eq);
  if (o.drive) { level([x], 0.3); for (let i = 0; i < n; i++) x[i] = tanh(x[i] * o.drive) / o.drive; }
  if (o.lp) bq(x, 'lp', quiet ? o.lp * 0.7 : o.lp, 0.7);
  return level([tail(x, 0.2)], 0.16);
}

/** Decaying modes: [ratio, level, seconds to fade]. */
function modes(secs: number, f: number, list: readonly (readonly [number, number, number])[], bend = 0, fast = 0.03) {
  const x = buf(secs);
  for (const [r, a, tau] of list) { if (f * r > SR * 0.42) continue; let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += (2 * PI * f * r * (1 + bend * exp(-t / fast))) / SR; x[i] += a * sin(ph) * exp(-t / tau) * min(1, t * 900); } }
  return x;
}
function piano(m: number, soft: number, seed: number): Sound {
  const f = hz(m), secs = min(5, max(1.8, 6.4 - (m - 36) * 0.075)), L = buf(secs), R = buf(secs), rnd = dice(seed), B = 0.00032 * 2 ** ((m - 60) / 9), hard = soft ? 0.62 : 0.8, base = min(5.5, 5.2 * 2 ** (-(m - 48) / 17));
  for (let k = 1; k <= 26; k++) {
    const fk = f * k * (1 + B * k * k) ** 0.5; if (fk > 11000) break;
    const a = (abs(sin((k * PI) / 7.8)) * 0.9 + 0.1) * hard ** (k - 1) * exp(-fk / (soft ? 4200 : 7500)) / k ** 0.35, slow = base / (1 + 0.16 * k + fk / 4200), quick = slow * 0.28;
    for (const side of [0, 1]) {
      const w = (2 * PI * fk * (1 + (side ? 0.00034 : -0.00034) * (1 + 0.4 * rnd()))) / SR, out = side ? R : L, other = side ? L : R; let c = cos(rnd() * 0.8), s = sin(rnd() * 0.8), e1 = 0.72 * a, e2 = 0.28 * a; const cw = cos(w), sw = sin(w), d1 = exp(-1 / (quick * SR)), d2 = exp(-1 / (slow * SR));
      for (let i = 0; i < out.length; i++) { const t = c * cw - s * sw; s = c * sw + s * cw; c = t; const v = s * (e1 + e2); e1 *= d1; e2 *= d2; out[i] += v; other[i] += v * 0.55; }
    }
  }
  let lp = 0; for (let i = 0; i < SR * 0.09; i++) { lp += (rnd() - lp) * 0.12; const v = lp * (soft ? 0.5 : 0.9) * exp(-i / SR / 0.014); L[i] += v; R[i] += v; }
  for (const c of [L, R]) { for (let i = 0; i < 90; i++) c[i] *= i / 90; tail(c, 0.25); }
  return level([L, R], 0.16);
}
function blown(m: number, soft: number, o: { secs: number; h: readonly number[]; attack: number; air: number; vib: number; rate: number; trem: number; open: number }, seed: number): Sound {
  const x = buf(o.secs), air = buf(o.secs), rnd = dice(seed), f = hz(m), H = o.h.filter((_, i) => f * (i + 1) < 14000); let ph = rnd(), drift = 0, amp = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; if (i % 64 === 0) drift += rnd() * 0.4 - drift * 0.005;
    const v = sin(2 * PI * o.rate * t + 1) * min(1, max(0, (t - 0.25) / 0.5)); amp += (1 - amp) * (1 - exp(-1 / (o.attack * (soft ? 1.4 : 1) * SR)));
    ph += (f * (1 + (v * o.vib + drift * 0.3 - 22 * exp(-t / 0.025)) * 0.0005778)) / SR; const w = 2 * PI * ph; let s = 0;
    // Louder means brighter: the upper partials arrive later and leave sooner.
    for (let k = 0; k < H.length; k++) s += H[k] * amp ** (k * o.open) * (soft ? 0.82 ** k : 1) * sin(w * (k + 1));
    x[i] = s * amp * (1 + v * o.trem); air[i] = rnd() * (amp + 1.6 * exp(-t / 0.03) * min(1, t * 200)) * (1 + v * o.trem);
  }
  bq(air, 'bp', min(6000, f * 2), 1.1); bq(air, 'hp', 300, 0.7); for (let i = 0; i < x.length; i++) x[i] += air[i] * o.air;
  return level([tail(x, 0.08)], 0.16);
}
function horns(m: number, soft: number, players: number, dark: number, seed: number): Sound {
  const L = buf(4.6), R = buf(4.6), rnd = dice(seed), f0 = hz(m);
  for (let p = 0; p < players; p++) {
    let ph = rnd() + 1, a1 = 0, y1 = 0, y2 = 0, drift = 0; const late = (rnd() + 1) * 0.012, cents = rnd() * 7, pan = players > 1 ? p / (players - 1) - 0.5 : 0, gl = cos(((pan + 1) * PI) / 4), gr = sin(((pan + 1) * PI) / 4), top = soft ? 3.2 : 6.5;
    for (let i = 0; i < L.length; i++) {
      const t = i / SR - late; if (t < 0) continue; if (i % 64 === 0) drift += rnd() * 0.5 - drift * 0.005;
      a1 += (1 - 0.14 * min(1, t * 2) - a1) * (1 - exp(-1 / ((soft ? 0.075 : 0.045) * SR)));
      const d = (f0 * (1 + (cents + drift * 0.35 - 45 * exp(-t / 0.035) + 5 * sin(2 * PI * 5 * t) * min(1, max(0, t - 0.5))) * 0.0005778)) / SR; ph += d; if (ph >= 1) ph -= floor(ph);
      const saw = 2 * ph - 1 - blep(ph, d), k = 1 - exp((-2 * PI * min(9000, f0 * dark * (0.9 + top * a1 * a1))) / SR); y1 += (saw - y1) * k; y2 += (y1 - y2) * k; const v = y2 * a1; L[i] += v * gl; R[i] += v * gr;
    }
  }
  for (const c of [L, R]) { body(c, [[480, 1.4, 4], [1300, 1.6, 2]]); bq(c, 'hp', f0 * 0.7, 0.7); tail(c, 0.1); }
  return level([L, R], 0.16);
}
/** Oscillators into a resonant filter with its own envelope. */
function analog(m: number, soft: number, o: { secs: number; saws: readonly number[]; sub: number; base: number; sweep: number; fall: number; q: number; attack: number; hold: number; vib: number; stereo?: boolean; square?: number }, seed: number): Sound {
  const chs = o.stereo ? [buf(o.secs), buf(o.secs)] : [buf(o.secs)], rnd = dice(seed), f0 = hz(m);
  chs.forEach((x, c) => {
    const ph = o.saws.map(() => (rnd() + 1) / 2); let sp = 0, l1 = 0, b1 = 0, l2 = 0, b2 = 0, amp = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / SR, v = sin(2 * PI * 5.3 * t) * min(1, max(0, (t - 0.35) / 0.5)) * o.vib; let s = 0;
      for (let k = 0; k < ph.length; k++) { const d = (f0 * 2 ** ((o.saws[k] * (c ? -1 : 1) + v) / 1200)) / SR; ph[k] += d; if (ph[k] >= 1) ph[k] -= 1; let w = 2 * ph[k] - 1 - blep(ph[k], d); if (o.square && k) { const q2 = (ph[k] + 0.5) % 1; w -= 2 * q2 - 1 - blep(q2, d); } s += w / ph.length; }
      const cut = min(12000, o.base * (0.7 + f0 / 500) + o.sweep * (soft ? 0.45 : 1) * exp(-t / o.fall)), g = tan((PI * cut) / SR), k = 1 / o.q, a1 = 1 / (1 + g * (g + k));
      let v3 = s - l1, v1 = a1 * b1 + g * a1 * v3, v2 = l1 + g * v1; b1 = 2 * v1 - b1; l1 = 2 * v2 - l1; v3 = v2 - l2; const g2 = a1; v1 = g2 * b2 + g * g2 * v3; v2 = l2 + g * v1; b2 = 2 * v1 - b2; l2 = 2 * v2 - l2;
      sp += f0 / SR; amp += ((t < 0.01 ? 1 : exp(-t / o.hold)) - amp) * (1 - exp(-1 / (o.attack * SR)));
      x[i] = (tanh(v2 * 1.4) + o.sub * sin(2 * PI * sp)) * amp;
    }
    tail(x, 0.08);
  });
  return level(chs, 0.16);
}
function keys(m: number, soft: number): Sound {
  const f = hz(m), secs = 3.6, L = buf(secs), R = buf(secs), tau = 2.3 * 2 ** (-(m - 60) / 22), tine = min(14, 7500 / f), I = (soft ? 0.7 : 1.35) * 2 ** (-(m - 60) / 40);
  for (let i = 0; i < L.length; i++) {
    const t = i / SR, w = 2 * PI * f * t, bell = sin(w * tine) * exp(-t / 0.05) * (soft ? 0.05 : 0.11), y = (sin(w + (I * exp(-t / 0.55) + 0.16) * sin(w)) + 0.18 * sin(2 * w + 0.4 * sin(w)) * exp(-t / 0.9) + bell) * exp(-t / tau) * min(1, t * 400), pan = 0.16 * sin(2 * PI * 4.4 * t);
    L[i] = y * (1 + pan); R[i] = y * (1 - pan);
  }
  tail(L, 0.2); tail(R, 0.2); return level([L, R], 0.16);
}
function noise(secs: number, seed: number, env: (t: number) => number) { const x = buf(secs), r = dice(seed); for (let i = 0; i < x.length; i++) x[i] = r() * env(i / SR); return x; }
const mix = (a: Float32Array, b: Float32Array, g = 1) => { const [x, y] = a.length >= b.length ? [a, b] : [b, a], gx = x === a ? 1 : g, gy = x === a ? g : 1; for (let i = 0; i < x.length; i++) x[i] = x[i] * gx + (i < y.length ? y[i] * gy : 0); return x; };
const strike = (t: number, a: number, d: number) => min(1, t / a) * exp(-t / d);
function metal(secs: number, f: number, seed: number, env: (t: number) => number) {
  const x = buf(secs), ph = [0.1, 0.4, 0.7, 0.2, 0.9, 0.5], R = [2, 3.01, 4.16, 5.43, 6.79, 8.21]; for (let i = 0; i < x.length; i++) { let s = 0; for (let k = 0; k < 6; k++) { ph[k] += (f * R[k]) / SR; if (ph[k] >= 1) ph[k] -= 1; s += ph[k] < 0.5 ? 1 : -1; } x[i] = (s / 6) * env(i / SR); }
  return mix(x, noise(secs, seed, (t) => env(t) * 0.8));
}
const crash = (secs: number, env: (t: number) => number) => { const x = metal(secs, 412, 5, env), y = metal(secs, 291, 9, env); bq(x, 'hp', 2600, 0.6); bq(y, 'bp', 1900, 0.5); return bq(mix(x, y, 0.5), 'lp', 11000, 0.6); };

type Make = (m: number, soft: number) => Sound;
const violin = (o: Partial<Bow>, seed: number): Make => (m, q) => bowed(m, q, { secs: 4.8, attack: 0.045, vib: 17, rate: 5.6, players: 1, air: 0.07, lp: 7200, hush: 11000, hp: 170, eq: VIOLIN, ...o }, seed + m);
const MAKE: Record<string, Make> = {
  violin: violin({}, 1), viola: violin({ eq: VIOLA, lp: 5600, vib: 15, rate: 5.2, hp: 120, attack: 0.055 }, 2), cello: violin({ eq: CELLO, lp: 5000, vib: 13, rate: 5, hp: 50, attack: 0.05 }, 3),
  sarangi: violin({ eq: [[310, 5, 5], [620, 4, 4], [1150, 3, 5], [1900, 3, 2], [3300, 2, 4]], lp: 7000, vib: 11, rate: 5.2, air: 0.09, attack: 0.05 }, 4), lowdrone: violin({ secs: 7, eq: CELLO, lp: 1500, vib: 2, rate: 3, hp: 34, attack: 0.5, air: 0.03 }, 5),
  ensemble: violin({ players: 5, vib: 13, attack: 0.13, lp: 6400, air: 0.03, hp: 120 }, 6), lowstrings: violin({ players: 4, eq: CELLO, vib: 8, attack: 0.12, lp: 2300, hp: 34, air: 0.03 }, 7), spicc: violin({ secs: 0.6, players: 3, eq: CELLO, vib: 0, attack: 0.006, short: 0.085, lp: 3600, hp: 45, air: 0.12, bite: 0.4 }, 8),
  piano: (m, q) => piano(m, q, 60 + m), epiano: keys,
  pizz: (m, q) => plucked(m, q, { secs: 1.3, t60: 0.75, dull: 0.42, pick: 0.22, soft: 0.42, eq: VIOLA, lp: 6500, thump: 0.12 }, m), upright: (m, q) => plucked(m, q, { secs: 2.6, t60: 2.6, dull: 0.44, pick: 0.28, soft: 0.2, eq: [[98, 2.5, 3], [210, 3, 2], [700, 1.5, 2.5]], lp: 2200, thump: 0.16 }, m),
  guitar: (m, q) => plucked(m, q, { secs: 4.6, t60: 6.5, dull: 0.2, pick: 0.14, soft: 0.62, eq: [[180, 1.2, 1.5], [2300, 1.6, 4]], drive: 2.6, lp: 5600, vib: 6 }, m), slide: (m, q) => plucked(m, q, { secs: 4.8, t60: 8, dull: 0.26, pick: 0.2, soft: 0.45, eq: [[900, 1.2, 2]], drive: 2.2, lp: 3400, vib: 19 }, m),
  nylon: (m, q) => plucked(m, q, { secs: 3.4, t60: 3.6, dull: 0.34, pick: 0.24, soft: 0.42, eq: [[105, 3, 3], [205, 3, 2.5], [420, 2, -1.5], [2600, 1.5, 3]], lp: 8000, thump: 0.05 }, m), tanpura: (m, q) => plucked(m, q, { secs: 5, t60: 7.5, dull: 0.12, pick: 0.36, soft: 0.22, buzz: 1.6, eq: [[260, 2, 2], [1800, 0.9, 5]], lp: 8000 }, m),
  clarinet: (m, q) => blown(m, q, { secs: 4.4, h: [1, 0.05, 0.52, 0.05, 0.3, 0.06, 0.16, 0.05, 0.08, 0.03, 0.04], attack: 0.035, air: 0.03, vib: 4, rate: 4.8, trem: 0.03, open: 0.25 }, m), flute: (m, q) => blown(m, q, { secs: 4.4, h: [1, 0.42, 0.2, 0.07, 0.04, 0.02], attack: 0.05, air: 0.2, vib: 9, rate: 5, trem: 0.12, open: 0.5 }, m), whistle: (m, q) => blown(m, q, { secs: 4.4, h: [1, 0.035, 0.02], attack: 0.06, air: 0.1, vib: 22, rate: 5.8, trem: 0.06, open: 0 }, m),
  horn: (m, q) => horns(m, q, 4, 1, m), brass: (m, q) => horns(m, q, 3, 0.72, m + 9),
  moog: (m, q) => analog(m, q, { secs: 2.4, saws: [0, 5], square: 1, sub: 0.55, base: 210, sweep: 900, fall: 0.13, q: 1.1, attack: 0.004, hold: 1.6, vib: 0 }, m), synth: (m, q) => analog(m, q, { secs: 4.4, saws: [-6, 6, 0], sub: 0.5, base: 900, sweep: 1500, fall: 0.35, q: 0.9, attack: 0.018, hold: 9, vib: 11, stereo: true }, m),
  mallet: (m) => level([tail(modes(1.4, hz(m), [[1, 1, 0.42], [3.93, 0.22, 0.09], [9.4, 0.08, 0.03], [2, 0.05, 0.2]]))], 0.16),
  kick: () => peak(mix(modes(0.5, 47, [[1, 1, 0.17]], 2.6, 0.028), noise(0.03, 3, (t) => 0.16 * exp(-t / 0.004)))), softkick: () => peak(bq(mix(modes(0.5, 58, [[1, 1, 0.14], [1.6, 0.22, 0.06]], 0.7, 0.02), noise(0.05, 4, (t) => 0.1 * exp(-t / 0.012))), 'lp', 900, 0.6)),
  snare: () => peak(mix(modes(0.3, 186, [[1, 0.7, 0.07], [1.77, 0.4, 0.05]], 0.3, 0.012), bq(bq(noise(0.3, 6, (t) => strike(t, 0.001, 0.075)), 'hp', 1100, 0.7), 'pk', 3600, 0.8, 4), 0.62), 0.8), brushsnare: () => peak(bq(bq(noise(0.42, 7, (t) => strike(t, 0.035, 0.1) + 0.5 * exp(-t / 0.018)), 'hp', 500, 0.6), 'lp', 6200, 0.6), 0.6), brush: () => peak(bq(bq(noise(0.3, 8, (t) => strike(t, 0.05, 0.05)), 'hp', 1500, 0.6), 'lp', 7000, 0.6), 0.45),
  rim: () => peak(bq(modes(0.12, 1680, [[1, 1, 0.012], [0.52, 0.8, 0.02], [2.3, 0.3, 0.006]]), 'hp', 400, 0.7), 0.6), hat: () => peak(bq(metal(0.12, 260, 11, (t) => strike(t, 0.0008, 0.022)), 'hp', 7200, 0.8), 0.5), open: () => peak(bq(metal(0.5, 260, 12, (t) => strike(t, 0.001, 0.13)), 'hp', 6600, 0.8), 0.5), shaker: () => peak(bq(noise(0.14, 13, (t) => strike(t, 0.016, 0.022)), 'bp', 6400, 0.9), 0.42),
  tom: (m) => peak(mix(modes(0.8, hz(m), [[1, 1, 0.24], [1.59, 0.3, 0.1], [2.14, 0.15, 0.06]], 0.22, 0.04), noise(0.04, 14, (t) => 0.12 * exp(-t / 0.008)))), taiko: () => peak(bq(mix(modes(1.4, 58, [[1, 1, 0.34], [1.55, 0.5, 0.16], [2.2, 0.3, 0.09], [2.9, 0.16, 0.06]], 0.35, 0.025), noise(0.09, 15, (t) => 0.4 * exp(-t / 0.014))), 'lp', 2600, 0.6)),
  timp: (m, q) => peak(bq(mix(modes(2.6, hz(m), [[1, 1, 0.8], [1.504, 0.62, 0.62], [1.742, 0.18, 0.2], [2, 0.4, 0.5], [2.245, 0.12, 0.16], [2.494, 0.2, 0.32], [2.98, 0.1, 0.18]], 0.012, 0.05), noise(0.08, 16, (t) => 0.2 * exp(-t / 0.012))), 'lp', q ? 1100 : 2400, 0.6)),
  crash: () => peak(crash(3, (t) => strike(t, 0.002, 0.7)), 0.5), swell: () => peak(crash(4.4, (t) => (t < 4 ? exp((t - 4) / 0.85) : exp((4 - t) / 0.1))), 0.6),
  riser: () => { const x = noise(2.7, 18, (t) => (t < 2.5 ? (t / 2.5) ** 2 : exp((2.5 - t) / 0.04))); let l = 0, b = 0; for (let i = 0; i < x.length; i++) { const f = 2 * sin((PI * min(9000, 500 * 16 ** (i / SR / 2.5))) / SR); l += f * b; const h = x[i] - l - 0.6 * b; b += f * h; x[i] = b; } return peak(x, 0.5); },
  na: (m) => peak(mix(modes(0.6, hz(m), [[1, 0.25, 0.1], [2, 0.8, 0.16], [3.01, 1, 0.2], [4.01, 0.5, 0.12], [5.06, 0.35, 0.07]]), bq(noise(0.05, 20, (t) => 0.5 * exp(-t / 0.004)), 'hp', 1500, 0.7)), 0.7), tin: (m) => peak(mix(modes(1.2, hz(m), [[1, 1, 0.42], [2, 0.36, 0.3], [3.01, 0.16, 0.14]]), noise(0.03, 21, (t) => 0.1 * exp(-t / 0.004))), 0.7),
  te: (m) => peak(bq(bq(mix(modes(0.16, hz(m) * 0.92, [[1, 0.5, 0.02], [2.1, 0.4, 0.012]]), noise(0.12, 22, (t) => exp(-t / 0.012))), 'hp', 350, 0.7), 'lp', 4200, 0.7), 0.6),
  ge: (m) => { const x = buf(1.1), f = hz(m); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += (2 * PI * f * (0.98 + 0.4 * (1 - exp(-t / 0.07)) * exp(-t / 0.22) + 0.5 * exp(-t / 0.008))) / SR; x[i] = (sin(p) + 0.22 * sin(2 * p) * exp(-t / 0.1)) * strike(t, 0.0015, 0.3); } return peak(mix(x, bq(noise(0.05, 23, (t) => 0.25 * exp(-t / 0.006)), 'lp', 1800, 0.7))); },
};
export const DRUMS = new Set(['kick', 'softkick', 'snare', 'brushsnare', 'brush', 'rim', 'hat', 'open', 'shaker', 'tom', 'taiko', 'timp', 'crash', 'swell', 'riser', 'na', 'tin', 'te', 'ge']);
const TUNED = new Set(['tom', 'timp', 'na', 'tin', 'te', 'ge']), STRUCK = new Set(['piano', 'epiano', 'pizz', 'upright', 'guitar', 'slide', 'nylon', 'tanpura', 'mallet', 'spicc']);
/** Struck and plucked sounds die by themselves; the others are held until the note ends. */
export const held = (v: string) => !DRUMS.has(v) && !STRUCK.has(v);
/** One rendering covers two neighbouring semitones, in a soft and a full version. */
export function zone(voice: string, m: number, v: number) { const base = DRUMS.has(voice) ? (TUNED.has(voice) ? m : 60) : 2 * floor(m / 2), soft = DRUMS.has(voice) && voice !== 'timp' ? 0 : v < 0.5 ? 1 : 0; return { key: `${voice}.${base}.${soft}`, base, soft }; }
/** The room itself: a few early reflections, then noise that dies faster at the top than at the bottom. */
function hall(secs: number, dark: number, pre: number): Sound {
  const ch = [0, 1].map((c) => {
    const x = buf(secs * 1.25), y = buf(secs * 1.25), r = dice(90 + c), start = round(pre * SR); let lp = 0;
    for (let i = start; i < x.length; i++) { const t = (i - start) / SR, n = r(); lp += (n - lp) * 0.09; const up = min(1, t / 0.02); x[i] = lp * 3.2 * exp((-6.9 * t) / secs) * up; y[i] = n * exp((-6.9 * t) / (secs * dark)) * 0.42 * up; }
    bq(y, 'lp', 7000, 0.6); for (let k = 0; k < 9; k++) { const i = start + round((0.004 + 0.0075 * k + (r() + 1) * 0.003) * SR); y[i] += (r() > 0 ? 1 : -1) * 2.6 * 0.82 ** k; }
    return tail(bq(mix(x, y), 'hp', 170, 0.6), 0.1);
  });
  let e = 0; for (const c of ch) for (const v of c) e += v * v; const g = (2 / e) ** 0.5; for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g;
  return { ch };
}
export const hallKey = (h: { secs: number; dark: number; pre: number }) => `hall.${h.secs * 1000}.${h.dark * 1000}.${h.pre * 1000}`;
export function render(key: string): Sound { const [voice, a, b, c] = key.split('.'); return voice === 'hall' ? hall(+a / 1000, +b / 1000, +c / 1000) : MAKE[voice](+a, +b); }
export const VOICES = Object.keys(MAKE);
