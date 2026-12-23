/**
 * The cast: every instrument as a cut-paper character that stands on the line and plays what it is given.
 * Drawn in a box 100 units tall with the feet at 0,0, so the stage only has to say where and how big.
 */
import type { Shape } from './instruments';

export interface Pose {
  /** Beats since the last note began (9 when there has been none). */
  age: number;
  on: boolean;
  /** Where that note sits in the instrument's range, 0..1. */
  pitch: number; midi: number; hit?: string;
  /** How much is still moving, 0..1. */
  ring: number;
  time: number; calm: boolean; asleep: boolean;
}
export interface Paint { body: string; dark: string; accent: string; paper: string }

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const dot = (g: G, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const line = (g: G, c: string, w: number, ...p: number[]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
/** A piece of cut paper: its shadow first, then itself. */
function cut(g: G, c: string, path: () => void) { g.save(); g.translate(3, 3); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); path(); g.fill(); g.restore(); g.fillStyle = c; g.beginPath(); path(); g.fill(); }
const box = (g: G, c: string, x: number, y: number, w: number, h: number, r = 3) => cut(g, c, () => g.roundRect(x, y, w, h, r));
/** A string that shakes: standing wave, with a faint second position so the eye reads it as blur. */
function string(g: G, c: string, x0: number, y0: number, x1: number, y1: number, ring: number, waves: number, s: Pose, w = 1) {
  const sway = s.calm ? 1 : Math.sin(s.time * (38 + waves * 9)), dx = x1 - x0, dy = y1 - y0, l = Math.max(1e-4, Math.hypot(dx, dy)), nx = -dy / l, ny = dx / l, a = ring * 4.2;
  for (const [k, alpha] of ring > 0.04 ? [[sway, 1], [-sway, 0.35]] : [[0, 1]]) {
    g.globalAlpha *= alpha; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0);
    for (let i = 1; i <= 14; i++) { const u = i / 14, o = Math.sin(u * Math.PI * waves) * a * k; g.lineTo(x0 + dx * u + nx * o, y0 + dy * u + ny * o); }
    g.stroke(); g.globalAlpha /= alpha;
  }
}
function eyes(g: G, p: Paint, x: number, y: number, s: Pose, gap = 8) {
  const blink = !s.calm && (s.time * 0.37 + x * 0.13) % 3.1 < 0.09;
  for (const e of [x - gap, x + gap]) {
    if (s.asleep || blink) { line(g, p.dark, 2, e - 3, y, e + 3, y); continue; }
    dot(g, e, y, 4.2, p.paper); dot(g, e + 0.8, y - (s.ring > 0.3 ? 1.4 : -0.6), 2.3, p.dark);
  }
}
/** Valves or keys go down according to the note. */
const fingers = (g: G, p: Paint, n: number, x: number, y: number, dx: number, dy: number, s: Pose) => { for (let i = 0; i < n; i++) dot(g, x + i * dx, y + i * dy + (s.on && ((s.midi >> i) & 1) ? 2.5 : 0), 2.8, s.on && ((s.midi >> i) & 1) ? p.accent : p.paper); };
/** Breath or sound leaving a mouth: rings that open out from it. */
function breath(g: G, p: Paint, x: number, y: number, dir: number, s: Pose) {
  if (s.calm ? !s.on : s.age > 1.6 || !s.ring) return;
  g.strokeStyle = p.accent; g.lineWidth = 2;
  for (let k = 0; k < 3; k++) { const u = s.calm ? k / 3 : (s.age * 1.8 + k / 3) % 1; g.globalAlpha *= 1 - u; g.beginPath(); g.arc(x, y, 6 + u * 24, dir - 0.6, dir + 0.6); g.stroke(); g.globalAlpha /= Math.max(1e-3, 1 - u); }
}

const DRAW: Record<Shape, (g: G, p: Paint, s: Pose) => void> = {
  violin(g, p, s) {
    // Held at the slant a violin is played at, with the bow going across it.
    g.save(); g.translate(0, -48); g.rotate(-0.62); g.translate(0, 48); strings(g, p, s, true); g.restore();
  },
  viola(g, p, s) {
    // A section: one desk partner behind, then the one with the face.
    g.save(); g.translate(-21, -12); g.scale(0.74, 0.74); g.rotate(0.3); g.globalAlpha *= 0.75; strings(g, p, { ...s, asleep: true }, true); g.restore();
    g.save(); g.translate(7, -48); g.rotate(0.34); g.translate(0, 48); strings(g, p, s, true); g.restore();
  },
  bowed(g, p, s) { line(g, p.paper, 3, 0, -14, 0, 1); strings(g, p, s, true); },
  pizz(g, p, s) { line(g, p.paper, 3, 0, -14, 0, 1); strings(g, p, s, false); },
  guitar(g, p, s) {
    g.save(); g.translate(0, -34); g.rotate(-0.22);
    box(g, p.accent, -3.5, -62, 7, 46); box(g, p.accent, -6, -72, 12, 14);
    cut(g, p.body, () => { g.ellipse(0, 10, 27, 22, 0, 0, TAU); g.ellipse(0, -14, 19, 16, 0, 0, TAU); });
    dot(g, 0, 4, 8, p.dark);
    for (let i = 0; i < 4; i++) string(g, p.paper, -4.5 + i * 3, -64, -4.5 + i * 3, 24, i === s.midi % 4 ? s.ring : s.ring * 0.2, 1 + Math.round(s.pitch * 3), s, 0.9);
    dot(g, 13 - (s.calm ? 0 : s.ring * 7), 14, 4.5, p.paper);
    g.restore(); eyes(g, p, -2, -53, s, 7);
  },
  keys(g, p, s) {
    // A grand with its lid up: the strings under it shake when a note sounds.
    cut(g, p.accent, () => { g.moveTo(-42, -74); g.lineTo(-30, -108); g.quadraticCurveTo(4, -116, 16, -92); g.quadraticCurveTo(24, -80, 40, -76); g.closePath(); });
    line(g, p.paper, 1.5, 24, -68, 14, -92);
    cut(g, p.body, () => { g.moveTo(-42, -44); g.lineTo(-42, -74); g.lineTo(24, -74); g.quadraticCurveTo(48, -70, 44, -44); g.closePath(); });
    box(g, p.accent, -46, -44, 92, 16, 3);
    for (const x of [-36, 31]) box(g, p.body, x, -28, 5, 14, 1);
    const down = s.on ? s.midi % 12 : -1;
    for (let k = 0; k < 12; k++) { const x = -41 + k * 6.9; g.fillStyle = k === down ? p.dark : p.paper; g.fillRect(x, -42 + (k === down ? 3 : 0), 5.8, 11); }
    for (let i = 0; i < 9; i++) string(g, p.dark, -26 + i * 5.2, -76, -26 + i * 4.4, -100 + Math.abs(i - 3) * 2.4, i === Math.round(s.pitch * 8) ? s.ring : 0, 1, s, 0.8);
    eyes(g, p, -2, -59, s, 11);
  },
  synth(g, p, s) {
    box(g, p.body, -36, -80, 72, 56, 10); box(g, p.dark, -29, -73, 58, 22, 4);
    g.strokeStyle = p.accent; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 40; i++) { const u = i / 40, y = -62 + Math.sin(u * TAU * (1.5 + s.pitch * 5) - (s.calm ? 0 : s.time * 9)) * 8 * Math.max(0.08, s.ring); if (i) g.lineTo(-27 + u * 54, y); else g.moveTo(-27, y); }
    g.stroke();
    for (let i = 0; i < 3; i++) { const x = -20 + i * 20, a = -2.4 + ((s.midi * (i + 1)) % 9) * 0.5; dot(g, x, -34, 6, p.paper); line(g, p.dark, 2, x, -34, x + Math.cos(a) * 6, -34 + Math.sin(a) * 6); }
    for (const x of [-22, 18]) box(g, p.accent, x, -24, 4, 12, 1);
    eyes(g, p, 0, -88, s, 9); line(g, p.body, 3, -12, -80, -9, -84); line(g, p.body, 3, 12, -80, 9, -84);
  },
  harp(g, p, s) {
    cut(g, p.body, () => { g.moveTo(-30, -14); g.lineTo(-36, -92); g.quadraticCurveTo(-6, -112, 12, -84); g.quadraticCurveTo(24, -68, 40, -80); g.lineTo(34, -68); g.lineTo(-18, -14); g.closePath(); g.moveTo(-28, -82); g.lineTo(-24, -26); g.lineTo(27, -70); g.quadraticCurveTo(14, -64, 4, -78); g.quadraticCurveTo(-10, -96, -28, -82); });
    const hit = Math.round(s.pitch * 8);
    for (let i = 0; i < 9; i++) { const x = -24 + i * 5.4; string(g, i === hit && s.ring > 0.1 ? p.accent : p.paper, x, -86 + Math.abs(i - 2) * 1.6, x, -27 - i * 5, i === hit ? s.ring : 0, 1 + (i >> 2), s); }
    eyes(g, p, -12, -97, s, 7);
  },
  zither(g, p, s) {
    cut(g, p.body, () => { g.moveTo(-46, -42); g.quadraticCurveTo(0, -58, 46, -46); g.lineTo(46, -28); g.quadraticCurveTo(0, -38, -46, -24); g.closePath(); });
    const hit = Math.round(s.pitch * 4);
    for (let i = 0; i < 5; i++) { const y = -41 + i * 3.4; string(g, i === hit && s.ring > 0.1 ? p.accent : p.paper, -44, y + 1, 44, y - 5, i === hit ? s.ring : 0, 1 + Math.round(s.pitch * 2), s, 0.9); dot(g, -20 + i * 9, y - 2 - i * 0.6, 2.2, p.dark); }
    for (const x of [-34, 30]) box(g, p.accent, x, -28, 5, 16, 1);
    dot(g, -18 + s.pitch * 30, -56 + (s.calm ? 0 : s.ring * 9), 4.5, p.paper);
    box(g, p.body, -17, -82, 34, 24, 12); eyes(g, p, 0, -70, s, 7);
  },
  flute(g, p, s) {
    box(g, p.body, -17, -74, 34, 56, 17); eyes(g, p, 0, -62, s, 7);
    g.save(); g.translate(0, -42); g.rotate(-0.07); box(g, p.paper, -44, -5, 90, 10, 5); dot(g, -34, 0, 2.6, p.dark);
    for (let i = 0; i < 6; i++) dot(g, -10 + i * 8, s.on && i < 6 - Math.round(s.pitch * 5) ? 1.5 : -1, 3, s.on && i < 6 - Math.round(s.pitch * 5) ? p.accent : p.dark);
    breath(g, p, 46, 0, 0, s); g.restore();
  },
  reed(g, p, s) {
    cut(g, p.body, () => { g.moveTo(-6, -96); g.lineTo(6, -96); g.lineTo(9, -38); g.quadraticCurveTo(12, -22, 26, -14); g.lineTo(-26, -14); g.quadraticCurveTo(-12, -22, -9, -38); g.closePath(); });
    box(g, p.dark, -3, -106, 6, 12, 2); eyes(g, p, 0, -82, s, 6); fingers(g, p, 5, 0, -68, 0, 9, s);
    breath(g, p, 0, -8, Math.PI / 2, s);
  },
  sax(g, p, s) {
    g.lineCap = 'round';
    for (const [c, o] of [['rgba(0,0,0,.28)', 3], [p.body, 0]] as const) { g.strokeStyle = c; g.lineWidth = 17; g.beginPath(); g.moveTo(-22 + o, -88 + o); g.quadraticCurveTo(-4 + o, -96 + o, -6 + o, -72 + o); g.lineTo(-4 + o, -36 + o); g.quadraticCurveTo(0 + o, -12 + o, 22 + o, -22 + o); g.quadraticCurveTo(32 + o, -30 + o, 30 + o, -48 + o); g.stroke(); }
    const flare = s.ring * 3; cut(g, p.accent, () => g.ellipse(30, -52, 17 + flare, 9 + flare * 0.5, -0.2, 0, TAU)); dot(g, 30, -52, 6, p.dark);
    fingers(g, p, 4, -6, -66, 0.5, 9, s); eyes(g, p, -5, -82, s, 6); breath(g, p, 32, -58, -1.4, s);
  },
  trumpet(g, p, s) {
    box(g, p.body, -16, -86, 32, 66, 16); eyes(g, p, 0, -74, s, 7);
    const flare = s.calm ? (s.on ? 2 : 0) : s.ring * 5, slide = s.pitch > 0.5 ? 0 : (0.5 - s.pitch) * 34;
    line(g, p.paper, 5, -34, -52, 30, -52); g.strokeStyle = p.paper; g.lineWidth = 4; g.beginPath(); g.roundRect(-20 - slide, -52, 40 + slide, 14, 7); g.stroke();
    cut(g, p.accent, () => { g.moveTo(24, -55); g.quadraticCurveTo(38, -56, 46, -66 - flare); g.lineTo(46, -38 + flare); g.quadraticCurveTo(38, -49, 24, -49); g.closePath(); });
    box(g, p.paper, -38, -56, 6, 8, 2);
    for (let i = 0; i < 3; i++) { const d = s.on && ((s.midi >> i) & 1) ? 4 : 0; line(g, p.paper, 3, -6 + i * 8, -52, -6 + i * 8, -61 + d); dot(g, -6 + i * 8, -62 + d, 3, p.accent); }
    breath(g, p, 48, -52, 0, s);
  },
  horn(g, p, s) {
    const flare = s.calm ? (s.on ? 2 : 0) : s.ring * 4;
    cut(g, p.body, () => g.arc(-2, -52, 33, 0, TAU));
    g.strokeStyle = p.paper; g.lineWidth = 4; for (const r of [25, 17]) { g.beginPath(); g.arc(-2, -52, r, 0, TAU); g.stroke(); }
    cut(g, p.accent, () => g.ellipse(27, -32, 16 + flare, 20 + flare, -0.7, 0, TAU)); dot(g, 27, -32, 7, p.dark);
    fingers(g, p, 3, -14, -52, 9, 0, s); eyes(g, p, -4, -68, s, 7); line(g, p.paper, 3, -33, -62, -42, -74); breath(g, p, 34, -26, 0.7, s);
  },
  tuba(g, p, s) {
    const flare = s.calm ? (s.on ? 3 : 0) : s.ring * 7;
    box(g, p.body, -28, -62, 56, 48, 24);
    cut(g, p.accent, () => { g.moveTo(8, -58); g.quadraticCurveTo(14, -78, -2 - flare, -102); g.lineTo(44 + flare, -102); g.quadraticCurveTo(28, -78, 26, -58); g.closePath(); });
    g.fillStyle = p.dark; g.beginPath(); g.ellipse(21, -102, 23 + flare, 5, 0, 0, TAU); g.fill();
    g.strokeStyle = p.paper; g.lineWidth = 3.5; g.beginPath(); g.arc(0, -36, 15, 0, TAU); g.stroke();
    fingers(g, p, 3, -10, -36, 10, 0, s); eyes(g, p, -12, -52, s, 6);
  },
  bars(g, p, s) {
    const hit = Math.round(s.pitch * 7), jolt = s.calm ? 0 : s.ring * 3;
    line(g, p.accent, 4, -40, -12, -34, -58); line(g, p.accent, 4, 40, -12, 34, -48);
    for (let i = 0; i < 8; i++) { const x = -45 + i * 11.5, h = 27 - i * 1.8, lit = i === hit && s.ring > 0.08; box(g, lit ? p.paper : p.body, x, -62 + (lit ? jolt : 0), 9.5, h, 3); box(g, p.accent, x + 2.5, -62 + h + 2, 4.5, 12 - i, 2); }
    box(g, p.body, -18, -108, 36, 30, 15); eyes(g, p, 0, -94, s, 7);
    // Two mallets; the one nearer the note comes down on it.
    for (const side of [-1, 1]) { const mine = (hit > 3 ? 1 : -1) === side, strike = mine && !s.calm ? Math.max(0, 1 - s.age * 3) : mine && s.on ? 1 : 0, rest = side * 22, tx = -40 + hit * 11.5, x = strike ? rest + (tx - rest) * strike : rest, y = -76 + 13 * strike; line(g, p.paper, 2.2, side * 16, -86, x, y); dot(g, x, y, 4.6, p.accent); }
  },
  tines(g, p, s) {
    cut(g, p.body, () => g.roundRect(-33, -76, 66, 62, [12, 12, 24, 24])); dot(g, 0, -30, 9, p.dark);
    const hit = Math.round(s.pitch * 8);
    for (let i = 0; i < 9; i++) { const x = -24 + i * 6, long = 30 - Math.abs(i - 4) * 4, wag = i === hit && !s.calm ? Math.sin(s.time * 55) * s.ring * 3.5 : 0; line(g, i === hit && s.ring > 0.1 ? p.accent : p.paper, 3, x, -58, x + wag, -58 + long); }
    box(g, p.accent, -29, -60, 58, 4, 2); eyes(g, p, 0, -68, s, 9);
    dot(g, -24 + hit * 6, -18 - s.ring * 6, 5, p.paper);
  },
  kit(g, p, s) {
    const low = /kick|taiko|tom|ge$/.test(s.hit ?? ''), high = /hat|open|crash|shaker|brush$|swell/.test(s.hit ?? ''), back = !low && !high, k = s.calm ? (s.on ? 0.5 : 0) : s.ring;
    line(g, p.paper, 2.5, 34, -14, 34, -74); g.save(); g.translate(34, -76); g.rotate(high ? Math.sin(s.time * 30) * k * 0.3 : -0.1); cut(g, p.accent, () => g.ellipse(0, 0, 21, 4.5, 0, 0, TAU)); g.restore();
    const r = 27 * (1 + (low ? k * 0.14 : 0)); cut(g, p.body, () => g.arc(-4, -38, r, 0, TAU)); dot(g, -4, -38, r - 6, p.paper); eyes(g, p, -4, -42, s, 9);
    g.save(); g.translate(-36, -46); if (back) g.scale(1 + k * 0.08, 1 - k * 0.3); box(g, p.accent, -14, -8, 28, 18, 4); g.restore(); line(g, p.paper, 2.5, -36, -36, -36, -14);
    const down = k * 12; line(g, p.paper, 3, -18, -88, back ? -34 : -22, back ? -68 + down : -76); line(g, p.paper, 3, 18, -88, high ? 30 : 16, high ? -92 + down : -76);
  },
  hands(g, p, s) {
    const low = /kick|taiko|tom|ge$/.test(s.hit ?? ''), k = s.calm ? (s.on ? 0.5 : 0) : s.ring;
    // A goblet drum and a frame drum, each with its own hand.
    cut(g, p.body, () => { g.moveTo(-40, -58); g.lineTo(-6, -58); g.quadraticCurveTo(-8, -36, -17, -32); g.lineTo(-14, -14); g.lineTo(-32, -14); g.lineTo(-29, -32); g.quadraticCurveTo(-38, -36, -40, -58); });
    g.fillStyle = p.paper; g.beginPath(); g.ellipse(-23, -58, 17, 5 - (low ? 0 : k * 2), 0, 0, TAU); g.fill();
    const r = 24 * (1 + (low ? k * 0.12 : 0)); cut(g, p.accent, () => g.arc(22, -40, r, 0, TAU)); dot(g, 22, -40, r - 5, p.paper); eyes(g, p, 22, -44, s, 8);
    dot(g, -23, -72 + (low ? 0 : k * 11), 6.5, p.accent); dot(g, 38 - (low ? k * 10 : 0), -66 + (low ? k * 16 : 0), 6.5, p.body);
  },
  timp(g, p, s) {
    const k = s.calm ? (s.on ? 0.5 : 0) : s.ring;
    for (const x of [-30, 30]) line(g, p.paper, 3, x, -30, x * 1.15, -13);
    cut(g, p.body, () => { g.moveTo(-42, -56); g.quadraticCurveTo(-38, -16, 0, -16); g.quadraticCurveTo(38, -16, 42, -56); g.closePath(); });
    g.fillStyle = p.paper; g.beginPath(); g.ellipse(0, -56, 42, 7 + k * 2.5 * Math.sin(s.time * 40), 0, 0, TAU); g.fill(); eyes(g, p, 0, -38, s, 11);
    for (const side of [-1, 1]) { const mine = (s.midi + (s.hit?.length ?? 0)) % 2 ? side > 0 : side < 0, y = -82 + (mine ? k * 22 : 0); line(g, p.paper, 2.5, side * 34, -94, side * 18, y); dot(g, side * 18, y, 6, p.accent); }
  },
};
function strings(g: G, p: Paint, s: Pose, bow: boolean) {
  box(g, p.accent, -4, -104, 8, 34, 2); dot(g, 0, -106, 6, p.accent);
  cut(g, p.body, () => { g.moveTo(0, -80); g.bezierCurveTo(30, -82, 30, -58, 15, -52); g.bezierCurveTo(12, -48, 16, -46, 22, -42); g.bezierCurveTo(40, -24, 24, -12, 0, -12); g.bezierCurveTo(-24, -12, -40, -24, -22, -42); g.bezierCurveTo(-16, -46, -12, -48, -15, -52); g.bezierCurveTo(-30, -58, -30, -82, 0, -80); });
  for (const side of [-1, 1]) line(g, p.dark, 2, side * 15, -40, side * 13, -34, side * 15, -28);
  const which = s.midi % 4, waves = 1 + Math.round(s.pitch * 3);
  for (let i = 0; i < 4; i++) string(g, p.paper, -5 + i * 3.4, -100, -5 + i * 3.4, -26, i === which ? s.ring : s.ring * 0.15, waves, s, 0.9);
  line(g, p.dark, 3, -8, -30, 8, -30); eyes(g, p, 0, -68, s, 9);
  if (bow) { const x = s.calm ? 0 : s.on ? Math.sin(s.time * 5.5) * 17 : 14; line(g, p.paper, 2.5, x - 34, -40, x + 34, -50); line(g, p.accent, 1.5, x - 34, -43, x + 34, -53); dot(g, x + 34, -51, 5, p.paper); }
  else dot(g, 18 - (s.calm ? 0 : s.ring * 14), -46, 5, p.paper);
}

/** Feet, then the instrument: it leans and hops when it plays. */
export function figure(g: G, shape: Shape, p: Paint, s: Pose) {
  g.lineCap = g.lineJoin = 'round';
  const bounce = s.calm || s.asleep ? 0 : Math.sin(Math.min(1, s.age * 2.4) * Math.PI) * 6 * Math.min(1, s.ring + 0.3) * (s.age < 0.45 ? 1 : 0), breathe = s.calm ? 0 : Math.sin(s.time * 1.6 + shape.length) * (s.asleep ? 1.6 : 0.8);
  for (const x of [-10, 10]) { line(g, p.paper, 3, x * 0.8, -16 - bounce, x, -1); line(g, p.paper, 3, x, -1, x + (x < 0 ? -5 : 5), -1); }
  g.save(); g.translate(0, -bounce + breathe); if (!s.calm && !s.asleep) g.rotate((s.pitch - 0.5) * 0.09 * s.ring); DRAW[shape](g, p, s); g.restore();
}
