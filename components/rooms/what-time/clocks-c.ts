/** Beads, the liar, the one-minute sort and the gear train. */
import { SLICES, TEETH, clockText, hourShown, passes, shuffled, trainRatios } from './logic';
import { RED, TAU, clamp, dot, ease, label, line, rnd, type Clock } from './kit';

/* ---------------------------------------------------------------- beads ---- */
export function beads(): Clock {
  // for each cord: where the wheel has got to, its speed, and the bead crossing over
  const cords = [0, 1, 2].map(() => ({ v: -1, turn: 0, spin: 0, t: 1 }));
  const at: number[] = [];
  return {
    name: 'The beads', hint: 'Count what has crossed to the right. Fives change colour.', bg: '#F2E3C9', ink: '#33201A', accent: RED, tick: [1900, 0.035, 'triangle', 0.4],
    draw(c, e) {
      const { W, H, dt, p } = e;
      const values = [hourShown(e.n.h, e.h12), e.n.m, e.n.s], max = [e.h12 ? 12 : 24, 60, 60], names = ['hours', 'minutes', 'seconds'];
      const span = Math.min(W / 3, 520), top = -H * 0.33, bottom = H * 0.3, len = bottom - top;
      at.length = 0;
      line(c, -span * 1.5, top - 80, span * 1.5, top - 80, 26, '#6B4A32');
      for (let k = 0; k < 3; k++) {
        const s = cords[k], x = (k - 1) * span, d = Math.min(span * 0.23, 80), sp = len / Math.max(max[k], 30), br = Math.min(sp * 0.62, 14);
        if (s.v !== values[k]) { if (s.v >= 0 && !e.still) { s.t = values[k] > s.v ? 0 : 1; s.spin += (values[k] - s.v) * 9; } s.v = values[k]; }
        s.t = e.still ? 1 : Math.min(1, s.t + dt * 2.2);
        if (e.still) { s.turn = s.v; s.spin = 0; } else { s.spin += ((s.v - s.turn) * 160 - s.spin * 11) * dt; s.turn += s.spin * dt; }
        line(c, x, top - 80, x, top, 10, '#6B4A32');
        c.strokeStyle = '#8D7A68'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - d, bottom + br); c.lineTo(x - d, top); c.arc(x, top, d, Math.PI, TAU); c.lineTo(x + d, bottom + br); c.stroke();
        dot(c, x, top, d - br - 3, '#B5804A');
        for (let i = 0; i < 6; i++) { const a = s.turn * 0.5 + (i / 6) * TAU; line(c, x, top, x + Math.cos(a) * (d - br - 9), top + Math.sin(a) * (d - br - 9), 8, '#6B4A32'); }
        dot(c, x, top, 12, '#33201A');
        const colour = (i: number) => (Math.floor(i / 5) % 2 ? '#2F6F5E' : RED);
        const bead = (bx: number, by: number, i: number) => {
          const near = p.over ? Math.hypot(bx - p.x, by - p.y) : 99;
          const push = near < 46 ? (46 - near) * 0.35 * (bx < p.x ? -1 : 1) : 0;
          dot(c, bx + push, by, br, colour(i)); dot(c, bx + push - br * 0.3, by - br * 0.3, br * 0.28, 'rgba(255,255,255,.5)');
          at.push(bx + push, by);
        };
        for (let i = 0; i < max[k] - s.v; i++) bead(x - d, bottom - i * sp, max[k] - 1 - i);
        const moving = s.t < 1 && s.v > 0;
        for (let i = 0; i < s.v - (moving ? 1 : 0); i++) bead(x + d, bottom - i * sp, i);
        if (moving) {
          const q = s.t, i = s.v - 1;
          if (q < 0.5) { const a = Math.PI + (q / 0.5) * Math.PI; bead(x + Math.cos(a) * d, top + Math.sin(a) * d, i); }
          else { const f = (q - 0.5) / 0.5, land = bottom - i * sp; bead(x + d, top + (land - top) * f * f, i); }
        }
        // the weight at the foot carries the count, swinging a little after each bead
        const sw = e.still ? 0 : Math.sin(e.t * 5 + k) * Math.max(0, 1 - s.t) * 0.12;
        c.save(); c.translate(x, bottom + br + 8); c.rotate(sw);
        c.fillStyle = '#33201A'; c.beginPath(); c.moveTo(-d - 8, 0); c.lineTo(d + 8, 0); c.lineTo(d * 0.85, 92); c.lineTo(-d * 0.85, 92); c.fill();
        label(c, String(s.v).padStart(2, '0'), 0, 48, 62, e.mono, '#F2E3C9', 700);
        c.restore();
        label(c, names[k], x, bottom + br + 134, 36, e.font, '#33201A', 600);
      }
    },
    parts: () => at.slice(),
  };
}

/* ----------------------------------------------------------------- liar ---- */
export function liar(): Clock {
  let hAng = 0, mAng = 0, hv = 0, mv = 0, fake = { h: 3, m: 40 }, change = 0, looked = false, caught = 0, eye = { x: 0, y: 0 }, R = 330, shake = 0;
  const jokes = ['Caught me.', 'I was only joking.', 'Fine. Here.', 'You again.', 'I never moved.'];
  return {
    name: 'The liar', hint: 'It lies unless you look at it. Point at it, or hold it.', bg: '#4B2A63', ink: '#FFEFD9', accent: '#FFCB47', tick: [640, 0.08, 'sawtooth', 0.1],
    draw(c, e) {
      const { W, H, dt, p } = e; R = Math.min(W, H) * 0.3;
      const truth = e.still || p.over || p.down || p.seen < 2.2;
      if (truth && !looked) { caught++; shake = 1; }
      looked = truth;
      change -= dt;
      if (!truth && change <= 0) { fake = { h: Math.floor(rnd(0, 24)), m: Math.floor(rnd(0, 60)) }; if (Math.abs(fake.h * 60 + fake.m - e.n.h * 60 - e.n.m) < 90) fake.h = (fake.h + 5) % 24; change = rnd(1.3, 2.6); }
      const h = truth ? e.n.h : fake.h, m = truth ? e.n.m + (e.n.s + e.n.f) / 60 : fake.m;
      const wantH = (((h % 12) + m / 60) / 12) * TAU, wantM = (m / 60) * TAU;
      const near = (a: number, b: number) => ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      if (e.still) { hAng = wantH; mAng = wantM; }
      else {
        hv += (near(hAng, wantH) * 260 - hv * 17) * dt; mv += (near(mAng, wantM) * 300 - mv * 15) * dt;
        hAng += hv * dt; mAng += mv * dt;
      }
      shake = Math.max(0, shake - dt * 2.5);
      const cy = -Math.min(W, H) * 0.02;
      c.save(); c.translate(Math.sin(shake * 40) * shake * 22, cy);
      dot(c, 0, 0, R * 1.18, '#FFCB47'); dot(c, 0, 0, R * 1.06, '#FFEFD9');
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; label(c, String(i || 12), Math.sin(a) * R * 0.87, -Math.cos(a) * R * 0.87, R * 0.13, e.font, '#4B2A63', 800); }
      // eyes follow you; unwatched, they drift off and look innocent
      const tx = truth && p.over ? clamp(p.x / 400, -1, 1) : Math.sin(e.t * 0.7), ty = truth && p.over ? clamp((p.y - cy) / 400, -1, 1) : -0.8;
      eye = { x: eye.x + (tx - eye.x) * ease(dt, 14), y: eye.y + (ty - eye.y) * ease(dt, 14) };
      for (const s of [-1, 1]) { dot(c, s * R * 0.26, -R * 0.3, R * 0.18, '#fff'); dot(c, s * R * 0.26 + eye.x * R * 0.08, -R * 0.3 + eye.y * R * 0.08, R * 0.08, '#24102F'); }
      c.strokeStyle = '#4B2A63'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath();
      if (truth) { c.moveTo(-R * 0.22, R * 0.45); c.lineTo(R * 0.22, R * 0.45); } else c.arc(0, R * 0.32, R * 0.25, 0.4, Math.PI - 0.4);
      c.stroke();
      line(c, 0, 0, Math.sin(hAng) * R * 0.48, -Math.cos(hAng) * R * 0.48, R * 0.09, '#24102F');
      line(c, 0, 0, Math.sin(mAng) * R * 0.74, -Math.cos(mAng) * R * 0.74, R * 0.05, RED);
      dot(c, 0, 0, R * 0.07, '#24102F');
      c.restore();
      const honest = caught > 7;
      const head = truth ? (honest ? 'All right, you win.' : jokes[caught % jokes.length]) : 'I am lying.';
      const fit = (text: string, y: number, size: number, fill: string, weight: number) => {
        c.font = `${weight} ${size}px ${e.font}`;
        const s = Math.min(size, (size * W * 0.92) / c.measureText(text).width);
        label(c, text, 0, y, s, e.font, fill, weight);
      };
      fit(head, cy - R * 1.18 - 62, 76, '#FFEFD9', 800);
      fit(truth ? `It is ${clockText(e.n, e.h12)}.` : 'Look at me and I will stop.', cy + R * 1.18 + 62, 52, '#FFCB47', 600);
    },
    parts: () => Array.from({ length: 180 }, (_, i) => [Math.cos((i / 90) * TAU) * R * (i < 90 ? 1.12 : 0.62), Math.sin((i / 90) * TAU) * R * (i < 90 ? 1.12 : 0.62)]).flat(),
  };
}

/* ----------------------------------------------------------------- sort ---- */
export function sorter(): Clock {
  let pic: HTMLCanvasElement | null = null, key = '', shownMinute = -1, perm: number[] = [], k = -1;
  const x = new Float32Array(SLICES), lift = new Float32Array(SLICES);
  let ww = 960;
  return {
    name: 'The one-minute sort', hint: 'Press and hold to peek at the answer.', bg: '#101820', ink: '#EAF2EF', accent: '#FF7A45', tick: [3200, 0.025, 'sine', 0.5],
    draw(c, e) {
      const { W, H, dt, p } = e;
      // the last minute's picture stays up, finished, for a moment before the next shuffle
      const holding = e.n.s === 0 && e.n.f < 0.9 && shownMinute === e.n.minute - 1;
      if (!holding && shownMinute !== e.n.minute) { shownMinute = e.n.minute; perm = []; }
      const ms = shownMinute * 60000, d = new Date(ms), text = clockText({ ...e.n, h: d.getHours(), m: d.getMinutes() }, e.h12).replace(/ [ap]m/, '');
      const want = `${text}|${e.font}`;
      if (!pic) pic = document.createElement('canvas');
      if (want !== key) {
        key = want;
        pic.width = 976; pic.height = 420;
        const g = pic.getContext('2d')!;
        g.font = `800 370px ${e.font}`;
        const wide = Math.min(1, 940 / g.measureText(text).width);
        g.fillStyle = '#EAF2EF'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.translate(488, 214); g.scale(wide, 1); g.fillText(text, 0, 0);
      }
      const fresh = !perm.length;
      if (fresh) { perm = shuffled(shownMinute); k = -1; }
      const done = holding ? 60 : e.still || (p.down && p.over) ? 60 : e.n.s;
      if (done !== k || fresh) k = done;
      const order = passes(perm, k);
      ww = Math.min(W * 0.95, 1500);
      const sw = ww / SLICES, hh = Math.min(ww * (420 / 976), H * 0.4), top = -hh * 0.82, base = top + hh + Math.min(H * 0.26, 300);
      for (let pos = 0; pos < SLICES; pos++) {
        const id = order[pos], tx = -ww / 2 + pos * sw;
        const dist = Math.abs(x[id] - tx);
        x[id] = e.still || (fresh && !shownMinute) ? tx : x[id] + (tx - x[id]) * ease(dt, 10);
        lift[id] += (Math.min(70, dist * 0.5) - lift[id]) * (e.still ? 1 : ease(dt, 16));
      }
      for (let id = 0; id < SLICES; id++) {
        const home = Math.abs(x[id] - (-ww / 2 + id * sw)) < 1;
        c.drawImage(pic, id * 16, 0, 16, 420, x[id], top - lift[id], sw + 0.6, hh);
        const bh = ((id + 1) / SLICES) * (base - top - hh - 30);
        c.fillStyle = home && id < k + (k >= 60 ? 1 : 0) ? '#FF7A45' : '#5C7A88';
        c.fillRect(x[id] + 1.5, base - bh - lift[id] * 0.4, sw - 3, bh);
      }
      // the pass in hand
      if (k < 60) { const px = -ww / 2 + k * sw + sw / 2; c.fillStyle = '#FF7A45'; c.beginPath(); c.moveTo(px, base + 12); c.lineTo(px - 14, base + 40); c.lineTo(px + 14, base + 40); c.fill(); }
      line(c, -ww / 2, base + 4, ww / 2, base + 4, 3, '#32424D');
      label(c, k >= 60 ? `${text}, all in order` : `${text}, ${k} of 60 in place`, 0, base + 90, Math.min(58, W * 0.05), e.mono, '#EAF2EF', 500);
    },
    parts: () => Array.from({ length: SLICES * 4 }, (_, i) => [-ww / 2 + ((i % SLICES) + 0.5) * (ww / SLICES), -180 + Math.floor(i / SLICES) * 100]).flat(),
  };
}

/* ---------------------------------------------------------------- gears ---- */
interface Gear { n: number; r: number; x: number; y: number; ratio: number; phase: number; fill: string; hole: number }

/** Where the gear's teeth must start so that they fall into the other's gaps. */
function mesh(a: Gear, b: Gear, dir: number) {
  const pa = TAU / a.n, fa = ((((dir - a.phase) / pa) % 1) + 1) % 1;
  b.phase = dir + Math.PI - ((0.5 - fa) * TAU) / b.n;
}

export function gears(): Clock {
  const r = trainRatios(), q = ([n, d]: [number, number]) => n / d;
  const m1 = 6, m2 = 7, m3 = 10, m4 = (m3 * (TEETH.cannon + TEETH.motion)) / (TEETH.motionPinion + TEETH.hour);
  const gear = (n: number, m: number, x: number, y: number, ratio: number, fill: string): Gear => ({ n, r: (n * m) / 2, x, y, ratio, phase: 0, fill, hole: m });
  const at = (from: Gear, dist: number, deg: number): [number, number] => [from.x + Math.cos((deg * Math.PI) / 180) * dist, from.y + Math.sin((deg * Math.PI) / 180) * dist];
  const centre = gear(TEETH.centre, m2, 0, 0, 1, '#B98A3D');
  const bAt = at(centre, ((TEETH.thirdPinion + TEETH.centre) * m2) / 2, -148);
  const thirdPinion = gear(TEETH.thirdPinion, m2, ...bAt, q(r.third), '#E7C77A'), third = gear(TEETH.third, m1, ...bAt, q(r.third), '#9C6B30');
  const secPinion = gear(TEETH.seconds, m1, ...at(third, ((TEETH.third + TEETH.seconds) * m1) / 2, -52), q(r.seconds), '#E7C77A');
  const cannon = gear(TEETH.cannon, m3, 0, 0, 1, '#E7C77A');
  const fAt = at(centre, ((TEETH.cannon + TEETH.motion) * m3) / 2, 38);
  const motion = gear(TEETH.motion, m3, ...fAt, q(r.motion), '#8F5B2C'), motionPinion = gear(TEETH.motionPinion, m4, ...fAt, q(r.motion), '#E7C77A');
  const hour = gear(TEETH.hour, m4, 0, 0, q(r.hour), '#D4A04E');
  mesh(centre, thirdPinion, -148 * (Math.PI / 180)); mesh(third, secPinion, -52 * (Math.PI / 180));
  mesh(cannon, motion, 38 * (Math.PI / 180)); mesh(motionPinion, hour, Math.atan2(-fAt[1], -fAt[0]));
  const order = [centre, third, motion, hour, thirdPinion, secPinion, motionPinion, cannon];
  let turns = 0, spin = 0, held: Gear | null = null;

  const draw1 = (c: CanvasRenderingContext2D, g: Gear, a: number, alpha: number) => {
    c.save(); c.translate(g.x, g.y); c.rotate(a + g.phase);
    const tip = g.r + g.hole * 0.9, root = g.r - g.hole * 1.05, p = TAU / g.n;
    c.globalAlpha = alpha; c.fillStyle = g.fill; c.beginPath();
    for (let i = 0; i < g.n; i++) {
      const t = i * p;
      c.lineTo(Math.cos(t - p * 0.3) * root, Math.sin(t - p * 0.3) * root);
      c.lineTo(Math.cos(t - p * 0.14) * tip, Math.sin(t - p * 0.14) * tip);
      c.lineTo(Math.cos(t + p * 0.14) * tip, Math.sin(t + p * 0.14) * tip);
      c.lineTo(Math.cos(t + p * 0.3) * root, Math.sin(t + p * 0.3) * root);
    }
    c.closePath();
    if (g.r > 90) {
      // spokes: cut five windows out of a large wheel
      for (let i = 0; i < 5; i++) {
        const a0 = (i / 5) * TAU + 0.14, a1 = ((i + 1) / 5) * TAU - 0.14, o = g.r * 0.78, inr = g.r * 0.26;
        c.moveTo(Math.cos(a0) * o, Math.sin(a0) * o); c.arc(0, 0, o, a0, a1); c.arc(0, 0, inr, a1, a0, true); c.closePath();
      }
    }
    c.fill('evenodd');
    c.lineWidth = 3; c.strokeStyle = 'rgba(30,16,4,.55)'; c.stroke();
    c.globalAlpha = 1;
    dot(c, 0, 0, Math.min(16, g.r * 0.3), '#2A1B0C');
    c.restore();
  };
  return {
    name: 'The gear train', hint: 'Grab any wheel and turn it. Let go and it catches up.', bg: '#17343A', ink: '#F5E6C4', accent: '#E7C77A', tick: [2100, 0.03, 'square', 0.8],
    draw(c, e) {
      const d = new Date(e.n.ms), want = d.getHours() + d.getMinutes() / 60 + (d.getSeconds() + d.getMilliseconds() / 1000) / 3600;
      if (!e.p.down) held = null;
      // the train is stiff but sprung, with a little of the clunk of an escapement
      const near = ((((want - turns + 6) % 12) + 12) % 12) - 6;
      if (e.still || held || Math.abs(near) > 0.02) turns += e.still || held ? near : near * ease(e.dt, 10);
      else { spin += (near * 900 - spin * 22) * e.dt; turns += spin * e.dt; }
      c.save(); c.translate(0, 0);
      // numbered ring behind the wheels, read by the two long hands
      c.strokeStyle = 'rgba(245,230,196,.35)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 440, 0, TAU); c.stroke();
      for (const g of order) draw1(c, g, turns * g.ratio * TAU, g === hour ? 0.88 : 1);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; dot(c, Math.sin(a) * 405, -Math.cos(a) * 405, 32, '#F5E6C4'); label(c, String(i || 12), Math.sin(a) * 405, -Math.cos(a) * 405 + 2, 34, e.font, '#17343A', 800); }
      const hand = (g: { x: number; y: number }, a: number, len: number, w: number, fill: string) => {
        line(c, g.x + 4, g.y + 8, g.x + Math.sin(a) * len + 4, g.y - Math.cos(a) * len + 8, w, 'rgba(0,0,0,.3)');
        line(c, g.x - Math.sin(a) * len * 0.14, g.y + Math.cos(a) * len * 0.14, g.x + Math.sin(a) * len, g.y - Math.cos(a) * len, w, fill);
        dot(c, g.x, g.y, w * 0.8, fill);
      };
      hand(secPinion, turns * 60 * TAU, 120, 6, '#FF6B3D');
      hand(centre, (turns / 12) * TAU, 270, 30, '#FBF4E2');
      hand(centre, turns * TAU, 364, 16, '#FBF4E2');
      dot(c, 0, 0, 9, '#C93A14');
      c.restore();
      label(c, clockText(e.n, e.h12), 0, Math.min(e.H / 2 - 30, 560), 44, e.mono, '#F5E6C4', 500);
      label(c, '8 : 60, 8 : 64, 12 : 36, 10 : 40', 0, Math.max(-e.H / 2 + 40, -540), 24, e.mono, '#9DBFB6', 500);
    },
    press(x, y) {
      let g: Gear | null = null;
      for (const o of order) if (Math.hypot(x - o.x, y - o.y) < o.r + 30 && (!g || o.r < g.r)) g = o;
      if (!g) return null;
      held = g;
      const grabbed = g;
      let last = Math.atan2(y - g.y, x - g.x);
      return (nx, ny) => {
        const a = Math.atan2(ny - grabbed.y, nx - grabbed.x), da = ((((a - last + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        last = a;
        return (da / TAU / grabbed.ratio) * 3600000;
      };
    },
    parts: () => order.flatMap((g) => Array.from({ length: 30 }, (_, i) => [g.x + Math.cos((i / 30) * TAU) * g.r, g.y + Math.sin((i / 30) * TAU) * g.r]).flat()),
  };
}
