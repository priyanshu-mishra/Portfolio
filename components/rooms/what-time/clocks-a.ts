/** Crowd, sand, the twenty-four dials and the tide. */
import { DIAL, digits, hourShown } from './logic';
import { DARK, MINT, RED, TAU, blocks, clamp, disc, dot, ease, label, line, rnd, type Clock } from './kit';

/* ---------------------------------------------------------------- crowd ---- */
const COATS = ['#0C2A20', '#C93A14', '#2F6F8F', '#E0A526', '#7B4B94', '#3F7D4E', '#8A4B2A'];
const SKIN = ['#F2C9A0', '#C98F65', '#8D5A3B', '#5E3A26'];
interface Person { x: number; y: number; vx: number; vy: number; tx: number; ty: number; ox: number; oy: number; coat: number; skin: number; pace: number; phase: number; job: boolean }

export function crowd(): Clock {
  const folk: Person[] = [];
  const PER = 5, OFF = [[-0.24, -0.22], [0.24, -0.24], [0, 0.02], [-0.22, 0.25], [0.25, 0.22]];
  let key = '', u = 40, born = 0;
  const make = (W: number, H: number, i: number): Person => {
    const side = i % 4, a = rnd(-0.5, 0.5);
    const x = side < 2 ? (side ? 0.62 : -0.62) * W : a * W, y = side < 2 ? a * H : (side === 2 ? -0.62 : 0.62) * H;
    return { x, y, vx: 0, vy: 0, tx: x, ty: y, ox: rnd(-0.07, 0.07), oy: rnd(-0.07, 0.07), coat: i % 7, skin: (i * 3) % 4, pace: rnd(0.75, 1.3), phase: rnd(0, TAU), job: false };
  };
  return {
    name: 'The crowd', hint: 'Walk your pointer through them.', bg: '#D9EFE3', ink: DARK, accent: RED, tick: [180, 0.07, 'triangle', 0.6],
    draw(c, e) {
      const { W, H, dt, p, t } = e, text = digits(e.n.h, e.n.m, e.h12), k = `${text}|${Math.round(W)}|${Math.round(H)}`;
      born += dt;
      if (k !== key) {
        key = k;
        const b = blocks(text, W, H); u = b.u;
        const spots: [number, number][] = [];
        for (const o of OFF.slice(0, PER)) for (const [x, y] of b.pts) spots.push([x + o[0] * u, y + o[1] * u]);
        while (folk.length < spots.length + 34) folk.push(make(W, H, folk.length));
        // whoever is nearest takes the place, so walks are short and do not all cross
        const free = new Set(folk);
        for (const f of folk) f.job = false;
        for (const [x, y] of spots) {
          let best: Person | null = null, bd = Infinity;
          for (const f of free) { const d = (f.x - x) ** 2 + (f.y - y) ** 2; if (d < bd) { bd = d; best = f; } }
          if (!best) break;
          free.delete(best); best.tx = x + best.ox * u; best.ty = y + best.oy * u; best.job = true;
        }
      }
      const wave = e.n.m % 5 === 0 && e.n.s >= 3 && e.n.s < 9 ? (e.n.s + e.n.f - 3) / 6 : -1;
      const scare = Math.max(110, u * 2.4);
      let loose = 0;
      const loiterers = folk.reduce((a, f) => a + (f.job ? 0 : 1), 0) || 1;
      for (const f of folk) {
        let tx = f.tx, ty = f.ty;
        if (!f.job) {
          // the rest stroll round the edge of the square
          const a = (loose++ / loiterers) * TAU + t * 0.05 * f.pace;
          const cx = Math.cos(a), cy = Math.sin(a), m = Math.max(Math.abs(cx), Math.abs(cy));
          tx = (cx / m) * (W * 0.46) + f.ox * 300; ty = (cy / m) * (H * 0.43) + f.oy * 300;
        }
        if (e.still) { f.x = tx; f.y = ty; f.vx = f.vy = 0; continue; }
        let dx = tx - f.x, dy = ty - f.y;
        const d = Math.hypot(dx, dy), v = Math.min(330 * f.pace, d * 3.2);
        dx *= v / Math.max(d, 1e-4); dy *= v / Math.max(d, 1e-4);
        const px = f.x - p.x, py = f.y - p.y, pd = Math.hypot(px, py);
        if (p.over && pd < scare) { const s = (1 - pd / scare) * 1500; dx += (px / Math.max(pd, 1e-4)) * s; dy += (py / Math.max(pd, 1e-4)) * s; }
        const q = ease(dt, born < 1.5 ? 4 : 9);
        f.vx += (dx - f.vx) * q; f.vy += (dy - f.vy) * q;
        f.x += f.vx * dt; f.y += f.vy * dt;
        f.phase += Math.hypot(f.vx, f.vy) * dt * 0.09;
      }
      const s = Math.max(u * 0.19, 2.3 / e.px);
      const hop = (f: Person) => (wave >= 0 ? Math.max(0, Math.sin(clamp((wave * 1.6 - (f.x / W + 0.5)) * 4) * Math.PI)) * u * 0.55 : 0);
      c.fillStyle = 'rgba(12,42,32,.16)'; c.beginPath();
      for (const f of folk) disc(c, f.x + s * 0.5, f.y + s * 0.7, s);
      c.fill();
      // feet, then shoulders turned the way they walk, then heads
      c.fillStyle = DARK; c.beginPath();
      for (const f of folk) {
        const sp = Math.hypot(f.vx, f.vy);
        if (sp < 25) continue;
        const nx = f.vx / sp, ny = f.vy / sp, step = Math.sin(f.phase) * s * 0.9;
        disc(c, f.x - ny * s * 0.4 + nx * step, f.y + nx * s * 0.4 + ny * step - hop(f), s * 0.34);
        disc(c, f.x + ny * s * 0.4 - nx * step, f.y - nx * s * 0.4 - ny * step - hop(f), s * 0.34);
      }
      c.fill();
      for (let coat = 0; coat < COATS.length; coat++) {
        c.fillStyle = COATS[coat]; c.beginPath();
        for (const f of folk) {
          if (f.coat !== coat) continue;
          const a = Math.hypot(f.vx, f.vy) > 25 ? Math.atan2(f.vy, f.vx) + Math.PI / 2 : Math.sin(t * 0.7 + f.phase) * 0.25;
          const y = f.y - hop(f);
          c.moveTo(f.x + Math.cos(a) * s * 1.12, y + Math.sin(a) * s * 1.12);
          c.ellipse(f.x, y, s * 1.12, s * 0.72, a, 0, TAU);
        }
        c.fill();
      }
      for (let k2 = 0; k2 < SKIN.length; k2++) {
        c.fillStyle = SKIN[k2]; c.beginPath();
        for (const f of folk) if (f.skin === k2) disc(c, f.x, f.y - hop(f), s * 0.52);
        c.fill();
      }
      // one of them has a red hat and a bicycle bell and counts the seconds round the square
      const a = ((e.n.s + e.n.f) / 60) * TAU - Math.PI / 2, m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const rx = (Math.cos(a) / m) * W * 0.485, ry = (Math.sin(a) / m) * H * 0.465;
      dot(c, rx, ry, s * 1.7, DARK); dot(c, rx, ry, s * 1.25, RED); dot(c, rx, ry, s * 0.5, '#fff');
      label(c, String(e.n.s).padStart(2, '0'), rx * 0.9, ry * 0.93, 30, e.mono, DARK);
    },
    parts: () => folk.filter((f) => f.job).flatMap((f) => [f.x, f.y]),
  };
}

/* ----------------------------------------------------------------- sand ---- */
const SANDS = ['#E8B45C', '#D99A3E', '#F4CE86'];
interface Grain { x: number; y: number; vx: number; vy: number; tx: number; ty: number; wait: number; shade: number; swept: boolean }

export function sand(): Clock {
  let grains: Grain[] = [], key = '', box = '', u = 40, broom = 2, secs: Grain[] = [], settled = 0;
  return {
    name: 'The sand', hint: 'Brush it away. It comes back.', bg: '#1F3B57', ink: '#FFF3DA', accent: '#F4CE86', tick: [2600, 0.05, 'sine', 0.9],
    draw(c, e) {
      const { W, H, dt, p } = e, text = digits(e.n.h, e.n.m, e.h12), size = `${Math.round(W)}|${Math.round(H)}`, floor = H * 0.41;
      settled += dt;
      const newSize = size !== box;
      if (text + size !== key) {
        const sweep = !e.still && !newSize && key !== '' && settled > 1.5;
        key = text + size; box = size; settled = 0;
        const b = blocks(text, W, H); u = b.u;
        if (sweep) { broom = 0; for (const g of grains) g.swept = true; for (const g of secs) g.swept = true; }
        else grains = [];
        secs = [];
        const lo = Math.max(...b.pts.map((q) => q[1]), 0);
        for (const [cx, cy] of b.pts) for (let i = 0; i < 16; i++) {
          const tx = cx + ((i % 4) - 1.5) * u * 0.235 + rnd(-1, 1) * u * 0.085, ty = cy + (Math.floor(i / 4) - 1.5) * u * 0.235 + rnd(-1, 1) * u * 0.06;
          grains.push({ x: tx + rnd(-4, 4), y: e.still ? ty : -H / 2 - rnd(20, 90), vx: 0, vy: 0, tx, ty, wait: (sweep ? 0.75 : 0.02) + ((lo - ty) / H) * 1.4 + rnd(0, 0.25), shade: i % 3, swept: false });
        }
      }
      while (secs.filter((g) => !g.swept).length < e.n.s) {
        const i = secs.filter((g) => !g.swept).length, tx = ((i - 29.5) / 62) * W * 0.9 + Math.floor(i / 10) * W * 0.004;
        const fresh = i < e.n.s - 1 || e.still;
        secs.push({ x: tx, y: fresh ? floor : -H / 2, vx: 0, vy: 0, tx, ty: floor, wait: 0, shade: i % 10 === 9 ? 3 : 2, swept: false });
      }
      if (broom < 1.6) broom += dt * 1.25;
      const bx = -W / 2 - 60 + broom * (W + 120);
      const brush = Math.max(60, u * 1.2);
      const move = (g: Grain) => {
        if (e.still) { g.x = g.tx; g.y = g.ty; return; }
        if (g.swept) {
          if (g.x < bx) { g.x = bx + rnd(0, 12); g.vx = 900; g.vy = Math.min(g.vy, rnd(-260, 60)); }
          if (g.vx) { g.vy += 1900 * dt; g.x += g.vx * dt; g.y += g.vy * dt; if (g.y > H * 0.47) { g.y = H * 0.47; g.vy *= -0.25; } }
          return;
        }
        if (g.wait > 0) { g.wait -= dt; return; }
        const dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy);
        if (p.over && d < brush) { g.vx += (dx / Math.max(d, 1e-4)) * 90 * (1 - d / brush) * 60 * dt; g.vy -= 40 * (1 - d / brush); g.wait = 0; }
        if (g.y < g.ty - 0.5 || g.vy < -20) { g.vy += 2600 * dt; g.y += g.vy * dt; if (g.y >= g.ty) { g.y = g.ty; g.vy = g.vy > 260 ? -g.vy * 0.18 : 0; } }
        else { g.y += (g.ty - g.y) * ease(dt, 8); g.vy = 0; }
        g.vx *= Math.exp(-dt * 5); g.x += g.vx * dt;
        if (Math.abs(g.y - g.ty) < 2) g.x += (g.tx - g.x) * ease(dt, 5);
      };
      for (const g of grains) move(g);
      for (const g of secs) move(g);
      if (broom > 1.55) { grains = grains.filter((g) => !g.swept); secs = secs.filter((g) => !g.swept); }
      line(c, -W * 0.47, floor + 14, W * 0.47, floor + 14, 6, '#0F2438');
      const s = Math.max(u * 0.125, 1.3 / e.px);
      for (let k = 0; k < 3; k++) {
        c.fillStyle = SANDS[k]; c.beginPath();
        for (const g of grains) if (g.shade === k) disc(c, g.x, g.y, s * (1 + k * 0.14));
        c.fill();
      }
      for (const g of secs) dot(c, g.x, g.y, g.shade === 3 ? 9 : 6.5, g.shade === 3 ? '#FF7A4D' : '#F4CE86');
      if (broom < 1.4) {
        c.save(); c.translate(bx, 0);
        line(c, -10, -H * 0.3, 90, -H * 0.55, 20, '#8A5A2B');
        c.fillStyle = RED; c.fillRect(-34, -H * 0.33, 56, 34);
        for (let i = 0; i < 40; i++) line(c, -30 + (i % 4) * 14, -H * 0.3 + Math.floor(i / 4) * 4, -18 + (i % 4) * 14 + Math.sin(i * 7) * 8, H * 0.43, 3, i % 2 ? '#F4CE86' : '#C9923C');
        c.restore();
      }
      label(c, `${e.n.s} second${e.n.s === 1 ? '' : 's'}`, 0, floor + 52, 30, e.mono, '#FFF3DA', 500);
    },
    parts: () => grains.filter((g) => !g.swept).flatMap((g) => [g.x, g.y]),
  };
}

/* ------------------------------------------------- twenty-four clocks ---- */
export function dials(): Clock {
  const hand = Array.from({ length: 48 }, () => 225);
  const at: number[] = [];
  return {
    name: 'Twenty-four clocks', hint: 'Point at them and every hand turns to look.', bg: DARK, ink: MINT, accent: MINT, tick: [1500, 0.04, 'square', 0.2],
    draw(c, e) {
      const { W, H, dt, p, t } = e, text = digits(e.n.h, e.n.m, e.h12), row = W / H >= 1;
      const cols = row ? 8 : 4, r = row ? Math.min((W * 0.94) / 17, (H * 0.66) / 6) : Math.min((W * 0.9) / 8.4, (H * 0.7) / 12.6);
      const dance = !e.still && e.n.s >= 30 && e.n.s < 34, looking = p.over;
      for (let d = 0; d < 4; d++) for (let i = 0; i < 6; i++) {
        const col = i % 2, ry = Math.floor(i / 2), idx = d * 6 + i;
        const gx = row ? d * 2 + col : (d % 2) * 2 + col, gy = row ? ry : (d > 1 ? 3 : 0) + ry;
        const x = (gx - (cols - 1) / 2) * r * 2 + (row ? (d > 1 ? r * 0.5 : -r * 0.5) : 0), y = row ? (gy - 1) * r * 2 : (gy - 2.5) * r * 2 + (d > 1 ? r * 0.4 : -r * 0.4);
        at[idx * 2] = x; at[idx * 2 + 1] = y;
        const pose = DIAL[text[d]][i];
        for (let k = 0; k < 2; k++) {
          let want = pose[k] as number, short = false;
          if (looking && Math.hypot(x - p.x, y - p.y) < r * 3.6) { want = (Math.atan2(p.x - x, y - p.y) * 180) / Math.PI + k * 6; short = true; }
          else if (dance) want = (t * 110 + gx * 26 + gy * 40 + k * 180) % 360;
          const j = idx * 2 + k;
          let diff = (((want - hand[j]) % 360) + 360) % 360;
          if (short && diff > 180) diff -= 360;
          if (e.still) hand[j] = want;
          else hand[j] += short ? diff * ease(dt, 16) : diff > 358 ? diff - 360 : Math.min(diff, Math.max(dt * diff * 4.5, dt * 60));
        }
        dot(c, x, y, r * 0.95, '#F3FAF6');
        const rest = pose[0] === 225 && !dance;
        for (let k = 0; k < 2; k++) {
          const a = ((hand[idx * 2 + k] - 90) * Math.PI) / 180;
          line(c, x, y, x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, Math.max(r * 0.17, 2.4 / e.px), rest ? '#A9C8B9' : DARK);
        }
        dot(c, x, y, r * 0.1, RED);
      }
      // a single red bead runs along the foot for the seconds
      const bw = r * cols * 1.8, by = row ? r * 3.55 : r * 7;
      line(c, -bw / 2, by, bw / 2, by, 4, '#2F5646');
      dot(c, -bw / 2 + bw * ((e.n.s + e.n.f) / 60), by, 13, RED);
    },
    parts: () => at.slice(),
  };
}

/* ----------------------------------------------------------------- tide ---- */
export function tide(): Clock {
  const N = 48, y = new Float32Array(N), v = new Float32Array(N);
  const drops: number[] = [];
  let level: number | null = null, last = -1, box = { W: 1000, H: 1000 }, moon = 0, leap = 9;
  return {
    name: 'The tide', hint: 'Splash the water. Low tide shows what is down there.', bg: '#123A4A', ink: '#EAF7F0', accent: '#8FD3C1', tick: [520, 0.18, 'sine', 0],
    draw(c, e) {
      const { W, H, dt, p, t } = e; box = { W, H };
      const day = e.n.h >= 6 && e.n.h < 18;
      const sky = c.createLinearGradient(0, -H / 2, 0, H * 0.2);
      sky.addColorStop(0, day ? '#5FA8C4' : '#0B1F33'); sky.addColorStop(1, day ? '#CFE9DC' : '#1D4A57');
      c.fillStyle = sky; c.fillRect(-W / 2, -H / 2, W, H);
      const bed = H * 0.4, top = -H * 0.06, mins = e.n.m + (e.n.s + e.n.f) / 60, want = bed - (mins / 60) * (bed - top);
      level = level === null || e.still ? want : level + (want - level) * ease(dt, 3);
      const span = e.h12 ? 12 : 24, hour = e.h12 ? e.n.h % 12 : e.n.h, R = Math.min(W * 0.42, 620), cy = -H * 0.08, rise = Math.min(R, H * 0.3);
      const pos = (i: number): [number, number] => { const a = Math.PI * (1 - (i + 0.5) / span); return [Math.cos(a) * R, cy - Math.sin(a) * rise]; };
      for (let i = 0; i < span; i++) { const [x, yy] = pos(i); label(c, String(e.h12 && i === 0 ? 12 : i), x, yy, i === hour ? 0.1 : 24, e.mono, day ? '#0B2A38' : '#BFE3D0', 500); }
      moon = e.still ? hour : moon + (hour - moon) * ease(dt, 5);
      const [mx, my] = pos(moon);
      dot(c, mx, my, 56, '#FFF4CF'); c.fillStyle = 'rgba(190,170,120,.35)'; c.beginPath(); disc(c, mx - 22, my - 18, 10); disc(c, mx + 20, my + 22, 7); c.fill();
      label(c, String(hourShown(e.n.h, e.h12)), mx, my + 3, 56, e.mono, '#2A2410');
      // the sea floor
      c.fillStyle = '#B9925A'; c.beginPath(); c.moveTo(-W / 2, H / 2);
      for (let i = 0; i <= 12; i++) c.lineTo(-W / 2 + (W * i) / 12, bed + Math.sin(i * 1.9) * 16 + 10);
      c.lineTo(W / 2, H / 2); c.fill();
      const ax = -W * 0.3; // anchor
      c.lineWidth = 12; c.strokeStyle = '#3B4A50'; c.beginPath(); c.arc(ax, bed - 55, 16, 0, TAU); c.moveTo(ax, bed - 40); c.lineTo(ax, bed + 12); c.moveTo(ax - 30, bed - 20); c.lineTo(ax + 30, bed - 20); c.moveTo(ax - 46, bed - 18); c.arc(ax, bed - 28, 48, 2.9, 0.24, true); c.stroke();
      const dry = level > bed - 90, cx = W * 0.08 + Math.sin(t * 0.6) * 130;
      for (let i = 0; i < 6; i++) line(c, cx, bed, cx + (i < 3 ? -1 : 1) * (38 + (i % 3) * 7), bed + 14 + Math.sin(t * 9 + i) * 6 - (i % 3) * 5, 6, RED);
      dot(c, cx, bed - 4, 24, RED); dot(c, cx - 9, bed - 18, 5, '#fff'); dot(c, cx + 9, bed - 18, 5, '#fff');
      for (const s of [-1, 1]) dot(c, cx + s * 40, bed - (dry ? 34 + Math.sin(t * 7 + s) * 14 : 10), 12, RED);
      if (dry) label(c, 'oh, there you are', cx, bed - 74, 28, e.font, '#3A2A10');
      c.save(); c.translate(W * 0.3, bed - 4); c.rotate(-0.35); c.fillStyle = '#5E8F6B'; c.fillRect(-46, -20, 80, 40); c.fillRect(34, -9, 30, 18); c.fillStyle = '#F2E6C4'; c.fillRect(-28, -10, 46, 20); c.restore();
      // the water, a row of springs
      if (e.n.s !== last) { if (last >= 0 && !e.still) { const i = 6 + ((e.n.s * 7) % (N - 12)); v[i] += 130; drops.push(i, 0); } last = e.n.s; }
      const near = p.over && p.y > level - 90;
      for (let i = 0; i < N; i++) {
        const x = -W / 2 + (W * i) / (N - 1);
        if (near && Math.abs(x - p.x) < 60) v[i] += (p.down ? 1400 : 520) * dt;
        v[i] += (-y[i] * 60 + ((y[i - 1] ?? y[i]) + (y[i + 1] ?? y[i]) - 2 * y[i]) * 420) * dt;
        v[i] *= Math.exp(-dt * 1.6);
      }
      for (let i = 0; i < N; i++) y[i] = e.still ? 0 : clamp(y[i] + v[i] * dt, -90, 90);
      const surf = (i: number) => (level as number) + y[i] + (e.still ? 0 : Math.sin(i * 0.55 + t * 2) * 5 + Math.sin(i * 0.21 - t * 1.3) * 4);
      c.fillStyle = 'rgba(31,128,140,.72)'; c.beginPath(); c.moveTo(-W / 2, H / 2);
      for (let i = 0; i < N; i++) c.lineTo(-W / 2 + (W * i) / (N - 1), surf(i));
      c.lineTo(W / 2, H / 2); c.fill();
      c.strokeStyle = '#D5F3E8'; c.lineWidth = 5; c.beginPath();
      for (let i = 0; i < N; i++) c[i ? 'lineTo' : 'moveTo'](-W / 2 + (W * i) / (N - 1), surf(i));
      c.stroke();
      // gauge post: the minute is where the water stands
      const gx = W * 0.4;
      c.fillStyle = '#F3EBD6'; c.fillRect(gx - 14, top - 30, 28, bed - top + 40);
      for (let m = 0; m <= 60; m += 5) {
        const gy = bed - (m / 60) * (bed - top), big = m % 15 === 0;
        c.fillStyle = big ? RED : DARK; c.fillRect(gx - 14, gy - 2, big ? 28 : 14, 4);
        if (big) label(c, String(m), gx - 26, gy, 28, e.mono, '#fff', 700, 'right');
      }
      // the boat carries the exact minute
      const bi = Math.round(N * 0.42), bx = -W / 2 + (W * bi) / (N - 1), by = surf(bi);
      c.save(); c.translate(bx, by); c.rotate(clamp((surf(bi + 1) - surf(bi - 1)) * 0.012, -0.5, 0.5));
      line(c, 0, -10, 0, -150, 6, '#4A2A14');
      c.fillStyle = '#FBF6E8'; c.fillRect(3, -148, 108, 74);
      label(c, String(e.n.m).padStart(2, '0'), 57, -110, 56, e.mono, DARK);
      c.fillStyle = RED; c.beginPath(); c.moveTo(-90, -24); c.lineTo(90, -24); c.lineTo(58, 22); c.lineTo(-58, 22); c.fill();
      c.restore();
      // a fish that jumps now and then, and at once if you press the water
      leap += dt;
      if ((leap > 11 || (p.down && near && leap > 1.4)) && !e.still) leap = 0;
      if (leap < 1.1) {
        const q = leap / 1.1, fx = (p.down ? p.x : -W * 0.12) - 130 + q * 260, fy = level - Math.sin(q * Math.PI) * 190;
        c.save(); c.translate(fx, fy); c.rotate(-Math.cos(q * Math.PI) * 1); c.fillStyle = '#FFB24A'; c.beginPath(); c.ellipse(0, 0, 40, 17, 0, 0, TAU); c.moveTo(-34, 0); c.lineTo(-64, -20); c.lineTo(-64, 20); c.fill(); dot(c, 22, -5, 4, DARK); c.restore();
      }
    },
    parts() {
      const out: number[] = [];
      for (let i = 0; i < 220; i++) out.push(-box.W / 2 + (box.W * (i % 44)) / 43, (level ?? 0) + Math.floor(i / 44) * 34);
      return out;
    },
  };
}
