/** The line itself, as plain data: where things are, what hour it looks like, what places are called. No DOM. */

export const CHUNK = 64;
export type Kind = 'village' | 'river' | 'viaduct' | 'tunnel' | 'forest' | 'coast' | 'mountains' | 'city' | 'train';
export interface Event { kind: Kind; start: number; end: number; name: string }
const LENGTH: Record<Kind, number> = { village: 620, river: 240, viaduct: 640, tunnel: 280, forest: 700, coast: 1150, mountains: 1300, city: 1100, train: 260 };
const KINDS = Object.keys(LENGTH) as Kind[];

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const A = ['Amber', 'Bram', 'Cold', 'Dunn', 'Elder', 'Fallow', 'Gorse', 'Hollin', 'Lark', 'Marrow', 'Nettle', 'Orrin', 'Pennock', 'Quill', 'Rook', 'Sallow', 'Thimble', 'Umber', 'Vetch', 'Wether', 'Yarrow'];
const B = ['by', 'combe', 'den', 'fold', 'ford', 'holme', 'mere', 'stead', 'wick', 'worth', 'ling', 'gate'];
const C = ['', '', ' Halt', ' Junction', ' Sidings', ' Cross', ' Water', ' End'];
export function placeName(r: () => number) {
  const pick = (l: string[]) => l[Math.floor(r() * l.length)];
  return pick(A) + pick(B) + pick(C);
}

export function makeJourney(seed: number) {
  const r = rng(seed), events: Event[] = [];
  const extend = (to: number) => {
    let last = events[events.length - 1];
    while (!last || last.start < to) {
      const n = events.length;
      let kind: Kind;
      // The first minute is composed: a village, water, then another train. After that the dice decide.
      if (n < 3) kind = (['village', 'river', 'train'] as const)[n];
      else do kind = KINDS[Math.floor(r() * KINDS.length)]; while (kind === last!.kind);
      const gap = 800 + r() * 640;
      const start = last ? Math.max(last.start + gap, last.end + 140) : 420;
      last = { kind, start, end: start + LENGTH[kind], name: placeName(r) };
      events.push(last);
    }
  };
  const ramp = (x: number, e: Event, edge: number) => {
    const t = Math.min(1, Math.max(0, Math.min(x - e.start + edge, e.end + edge - x) / (edge * 2)));
    return t * t * (3 - 2 * t);
  };
  /** forest, coast, mountains, city, village, river, viaduct, spare: written into `out` as 0..255. */
  const sample = (x: number, out: Uint8Array) => {
    out.fill(0);
    extend(x + 2000);
    // Events are in order, so only the last few that began before x + 1000 can reach it.
    let i = events.length - 1;
    while (i > 0 && events[i].start > x + 1000) i--;
    for (let k = i; k >= 0 && k > i - 4; k--) {
      const e = events[k];
      const put = (c: number, v: number) => { out[c] = Math.max(out[c], Math.round(v * 255)); };
      if (e.kind === 'forest') put(0, ramp(x, e, 90));
      else if (e.kind === 'coast') put(1, ramp(x, e, 110));
      else if (e.kind === 'mountains') put(2, ramp(x, e, 600));
      else if (e.kind === 'tunnel') put(2, ramp(x, e, 700) * 0.85);
      else if (e.kind === 'city') put(3, ramp(x, e, 300));
      else if (e.kind === 'village') put(4, ramp(x, e, 120));
      else if (e.kind === 'river') put(5, ramp(x, e, 30));
      else if (e.kind === 'viaduct') put(6, ramp(x, e, 110));
    }
    return out;
  };
  return { seed, events, extend, sample };
}
export type Journey = ReturnType<typeof makeJourney>;

/** A chunk is the line's values at its two ends; the GPU blends between them, so neighbours always meet. */
export function chunk(j: Journey, i: number) {
  return { left: j.sample(i * CHUNK, new Uint8Array(8)), right: j.sample((i + 1) * CHUNK, new Uint8Array(8)) };
}

export const WEATHERS = ['Clear', 'Cloud', 'Rain', 'Storm', 'Snow', 'Fog'] as const;
export type Weather = (typeof WEATHERS)[number];
/** cloud, rain, snow, fog */
export const WEATHER_MIX: Record<Weather, readonly [number, number, number, number]> = {
  Clear: [0.12, 0, 0, 0], Cloud: [0.75, 0, 0, 0.08], Rain: [0.9, 0.7, 0, 0.18], Storm: [1, 1, 0, 0.2], Snow: [0.8, 0, 1, 0.25], Fog: [0.55, 0, 0, 1],
};

export type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const mix = (a: RGB, b: RGB, t: number, out: RGB) => { out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t; return out; };

/** hour, sky top, horizon, haze, meadow, crop, shade, sunlight, night-ness */
const KEYS = ([
  [0, '#0B1030', '#24336A', '#27346B', '#17264A', '#1F2C52', '#0A1026', '#C9D6FF', 1],
  [4.6, '#141A45', '#4B4A7C', '#444674', '#1F2B4C', '#2C3154', '#0E1330', '#D8CFFF', 0.95],
  [6.2, '#5C6FA8', '#F7B58A', '#D9A39A', '#6E7E62', '#A78A68', '#32374F', '#FFD9A0', 0.35],
  [8.5, '#4E93C4', '#D9E6D2', '#B4CBD0', '#7FA05A', '#D5B35F', '#2F4F4A', '#FFF1C8', 0],
  [13, '#2F7FC0', '#BFE0E4', '#A9C9D8', '#78A24F', '#E2BC55', '#2B4A47', '#FFF8DC', 0],
  [17.3, '#4F78AE', '#F6D08C', '#D4B29C', '#8C9446', '#E09F45', '#3A3F4A', '#FFD27A', 0],
  [19.2, '#3D3E7C', '#F27E5A', '#B06A7E', '#5A5A4C', '#A45F45', '#24213F', '#FF9A55', 0.45],
  [20.8, '#171B4A', '#6D4E82', '#4E4678', '#232B4A', '#35304E', '#0F1129', '#D5C6FF', 0.9],
  [24, '#0B1030', '#24336A', '#27346B', '#17264A', '#1F2C52', '#0A1026', '#C9D6FF', 1],
] as const).map((k) => ({ h: k[0] as number, c: k.slice(1, 8).map((s) => hex(s as string)), night: k[8] as number }));

export interface Light { top: RGB; horizon: RGB; haze: RGB; meadow: RGB; crop: RGB; shade: RGB; sun: RGB; night: number }
export function makeLight(): Light {
  return { top: [0, 0, 0], horizon: [0, 0, 0], haze: [0, 0, 0], meadow: [0, 0, 0], crop: [0, 0, 0], shade: [0, 0, 0], sun: [0, 0, 0], night: 0 };
}
const FIELDS = ['top', 'horizon', 'haze', 'meadow', 'crop', 'shade', 'sun'] as const;
export const wrapHour = (h: number) => ((h % 24) + 24) % 24;
export function lightAt(hour: number, out: Light = makeLight()) {
  const h = wrapHour(hour);
  let i = 0;
  while (h > KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h);
  for (let k = 0; k < FIELDS.length; k++) mix(a.c[k], b.c[k], t, out[FIELDS[k]]);
  out.night = a.night + (b.night - a.night) * t;
  return out;
}

/** The carriage wall takes a little of the hour's colour but stays dark enough for cream lettering. */
export const INK = '#F3E9D8';
export const INK_DIM = '#D9CCB4';
export function cabin(hour: number) {
  const l = lightAt(hour), base = hex('#22303C'), c = mix(base, l.horizon, 0.1 + 0.06 * (1 - l.night), [0, 0, 0]);
  const k = l.night * 0.35;
  return '#' + c.map((v) => Math.round(v * (1 - k) * 255).toString(16).padStart(2, '0')).join('');
}

export function contrast(a: string, b: string) {
  const L = (h: string) => { const [r, g, bl] = hex(h).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [L(a), L(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export const clock = (h: number) => {
  const m = Math.floor(wrapHour(h) * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Where the sun (6 to 18) or moon stands, as fractions of the window: x from the left, y from the top. */
export function skyBody(hour: number) {
  const h = wrapHour(hour), day = h >= 6 && h < 18, t = wrapHour(h - (day ? 6 : 18)) / 12;
  return { day, x: 0.08 + 0.84 * t, y: 0.47 - Math.sin(Math.PI * t) * 0.34 };
}

export function readHash(hash: string) {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const num = (k: string, lo: number, hi: number) => { const v = q.get(k), n = Number(v); return v !== null && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
  return { seed: num('s', 1, 999999), km: num('k', 0, 2000), hour: num('h', 0, 24), weather: WEATHERS.find((w) => w.toLowerCase() === q.get('w')) ?? null };
}
