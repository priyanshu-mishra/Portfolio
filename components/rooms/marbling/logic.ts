/**
 * The mathematics of marbling (after Aubrey Jaffer, and Lu and others, "Mathematical Marbling").
 * Every operation is an area-preserving map with a closed-form inverse, so a picture is just a list of them.
 * Bath coordinates: origin at the centre of the tray, 1 = its shorter side, y down.
 *
 * An operation is 11 numbers (unused ones are 0):
 *   drop   [0, cx, cy, radius, ink]
 *   tines  [1, ox, oy, angle, distance, spacing, count, sharpness, waveAmp, waveLength, wavePhase]
 *   swirl  [2, cx, cy, radius, turn (radians), sharpness]
 * gl.ts holds the same inverse maps in GLSL; change both together.
 */
export type Op = number[];
export type Pt = [number, number];
export const SIZE = 11;
const TAU = Math.PI * 2;

export const drop = (x: number, y: number, r: number, ink: number): Op => [0, x, y, r, ink, 0, 0, 0, 0, 0, 0];
export const tines = (ox: number, oy: number, angle: number, z: number, spacing: number, count: number, sharp: number, amp = 0, len = 0, phase = 0): Op => [1, ox, oy, angle, z, spacing, count, sharp, amp, len, phase];
export const swirl = (cx: number, cy: number, r: number, turn: number, sharp: number): Op => [2, cx, cy, r, turn, sharp, 0, 0, 0, 0, 0];

const falloff = (d: number, sharp: number) => (sharp / (d + sharp)) ** 2;

function move(op: Op, x: number, y: number, dir: 1 | -1): Pt {
  if (op[0] === 1) {
    const [, ox, oy, a, z, sp, n, sharp, amp, len, ph] = op;
    const mx = Math.cos(a), my = Math.sin(a), nx = -my, ny = mx;
    // a wavy comb is a straight one seen through a shear: shear, comb, unshear
    let w = amp ? amp * Math.sin((TAU * (x * mx + y * my)) / len + ph) : 0;
    let qx = x - nx * w, qy = y - ny * w;
    const s = (qx - ox) * nx + (qy - oy) * ny, half = (n - 1) / 2;
    const k = Math.min(n - 1, Math.max(0, Math.floor(s / sp + half + 0.5))) - half;
    const f = dir * z * falloff(Math.abs(s - k * sp), sharp);
    qx += mx * f; qy += my * f;
    w = amp ? amp * Math.sin((TAU * (qx * mx + qy * my)) / len + ph) : 0;
    return [qx + nx * w, qy + ny * w];
  }
  const [, cx, cy, r, turn, sharp] = op;
  const vx = x - cx, vy = y - cy, t = dir * turn * falloff(Math.abs(Math.hypot(vx, vy) - r), sharp);
  const c = Math.cos(t), s = Math.sin(t);
  return [cx + vx * c - vy * s, cy + vx * s + vy * c];
}

/** Where a point of ink goes when the operation happens. */
export function forward(op: Op, x: number, y: number): Pt {
  if (op[0] !== 0) return move(op, x, y, 1);
  const [, cx, cy, r] = op, vx = x - cx, vy = y - cy, d2 = Math.max(vx * vx + vy * vy, 1e-12);
  const k = Math.sqrt(1 + (r * r) / d2);
  return [cx + vx * k, cy + vy * k];
}

/** Where the ink now at a point came from; null if it is the drop's own ink. */
export function inverse(op: Op, x: number, y: number): Pt | null {
  if (op[0] !== 0) return move(op, x, y, -1);
  const [, cx, cy, r] = op, vx = x - cx, vy = y - cy, d2 = vx * vx + vy * vy;
  if (d2 <= r * r) return null;
  const k = Math.sqrt(1 - (r * r) / d2);
  return [cx + vx * k, cy + vy * k];
}

/** The same operation part of the way through: radius, distance or turn scaled by e. */
export function scaled(op: Op, e: number): Op {
  const o = op.slice();
  o[op[0] === 0 ? 3 : 4] *= e;
  return o;
}

export const MAX_HASH = 8000;
const q = (v: number) => Math.round(v * 1000);
/** Rounded to what the link keeps, so what you see is what you send. */
export const snap = (op: Op): Op => op.map((v) => q(v) / 1000 || 0);

export function encode(ops: Op[]): string {
  return ops.map((op) => {
    let n = op.length; while (n > 1 && !q(op[n - 1])) n--;
    return op.slice(0, n).map((v) => q(v).toString(36)).join(',');
  }).join(';');
}

export function decode(s: string): Op[] {
  if (!s || s.length > MAX_HASH || !/^[0-9a-z,;-]+$/.test(s)) return [];
  const out: Op[] = [];
  for (const part of s.split(';')) {
    const v = part.split(',').map((t) => parseInt(t, 36) / 1000);
    if (v.length > SIZE || v.some((x) => !Number.isFinite(x) || Math.abs(x) > 100) || ![0, 1, 2].includes(v[0])) return [];
    while (v.length < SIZE) v.push(0);
    if (v[0] === 0 && !(v[3] >= 0 && [0, 1, 2, 3, 4, 5].includes(v[4]))) return [];
    if (v[0] === 1 && !(v[5] > 0 && v[6] >= 1 && v[7] > 0 && (!v[8] || v[9] > 0))) return [];
    if (v[0] === 2 && !(v[5] > 0)) return [];
    out.push(v);
  }
  return out;
}

export const INKS = [
  { name: 'Indigo', hex: '#22396E' },
  { name: 'Madder', hex: '#A62F2A' },
  { name: 'Ochre', hex: '#CC922C' },
  { name: 'Verdigris', hex: '#2F7D6B' },
  { name: 'Lampblack', hex: '#15171C' },
  { name: 'Chalk', hex: '#F1ECDD' },
] as const;

function seeded(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

export interface Step { op: Op; ms: number; wait: number; say?: string }
export const PATTERNS = ['Nonpareil', 'Bouquet', 'Peacock'] as const;

/** A demonstration for a sheet of half-width w and half-height h: the steps as a marbler would make them. */
export function pattern(which: number, w: number, h: number, seed = 7): Step[] {
  const rand = seeded(seed + which * 101), steps: Step[] = [];
  const inks = [[0, 1, 5, 2, 4], [4, 1, 2, 5, 3], [0, 3, 5, 2, 4]][which];
  // stones: ink flicked on until the water is covered
  const count = Math.round(34 + w * h * 90);
  for (let i = 0; i < count; i++) {
    // a low-discrepancy walk, so the stones cover the whole sheet
    const x = (((i * 0.7548776662 + rand() * 0.08) % 1) * 2 - 1) * w, y = (((i * 0.5698402909 + rand() * 0.08) % 1) * 2 - 1) * h;
    steps.push({ op: drop(x, y, 0.07 + rand() * 0.09, inks[i % inks.length]), ms: 420, wait: i < 6 ? 140 : 38, say: i ? undefined : 'Stones: drops of ink, one into another.' });
  }
  const many = (sp: number, span: number) => 2 * Math.ceil(span / sp) + 3;
  const pass = (angle: number, z: number, sp: number, sharp: number, shift: number, say?: string, amp = 0, len = 0, phase = 0): Step => {
    const vertical = Math.abs(Math.sin(angle)) > 0.5;
    return { op: tines(vertical ? shift : 0, vertical ? 0 : shift, angle, z, sp, many(sp, vertical ? w + 0.5 : h + 0.5), sharp, amp, len, phase), ms: 1500, wait: 1650, say };
  };
  const rake = 0.24, H = Math.PI / 2;
  // the peacock is raked up and down; the other two side to side, so that their arches stand upright
  const first = which === 2 ? H : 0;
  steps.push({ ...pass(first, 0.34, rake, 0.045, 0, 'Gelgit: a wide rake drawn across the bath,'), wait: 1900 });
  steps.push(pass(first + Math.PI, 0.34, rake, 0.045, rake / 2, 'then back again, between the first lines.'));
  if (which === 2) {
    steps.push(pass(-H, 0.3, 0.2, 0.026, 0, 'Peacock: the rake again, swung from side to side.', 0.075, 0.34, 0));
    steps.push(pass(-H, 0.22, 0.2, 0.022, 0.1, 'A second pass, half a step across.', 0.075, 0.34, Math.PI));
    return steps.map((s) => ({ ...s, op: snap(s.op) }));
  }
  steps.push(pass(-H, 0.34, 0.085, 0.016, 0, 'Nonpareil: a fine comb drawn once, the other way.'));
  if (which === 1) {
    steps.push(pass(-H, 0.2, 0.2, 0.028, 0, 'Bouquet: a comb swung in waves, the same way.', 0.055, 0.34, 0));
    steps.push(pass(-H, 0.17, 0.2, 0.028, 0.1, 'And once more, against the first.', 0.055, 0.34, Math.PI));
  }
  return steps.map((s) => ({ ...s, op: snap(s.op) }));
}
