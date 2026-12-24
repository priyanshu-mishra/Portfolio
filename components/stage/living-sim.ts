/**
 * The three hero forms that remember something from one frame to the next, run on the CPU: the descent paths of the
 * loss landscape (AI), the flock of agents (AI safety) and the price (Markets). They write into one small float atlas
 * that sim/shaders/motion.ts reads. Pure logic: no three, no DOM.
 */

// atlas layout: width 128. Rows 0..95 descent paths (x, z per step); 96..98 agents (x, y, dx, dy); 99 the light;
// row 100 the price tape; row 101 the market now and the large order; 102 and 103 the interface blocks; 104 the chimes (x, z, how loud, how long ago)
export const SIM_W = 128, SIM_H = 105, PATHS = 96, AGENTS = 220, AGENT_ROW = 96, LIGHT_ROW = 99, TAPE_ROW = 100, MARKET_ROW = 101, BOARD_ROW = 102, CHIME_ROW = 104;
export const RING = 1.08;

// ── AI: the loss surface. Gaussians [x, z, height, sharpness] on a shallow bowl; the deep one is the basin ──
export const HILLS: [number, number, number, number][] = [[-1.15, 0.25, 0.8, 2.6], [0.05, -0.95, 0.65, 2.8], [1.55, 0.6, 0.55, 3.2], [0.6, 0.05, -1.1, 1.15]];
export interface Press { x: number; z: number; depth: number }
const hg = new Float64Array(3);
/** Height and gradient at (x, z), with the pointer's dent. Returns a shared buffer. */
export function loss(x: number, z: number, P: Press) {
  let h = 0.14 * (x * x + 1.5 * z * z), gx = 0.28 * x, gz = 0.42 * z;
  const add = (cx: number, cz: number, a: number, k: number) => { const dx = x - cx, dz = z - cz, e = a * Math.exp(-k * (dx * dx + dz * dz)); h += e; gx -= 2 * k * dx * e; gz -= 2 * k * dz * e; };
  for (const [cx, cz, a, k] of HILLS) add(cx, cz, a, k);
  if (P.depth > 0) add(P.x, P.z, -P.depth, 2.4);
  hg[0] = h; hg[1] = gx; hg[2] = gz; return hg;
}
/** Gradient descent with momentum from a ring of high starting points; one row of 128 steps per path. */
export function descend(out: Float32Array, P: Press) {
  for (let i = 0; i < PATHS; i++) {
    const a = i * 2.39996, r = 0.82 + 0.18 * ((i * 0.618) % 1);
    let x = Math.cos(a) * 2.05 * r, z = Math.sin(a) * 1.45 * r, vx = 0, vz = 0;
    for (let s = 0; s < SIM_W; s++) {
      const o = (i * SIM_W + s) * 4; out[o] = x; out[o + 1] = z;
      const g = loss(x, z, P);
      vx = vx * 0.86 - g[1] * 0.009; vz = vz * 0.86 - g[2] * 0.009; x += vx; z += vz;
    }
  }
}

// ── AI safety: agents paid for being near the light. The ring is what was wanted; nothing rewards it ──
export function createFlock() {
  const p = new Float32Array(AGENTS * 2), v = new Float32Array(AGENTS * 2), light = { x: 0, y: 0 };
  for (let i = 0; i < AGENTS; i++) { const a = i * 2.39996, r = 0.85 * Math.sqrt((i + 0.5) / AGENTS); p[i * 2] = Math.cos(a) * r; p[i * 2 + 1] = Math.sin(a) * r; }
  return {
    p, v, light,
    step(dt: number, lx: number, ly: number) {
      light.x = lx; light.y = ly;
      for (let i = 0; i < AGENTS; i++) {
        const x = p[i * 2], y = p[i * 2 + 1], dx = lx - x, dy = ly - y, d = Math.max(1e-3, Math.hypot(dx, dy));
        // towards the light, easing off at arm's length, and always a little round it
        const pull = Math.max(-0.6, Math.min(1, (d - 0.36) / 0.4)) * (1.05 + 0.5 * ((i * 0.618) % 1)), turn = (i % 9 ? 0.45 : -0.45);
        let wx = (dx / d) * pull - (dy / d) * turn, wy = (dy / d) * pull + (dx / d) * turn;
        for (let j = 0; j < AGENTS; j++) {
          const ex = x - p[j * 2], ey = y - p[j * 2 + 1], q = ex * ex + ey * ey;
          if (q < 0.022 && j !== i) { const k = (0.022 - q) * 34 / Math.max(0.03, Math.sqrt(q)); wx += ex * k; wy += ey * k; }
        }
        const f = Math.min(1, dt * 3.2);
        v[i * 2] += (wx - v[i * 2]) * f; v[i * 2 + 1] += (wy - v[i * 2 + 1]) * f;
      }
      for (let i = 0; i < AGENTS * 2; i++) p[i] += v[i] * dt;
    },
    write(out: Float32Array) {
      for (let i = 0; i < AGENTS; i++) {
        const o = (AGENT_ROW * SIM_W + i) * 4, s = Math.max(1e-3, Math.hypot(v[i * 2], v[i * 2 + 1]));
        out[o] = p[i * 2]; out[o + 1] = p[i * 2 + 1]; out[o + 2] = v[i * 2] / s; out[o + 3] = v[i * 2 + 1] / s;
      }
      const o = LIGHT_ROW * SIM_W * 4; out[o] = light.x; out[o + 1] = light.y;
    },
  };
}
/** The light left to itself: it wanders, and every so often it wanders out of the ring. */
export const idleLight = (t: number): [number, number] => [1.4 * Math.sin(t * 0.34), 0.85 * Math.sin(t * 0.53 + 0.3)];

// ── Markets: a price on a loose spring. A large order pushes it, it overshoots, and the push is absorbed ──
export function createMarket() {
  const tape = new Float32Array(SIM_W);
  let price = 0, vel = 0, slow = 0, t = 0, since = 0, strength = 0, ox = 0, oy = -0.5, sign = 1, wasHeld = false;
  const m = {
    tape, get price() { return price; },
    /** hand: the pointer in the form's space, or null to let the market send its own orders. */
    step(dt: number, hand: { x: number; y: number } | null) {
      t += dt;
      const walk = 0.17 * Math.sin(t * 0.43) + 0.1 * Math.sin(t * 1.17) + 0.05 * Math.sin(t * 2.9);
      const n = Math.floor(t / 3.4), own = !hand && t % 3.4 < 1.3, held = !!hand || own;
      const hx = hand ? hand.x : (n % 2 ? 1 : -1) * 0.95, hy = hand ? Math.max(-1.3, Math.min(0.35, hand.y)) : -0.45 + 0.55 * Math.sin(n * 2.1);
      if (held && !wasHeld) { slow = price; sign = hx < price ? 1 : -1; }
      wasHeld = held;
      let push = 0;
      if (held) { push = (hx - slow) * 1.15; slow += (hx - slow) * Math.min(1, dt / 1.7); if (Math.abs(hx - price) > 0.25) sign = hx < price ? 1 : -1; ox = hx; oy = hy; }
      strength += ((held ? 1 : 0) - strength) * Math.min(1, dt * 7);
      const goal = Math.max(-1.25, Math.min(1.25, walk + push));
      vel += (24 * (goal - price) - 4.4 * vel) * dt; price += vel * dt;
      since += dt;
      if (since > 0.08) { since %= 0.08; tape.copyWithin(1, 0); tape[0] = price + (Math.random() - 0.5) * 0.05; }
    },
    write(out: Float32Array) {
      for (let i = 0; i < SIM_W; i++) out[(TAPE_ROW * SIM_W + i) * 4] = tape[i];
      const o = MARKET_ROW * SIM_W * 4; out[o] = price; out[o + 1] = vel; out[o + 3] = oy; out[o + 4] = ox; out[o + 5] = oy; out[o + 6] = strength; out[o + 7] = sign;
    },
  };
  for (let i = 0; i < 600; i++) m.step(1 / 50, null); // the tape starts with a past
  return m;
}

// ── Interfaces: six blocks in four arrangements [x, y of the top left, width, height] ──
const BOARDS: number[][][] = [
  [[-1.75, 1.15, 3.5, 0.34], [-1.75, 0.68, 2.1, 1.75], [0.5, 0.68, 1.25, 0.8], [0.5, -0.25, 1.25, 0.82], [-1.75, -1.2, 1.6, 0.22], [0, -1.2, 1.75, 0.22]],
  [[-1.75, 1.15, 0.7, 2.57], [-0.9, 1.15, 2.65, 0.95], [-0.9, 0.07, 0.8, 1.5], [0.03, 0.07, 0.8, 1.5], [0.95, 0.07, 0.8, 0.7], [0.95, -0.76, 0.8, 0.67]],
  [[-0.62, 1.4, 1.24, 0.22], [-0.62, 1.06, 1.24, 0.95], [-0.62, 0, 1.24, 0.3], [-0.62, -0.4, 1.24, 0.3], [-0.62, -0.8, 0.56, 0.55], [0.06, -0.8, 0.56, 0.55]],
  [[-1.9, 0.95, 1.15, 0.85], [-0.6, 1.25, 1.2, 1.35], [0.75, 0.95, 1.15, 0.85], [-1.9, -0.05, 1.15, 1], [-0.6, -0.25, 1.2, 0.95], [0.75, -0.05, 1.15, 1]],
];
export function createBoard() {
  const at = BOARDS[0].map((r) => [...r]), off = BOARDS[0].map(() => [0, 0]), lift = new Float32Array(6);
  let t = 0, left = 9, still = 0, held = -1, last = -1, hx = 0, hy = 0;
  const inside = (i: number, x: number, y: number) => x >= at[i][0] && x <= at[i][0] + at[i][2] && y <= at[i][1] && y >= at[i][1] - at[i][3];
  return {
    at, get held() { return held; },
    step(dt: number, hand: { x: number; y: number } | null) {
      const dx = hand ? hand.x - hx : 0, dy = hand ? hand.y - hy : 0;
      if (hand) { hx = hand.x; hy = hand.y; left = 0; } else { left += dt; held = last = -1; }
      // it only rearranges itself once you have left it alone
      if (left > 4) { t += dt; off.forEach((o) => { o[0] *= Math.exp(-2.5 * dt); o[1] *= Math.exp(-2.5 * dt); }); }
      if (hand) {
        if (last >= 0 && !inside(last, hx, hy)) last = -1;
        if (held < 0) { for (let i = 5; i >= 0; i--) if (i !== last && inside(i, hx, hy)) { held = i; still = 0; break; } }
        else { off[held][0] += dx; off[held][1] += dy; still = Math.hypot(dx, dy) < 0.004 ? still + dt : 0; if (still > 0.6) { last = held; held = -1; } }
      }
      const B = BOARDS[Math.floor(t / 3.6) % 4], f = Math.min(1, dt * 11);
      for (let i = 0; i < 6; i++) {
        // whatever the held block lands on moves out of its way, along the shorter side
        if (held >= 0 && i !== held) {
          const a = at[held], b = at[i], ox = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), oy = Math.min(a[1], b[1]) - Math.max(a[1] - a[3], b[1] - b[3]);
          if (ox > 0 && oy > 0) { if (ox < oy) off[i][0] += (b[0] + b[2] / 2 < a[0] + a[2] / 2 ? -ox : ox) * f; else off[i][1] += (b[1] - b[3] / 2 < a[1] - a[3] / 2 ? -oy : oy) * f; }
        }
        at[i][0] += (B[i][0] + off[i][0] - at[i][0]) * f; at[i][1] += (B[i][1] + off[i][1] - at[i][1]) * f;
        at[i][2] += (B[i][2] - at[i][2]) * f; at[i][3] += (B[i][3] - at[i][3]) * f;
        lift[i] += ((held === i ? 1 : 0) - lift[i]) * f;
      }
    },
    write(out: Float32Array) { for (let i = 0; i < 6; i++) { out.set(at[i], (BOARD_ROW * SIM_W + i) * 4); out[((BOARD_ROW + 1) * SIM_W + i) * 4] = lift[i]; } },
  };
}

// ── Sound: chimes that swing when something passes through them, and ring as hard as they were hit ──
export function createChimes(CHIMES: { x: number; z: number; len: number }[], CHIME_TOP: number) {
  const N = CHIMES.length, ax = new Float32Array(N), az = new Float32Array(N), vx = new Float32Array(N), vz = new Float32Array(N), loud = new Float32Array(N), age = new Float32Array(N).fill(9);
  let px = 0, held = false, breeze = 0.6, walk = 0;
  const hit = (i: number, v: number) => { vx[i] += v * 0.55; vz[i] += Math.abs(v) * 0.22; loud[i] = Math.min(1, Math.max(loud[i], 0.22 + Math.abs(v) * 0.13)); age[i] = 0; };
  return {
    ax, az, loud,
    /** Where the pointer is, or null. Returns the chimes it struck, with how hard. */
    step(dt: number, hand: { x: number; y: number } | null) {
      const struck: { i: number; force: number }[] = [];
      if (hand && held) {
        const v = Math.max(-7, Math.min(7, (hand.x - px) / Math.max(dt, 1e-3)));
        if (Math.abs(v) > 0.15) CHIMES.forEach((c, i) => {
          // the far ones look closer to the middle than they are
          const x = (c.x * 6.2) / (6.2 - c.z); if ((x - px) * (x - hand.x) > 0 || age[i] < 0.09 || hand.y > CHIME_TOP + 0.15 || hand.y < CHIME_TOP - c.len - 0.15) return;
          hit(i, v); struck.push({ i, force: loud[i] });
        });
      }
      held = !!hand; if (hand) px = hand.x;
      // left alone, a draught moves up and down the scale
      breeze -= dt; if (!hand && breeze < 0) { breeze = 0.42 + 0.5 * ((walk * 0.618) % 1); walk++; hit(Math.round((N - 1) * (0.5 + 0.46 * Math.sin(walk * 0.7) * Math.cos(walk * 0.23))), walk % 2 ? 0.9 : -0.9); }
      for (let i = 0; i < N; i++) {
        const k = 26 / (0.4 + CHIMES[i].len); // short ones swing faster
        vx[i] += (-k * ax[i] - 1.1 * vx[i]) * dt; vz[i] += (-k * az[i] - 1.1 * vz[i]) * dt; ax[i] = Math.max(-0.5, Math.min(0.5, ax[i] + vx[i] * dt)); az[i] = Math.max(-0.4, Math.min(0.4, az[i] + vz[i] * dt));
        age[i] += dt; loud[i] *= Math.exp(-dt * (0.55 + i * 0.03));
      }
      return struck;
    },
    write(out: Float32Array) { CHIMES.forEach((c, i) => out.set([c.x, c.z, loud[i], age[i]], (CHIME_ROW * SIM_W + i) * 4)); },
  };
}
