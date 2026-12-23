/** Pure time logic for the twelve clocks: no DOM, checked by check.mts. */

export interface Now { ms: number; h: number; m: number; s: number; f: number; minute: number }

export function read(ms: number): Now {
  const d = new Date(ms);
  return { ms, h: d.getHours(), m: d.getMinutes(), s: d.getSeconds(), f: d.getMilliseconds() / 1000, minute: Math.floor(ms / 60000) };
}

export const hourShown = (h: number, h12: boolean) => (h12 ? h % 12 || 12 : h);

/** Four characters, HHMM. On a 12-hour clock a single-digit hour has a leading space. */
export function digits(h: number, m: number, h12: boolean): string {
  const hh = hourShown(h, h12);
  return (h12 && hh < 10 ? ` ${hh}` : String(hh).padStart(2, '0')) + String(m).padStart(2, '0');
}

export const clockText = (n: Now, h12: boolean) => {
  const d = digits(n.h, n.m, h12);
  return `${d.slice(0, 2).trim()}:${d.slice(2)}${h12 ? (n.h < 12 ? ' am' : ' pm') : ''}`;
};

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];
export const spell = (n: number): string => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));

/** The time as somebody would say it. */
export function sentence(h: number, m: number, h12: boolean): string {
  if (m === 0 && h % 12 === 0) return h ? 'It is noon.' : 'It is midnight.';
  if (!h12) {
    const hh = h < 10 ? `oh ${spell(h)}` : spell(h);
    return `It is ${m === 0 ? `${hh} hundred` : `${hh} ${m < 10 ? `oh ${spell(m)}` : spell(m)}`}.`;
  }
  const to = m > 30, H = (h + (to ? 1 : 0)) % 24;
  const name = H === 0 && m !== 0 ? 'midnight' : H === 12 && to ? 'noon' : spell(H % 12 || 12);
  const part = name === 'midnight' || name === 'noon' ? '' : H >= 5 && H < 12 ? ' in the morning' : H >= 12 && H < 18 ? ' in the afternoon' : H >= 18 && H < 22 ? ' in the evening' : ' at night';
  if (m === 0) return `It is ${name} o’clock${part}.`;
  const k = to ? 60 - m : m;
  const lead = k === 15 ? 'a quarter' : k === 30 ? 'half' : k % 5 === 0 ? spell(k) : `${spell(k)} minute${k === 1 ? '' : 's'}`;
  return `It is ${lead} ${to ? 'to' : 'past'} ${name}${part}.`;
}

/* ---- the sun, to about a degree ---- */
const R = Math.PI / 180;
/** Altitude and azimuth (clockwise from north), in radians. */
export function sun(ms: number, lat: number, lon: number): { alt: number; az: number } {
  const d = ms / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 3.6e-7 * d) * R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const ha = (((18.697374558 + 24.06570982441908 * d) % 24) * 15 + lon) * R - ra, p = lat * R;
  const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.cos(ha) * Math.sin(p));
  return { alt, az: (az + 2 * Math.PI) % (2 * Math.PI) };
}

/** A rough place from the time zone alone: standard offset gives longitude, the daylight-saving season gives the hemisphere. */
export function roughPlace(year: number): { lat: number; lon: number } {
  const jan = new Date(year, 0, 1).getTimezoneOffset(), jul = new Date(year, 6, 1).getTimezoneOffset();
  return { lat: jan < jul ? -35 : 40, lon: -Math.max(jan, jul) / 4 };
}

/* ---- the one-minute sort: a selection sort, one pass a second ---- */
export const SLICES = 61;
export function shuffled(seed: number): number[] {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const p = Array.from({ length: SLICES }, (_, i) => i);
  for (let i = SLICES - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  // keep the sixtieth pass a real one, so it finishes on the minute and not before
  if (passes(p, SLICES - 2).every((v, i) => v === i)) { const x = p.indexOf(SLICES - 1), y = p.indexOf(SLICES - 2); [p[x], p[y]] = [p[y], p[x]]; }
  return p;
}
export function passes(start: readonly number[], k: number): number[] {
  const p = start.slice();
  for (let i = 0; i < Math.min(k, p.length - 1); i++) { const j = p.indexOf(i, i); p[j] = p[i]; p[i] = i; }
  return p;
}

/* ---- the gear train: tooth counts, and turns of each arbor per turn of the minute hand ---- */
export const TEETH = { seconds: 8, third: 60, thirdPinion: 8, centre: 64, cannon: 12, motion: 36, motionPinion: 10, hour: 40 };
/** Exact fractions [numerator, denominator]; positive is clockwise. */
export function trainRatios() {
  const T = TEETH;
  const third: [number, number] = [-T.centre, T.thirdPinion];
  const seconds: [number, number] = [T.centre * T.third, T.thirdPinion * T.seconds];
  const motion: [number, number] = [-T.cannon, T.motion];
  const hour: [number, number] = [T.cannon * T.motionPinion, T.motion * T.hour];
  return { seconds, third, centre: [1, 1] as [number, number], motion, hour };
}

/** Hand angles for the two-by-three dial digits, degrees clockwise from twelve; 225,225 is a dial at rest. */
const U = 0, Rt = 90, Dn = 180, Lf = 270, X = 225;
export const DIAL: Record<string, [number, number][]> = {
  '0': [[Rt, Dn], [Lf, Dn], [U, Dn], [U, Dn], [U, Rt], [U, Lf]],
  '1': [[X, X], [Dn, Dn], [X, X], [U, Dn], [X, X], [U, U]],
  '2': [[Rt, Rt], [Lf, Dn], [Rt, Dn], [Lf, U], [U, Rt], [Lf, Lf]],
  '3': [[Rt, Rt], [Lf, Dn], [Rt, Rt], [U, Dn], [Rt, Rt], [U, Lf]],
  '4': [[Dn, Dn], [Dn, Dn], [U, Rt], [U, Dn], [X, X], [U, U]],
  '5': [[Rt, Dn], [Lf, Lf], [U, Rt], [Lf, Dn], [Rt, Rt], [U, Lf]],
  '6': [[Rt, Dn], [Lf, Lf], [U, Dn], [Lf, Dn], [U, Rt], [U, Lf]],
  '7': [[Rt, Rt], [Lf, Dn], [X, X], [U, Dn], [X, X], [U, U]],
  '8': [[Rt, Dn], [Lf, Dn], [U, Rt], [U, Lf], [U, Rt], [U, Lf]],
  '9': [[Rt, Dn], [Lf, Dn], [U, Rt], [U, Dn], [Rt, Rt], [U, Lf]],
  ' ': [[X, X], [X, X], [X, X], [X, X], [X, X], [X, X]],
};

/** 5 by 7 figures, used by the sand and the crowd. */
const FONT = ['0111010001100011000110001100010111 0', '0010001100001000010000100001000111 0', '0111010001000010001000100010001111 1', '1111000001000010111000001000011111 0', '0001000110010101001011111000100001 0', '1111110000111100000100001100010111 0', '0011001000100001111010001100010111 0', '1111100001000100010001000010000100 0', '0111010001100010111010001100010111 0', '0111010001100010111100001000100110 0'].map((r) => r.replace(' ', ''));
/** Lit cells of HHMM, as [column, row, digit index]. */
export function cells(text: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  [...text].forEach((c, d) => { if (c !== ' ') [...FONT[+c]].forEach((b, i) => { if (b === '1') out.push([i % 5, Math.floor(i / 5), d]); }); });
  return out;
}
