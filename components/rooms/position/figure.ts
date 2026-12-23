// Two jointed ink figures. Each pose is 11 joints per fighter on an 800x480 sheet (floor at y 430):
// head, chest, hips, far elbow, far hand, near elbow, near hand, far knee, far foot, near knee, near foot.
export interface Pose { a: number[]; b: number[]; order: string }
export interface Shape { d: string; fill?: string; stroke?: string; w?: number }

export const INK = '#14161C', PAPER = '#EFEBE1', BLUE = '#1F4FD8';
export const FLOOR = 430;
const n = (s: string) => s.trim().split(/[\s,]+/).map(Number);
const pose = (a: string, b: string, order = 'Bf Bl Bt Al Af At Bm Bn Am An'): Pose => ({ a: n(a), b: n(b), order });
const mirror = (s: string) => n(s).map((v, i) => (i % 2 ? v : 800 - v)).join(' ');

//           head      chest     hips      far arm              near arm             far leg              near leg
const STAND = '332,134  306,184  262,268  362,222  432,184     340,252  404,236     312,336  300,425     226,338  190,425';

export const POSES: Record<string, Pose> = {
  standing: pose(STAND, mirror(STAND), 'Al Bl Af At Bf Bt Am Bm An Bn'),
  closed: pose(
    '420,190  438,240  480,340  388,292  330,350     404,320  316,372     424,420  520,424     404,426  506,430',
    '150,396  212,404  358,398  268,346  372,292     262,372  388,318     452,300  540,350     430,322  528,378',
    'Af Bl Bf Al Bt At Am An Bm Bn'),
  open: pose(
    '462,120  470,172  506,268  424,238  396,292     438,250  412,314     544,340  556,425     462,348  474,425',
    '148,344  192,380  300,416  262,348  346,324     240,400  336,378     368,334  448,306     394,368  488,278',
    'Bf Bl Bt Al Af At Am Bm An Bn'),
  butterfly: pose(
    '408,196  440,254  514,332  390,306  318,330     388,336  330,310     486,420  590,424     446,426  556,430',
    '314,194  308,246  300,388  372,296  456,282     356,322  444,320     392,324  470,390     400,348  484,412',
    'Bf Bl Al Bt Af At Am Bm An Bn'),
  half: pose(
    '190,290  252,322  384,318     200,382  136,388     268,388  200,420     440,366  548,420     458,392  592,418',
    '164,392  228,398  368,398     286,340  356,306     232,358  300,318     452,338  534,416     458,350  420,426',
    'Bf Bl Af Al Bt At An Am Bn Bm'),
  side: pose(
    '170,306  226,334  322,338  200,388  150,418     246,400  296,424     352,424  444,428     300,426  394,430',
    '158,394  224,402  366,406  262,338  314,304     206,354  250,306     452,332  504,426     486,356  566,424',
    'Bf Al Bl Bt Bm Af At Am Bn An'),
  kob: pose(
    '290,140  300,192  336,292  262,262  236,370     346,268  386,330     268,340  214,425     330,372  420,356',
    '152,394  218,402  360,404  244,334  296,344     232,362  300,372     440,336  500,426     470,366  556,426',
    'Bf Bl Bt Al Af At Bn Am An Bm'),
  mount: pose(
    '326,188  330,240  348,350  286,306  260,380     352,318  322,372     300,418  404,424     290,424  420,428',
    '152,394  218,402  366,404  236,344  294,328     230,362  296,350     446,332  504,426     478,358  560,424',
    'Bl Bm Al Af Bf Bt At Am Bn An'),
  back: pose(
    '296,200  288,252  300,388  338,330  430,300     330,282  396,348     420,338  506,400     404,384  462,420',
    '370,230  358,282  360,388  420,340  390,292     402,362  374,318     480,330  562,424     500,374  608,424',
    'Af Al Bf Bl At Bt Bn Bm Am An'),
  turtle: pose(
    '270,258  318,282  438,318  296,338  312,398     356,336  382,394     510,424  600,424     446,420  542,430',
    '214,388  272,350  388,354  258,420  196,424     290,424  228,428     410,424  500,424     376,428  468,432',
    'Bf Bl Al Bt Bn Af At Am Bm An'),
  armbar: pose(
    '612,404  554,406  430,392  510,380  440,346     490,352  428,328     372,344  318,414     348,276  262,318',
    '208,282  250,330  232,402  300,372  350,416     330,322  452,326     290,424  194,426     260,428  166,430',
    'Bf Bl Al Bt At Af Am Bn An Bm'),
  triangle: pose(
    '624,398  562,402  450,372  524,340  424,296     504,378  420,352     462,266  352,292     352,322  436,276',
    '360,244  320,300  262,378  384,344  486,366     292,384  366,420     336,424  238,424     214,426  132,424',
    'Al Bl Bf Bt At Bn Af Am An Bm'),
  kimura: pose(
    '282,206  300,260  360,344  270,344  238,312     366,316  290,330     438,400  540,420     376,424  478,430',
    '150,402  218,404  362,406  170,420  124,426     266,330  234,306     436,336  492,426     476,362  552,424',
    'Bf Bl Al Bt Am At Af Bn Bm An'),
  americana: pose(
    '262,236  298,276  366,340  236,330  144,390     262,350  170,410     420,396  512,424     388,426  490,430',
    '222,376  276,398  386,406  206,424  138,396     230,362  310,372     452,334  510,426     486,360  566,424',
    'Bl Bn Bt Al Bm Bf At Am Af An'),
  collar: pose(
    '256,214  286,258  346,338     292,338  216,380     262,340  212,372     408,396  500,424     376,426  474,430',
    '160,394  226,400  368,404     252,340  270,300     262,352  262,306     448,332  506,426     478,358  560,424',
    'Bf Bl Bt Bn Af At Bm Am An'),
  rnc: pose(
    '302,206  296,260  312,388  392,290  356,250     372,318  406,282     432,338  516,400     420,384  476,420',
    '378,226  360,286  368,388  420,344  396,298     424,330  378,296     488,332  570,424     508,376  616,424',
    'Al Bf Bl At Bt Bn Af Bm Am An'),
  guillotine: pose(
    '316,126  312,178  292,282  352,236  330,308     392,226  356,296     336,350  346,425     256,350  222,425',
    '360,252  420,276  514,300  376,334  318,300     384,340  330,330     500,366  520,425     566,360  614,425',
    'Af Bf Bl Al Bt At Bm Am Bn An'),
};

// bones as [from joint, to joint], in an order where the parent is always placed first. 2 = hips.
const BONES = [[2, 1], [1, 0], [1, 3], [3, 4], [1, 5], [5, 6], [2, 7], [7, 8], [2, 9], [9, 10]];

/** Blend two sets of joints by rotating bones about the hips, so limbs keep their length and bodies roll. */
export function blend(p: number[], q: number[], t: number, lift = 0): number[] {
  if (t <= 0) return p;
  if (t >= 1) return q;
  const out = new Array<number>(22);
  out[4] = p[4] + (q[4] - p[4]) * t;
  out[5] = p[5] + (q[5] - p[5]) * t - Math.sin(Math.PI * t) * lift;
  for (const [i, j] of BONES) {
    const px = p[j * 2] - p[i * 2], py = p[j * 2 + 1] - p[i * 2 + 1], qx = q[j * 2] - q[i * 2], qy = q[j * 2 + 1] - q[i * 2 + 1];
    const a = Math.atan2(py, px);
    let d = Math.atan2(qy, qx) - a;
    d -= Math.PI * 2 * Math.round(d / (Math.PI * 2));
    const len = Math.hypot(px, py) * (1 - t) + Math.hypot(qx, qy) * t;
    out[j * 2] = out[i * 2] + Math.cos(a + d * t) * len;
    out[j * 2 + 1] = Math.min(FLOOR, out[i * 2 + 1] + Math.sin(a + d * t) * len);
  }
  return out;
}

const f = (v: number) => v.toFixed(1);
const dot = (x: number, y: number, r: number) => `M${f(x - r)},${f(y)}a${r},${r} 0 1 1 ${2 * r},0a${r},${r} 0 1 1 ${-2 * r},0z`;
/** A tapered limb: two circles and their outer tangents, wound the same way as dot() so unions fill solid. */
function capsule(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number): string {
  const d = Math.hypot(x2 - x1, y2 - y1);
  if (d <= Math.abs(r1 - r2)) return r1 > r2 ? dot(x1, y1, r1) : dot(x2, y2, r2);
  const a = Math.atan2(y2 - y1, x2 - x1), s = Math.acos((r1 - r2) / d);
  const at = (x: number, y: number, r: number, g: number) => `${f(x + Math.cos(g) * r)},${f(y + Math.sin(g) * r)}`;
  const big = s > Math.PI / 2 ? 0 : 1;
  return `M${at(x1, y1, r1, a + s)}A${r1},${r1} 0 ${big} 1 ${at(x1, y1, r1, a - s)}L${at(x2, y2, r2, a - s)}A${r2},${r2} 0 ${1 - big} 1 ${at(x2, y2, r2, a + s)}z`;
}

function part(j: number[], code: string): string {
  const x = (i: number) => j[i * 2], y = (i: number) => j[i * 2 + 1];
  const bone = (i: number, r1: number, k: number, r2: number) => capsule(x(i), y(i), r1, x(k), y(k), r2);
  if (code === 't') return bone(2, 29, 1, 33) + bone(1, 14, 0, 13) + dot(x(0), y(0), 27);
  if (code === 'f') return bone(1, 18, 3, 13) + bone(3, 13, 4, 9) + dot(x(4), y(4), 11);
  if (code === 'n') return bone(1, 18, 5, 13) + bone(5, 13, 6, 9) + dot(x(6), y(6), 11);
  if (code === 'l') return bone(2, 24, 7, 17) + bone(7, 16, 8, 10) + dot(x(8), y(8), 13);
  return bone(2, 24, 9, 17) + bone(9, 16, 10, 10) + dot(x(10), y(10), 13);
}

/** A band round the waist with two short tails. */
function belt(j: number[]): string {
  const hx = j[4], hy = j[5], dx = j[2] - hx, dy = j[3] - hy, l = Math.max(Math.hypot(dx, dy), 1e-4);
  const ux = dx / l, uy = dy / l, px = -uy, py = ux; // along the spine, and across it
  const cx = hx + ux * 22, cy = hy + uy * 22, P = (s: number, t: number) => `${f(cx + px * s + ux * t)},${f(cy + py * s + uy * t)}`;
  const down = py > 0 ? 1 : -1; // tails hang from the lower side
  return `M${P(-31, -7)}L${P(31, -7)}L${P(31, 7)}L${P(-31, 7)}z`
    + `M${P(20 * down, -2)}L${P(52 * down, -20)}L${P(58 * down, -10)}L${P(28 * down, 4)}z`
    + `M${P(14 * down, -4)}L${P(34 * down, -34)}L${P(44 * down, -28)}L${P(24 * down, 0)}z`;
}

/**
 * The whole drawing as a list of paths, back to front. `mine` says which joints are yours: you are solid ink,
 * the opponent is outlined, both wear a blue belt.
 */
export function figures(a: number[], b: number[], order: string, mine: 'a' | 'b'): Shape[] {
  const out: Shape[] = [];
  for (const code of order.split(' ')) {
    const who = code[0] === 'A' ? 'a' : 'b', j = who === 'a' ? a : b, d = part(j, code[1]), solid = who === mine;
    out.push(solid ? { d, stroke: PAPER, w: 7 } : { d, stroke: INK, w: 8 }, { d, fill: solid ? INK : PAPER });
    if (code[1] === 't') out.push({ d: belt(j), stroke: solid ? PAPER : INK, w: 3 }, { d: belt(j), fill: BLUE });
  }
  return out;
}
