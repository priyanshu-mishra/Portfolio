/**
 * Falling letters. Each is a rigid body approximated by the circles that fit inside its outline, so an L can hook
 * over an o. Collisions are circle against circle with impulses and friction.
 */
export interface Body {
  x: number; y: number; a: number; vx: number; vy: number; w: number;
  /** where the letter sits when set in type */
  hx: number; hy: number;
  /** circles relative to the centre: x, y pairs */
  c: Float32Array; r: number; reach: number; im: number; ii: number;
  wx: Float32Array;
}
export interface Hold { b: Body; lx: number; ly: number; x: number; y: number }

export function makeBody(cx: number, cy: number, circles: number[], r: number): Body {
  const n = circles.length / 2;
  let I = 0, reach = 0;
  for (let i = 0; i < circles.length; i += 2) { const d2 = circles[i] ** 2 + circles[i + 1] ** 2; I += d2 + (r * r) / 2; reach = Math.max(reach, Math.sqrt(d2) + r); }
  return { x: cx, y: cy, a: 0, vx: 0, vy: 0, w: 0, hx: cx, hy: cy, c: Float32Array.from(circles), r, reach, im: 1, ii: n / Math.max(I, 1e-4), wx: new Float32Array(circles.length) };
}
const pose = (b: Body) => {
  const cos = Math.cos(b.a), sin = Math.sin(b.a);
  for (let i = 0; i < b.c.length; i += 2) { b.wx[i] = b.x + b.c[i] * cos - b.c[i + 1] * sin; b.wx[i + 1] = b.y + b.c[i] * sin + b.c[i + 1] * cos; }
};

/** Impulse at a contact with normal (nx, ny) pointing away from `o` (or the wall) towards `b`. */
function bounce(b: Body, o: Body | null, px: number, py: number, nx: number, ny: number, e: number) {
  const rx = px - b.x, ry = py - b.y, sx = o ? px - o.x : 0, sy = o ? py - o.y : 0;
  const vx = b.vx - b.w * ry - (o ? o.vx - o.w * sy : 0), vy = b.vy + b.w * rx - (o ? o.vy + o.w * sx : 0);
  const vn = vx * nx + vy * ny;
  if (vn >= 0) return;
  const apply = (dx: number, dy: number, jx: number) => {
    const rn = rx * dy - ry * dx, sn = sx * dy - sy * dx;
    const k = b.im + rn * rn * b.ii + (o ? o.im + sn * sn * o.ii : 0);
    const j = jx / k;
    b.vx += dx * j * b.im; b.vy += dy * j * b.im; b.w += (rx * dy - ry * dx) * j * b.ii;
    if (o) { o.vx -= dx * j * o.im; o.vy -= dy * j * o.im; o.w -= (sx * dy - sy * dx) * j * o.ii; }
  };
  const jn = -(1 + (vn < -60 ? e : 0)) * vn;
  apply(nx, ny, jn);
  const vt = vx * -ny + vy * nx;
  apply(-ny, nx, Math.max(-jn * 0.45, Math.min(jn * 0.45, -vt)));
}

export function step(bodies: Body[], dt: number, W: number, floor: number, g: number, e: number, hold: Hold | null) {
  const SUB = 4, h = dt / SUB;
  for (let s = 0; s < SUB; s++) {
    for (const b of bodies) {
      b.vy += g * h;
      if (hold && hold.b === b) {
        const cos = Math.cos(b.a), sin = Math.sin(b.a), rx = hold.lx * cos - hold.ly * sin, ry = hold.lx * sin + hold.ly * cos;
        b.vx += ((hold.x - b.x - rx) * 220 - (b.vx - b.w * ry) * 18) * h; b.vy += ((hold.y - b.y - ry) * 220 - (b.vy + b.w * rx) * 18) * h - g * h;
        b.w += (rx * (hold.y - b.y - ry) - ry * (hold.x - b.x - rx)) * 220 * h * b.ii; b.w *= 1 - 4 * h;
      }
      b.vx *= 1 - 0.15 * h; b.w *= 1 - 0.4 * h;
      b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h;
      pose(b);
    }
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const o = bodies[j];
        if ((b.x - o.x) ** 2 + (b.y - o.y) ** 2 > (b.reach + o.reach) ** 2) continue;
        let deep = 0, nx = 0, ny = 0, px = 0, py = 0;
        const rr = b.r + o.r;
        for (let p = 0; p < b.c.length; p += 2) {
          if (Math.abs(b.wx[p] - o.x) > o.reach + b.r || Math.abs(b.wx[p + 1] - o.y) > o.reach + b.r) continue;
          for (let q = 0; q < o.c.length; q += 2) {
            const dx = b.wx[p] - o.wx[q], dy = b.wx[p + 1] - o.wx[q + 1], d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr) continue;
            const d = Math.max(Math.sqrt(d2), 1e-4), pen = rr - d;
            if (pen > deep) { deep = pen; nx = dx / d; ny = dy / d; px = o.wx[q] + nx * o.r; py = o.wx[q + 1] + ny * o.r; }
          }
        }
        if (!deep) continue;
        const push = deep * 0.4;
        b.x += nx * push; b.y += ny * push; o.x -= nx * push; o.y -= ny * push;
        bounce(b, o, px, py, nx, ny, e);
        pose(b); pose(o);
      }
      // floor and walls
      for (const [nx, ny, lim] of [[0, -1, -floor], [1, 0, 0], [-1, 0, -W]] as const) {
        let deep = 0, px = 0, py = 0;
        for (let p = 0; p < b.c.length; p += 2) {
          const pen = b.r - (b.wx[p] * nx + b.wx[p + 1] * ny - lim);
          if (pen > deep) { deep = pen; px = b.wx[p] - nx * b.r; py = b.wx[p + 1] - ny * b.r; }
        }
        if (!deep) continue;
        b.x += nx * deep; b.y += ny * deep;
        bounce(b, null, px, py, nx, ny, e);
        pose(b);
      }
    }
  }
}
