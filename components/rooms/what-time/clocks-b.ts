/** Dominoes, words, the sundial and the falling type. */
import { digits, roughPlace, sentence, spell, sun } from './logic';
import { DARK, MINT, RED, TAU, clamp, disc, dot, ease, label, line, rnd, type Clock } from './kit';

/* ------------------------------------------------------------- dominoes ---- */
const PIPS: number[][] = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8], [0, 2, 3, 4, 5, 6, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8]];

export function dominoes(): Clock {
  const fall = new Float32Array(60);
  let flick = -1, flickT = 0, R = 420, first = true, shown = '', flip = 1;
  return {
    name: 'The dominoes', hint: 'The pips are the figures. Flick a domino.', bg: '#7A1F0E', ink: '#FFF1E6', accent: '#FFF1E6', tick: [900, 0.09, 'triangle', 0.55],
    draw(c, e) {
      const { W, H, dt, p } = e; R = Math.min(W, H) * 0.415;
      const s = e.n.s, resetting = s < 2 && e.n.f + s < 1.7 && !e.still;
      const sweep = (s + e.n.f) / 1.5;
      if (flick >= 0 && (flickT += dt) > 3.4) flick = -1;
      for (let i = 0; i < 60; i++) {
        let want = i < s ? 1 : 0;
        if (resetting && i / 60 > sweep) want = 1;
        if (flick >= 0 && i >= flick && i - flick < flickT * 34 && flickT < 2.4 + (i - flick) * 0.008) want = 1;
        if (first || e.still) fall[i] = want;
        // falls accelerate; standing up is the hand's gentler work
        else fall[i] = want > fall[i] ? Math.min(1, fall[i] + dt * (1.5 + fall[i] * 14)) : Math.max(want, fall[i] - dt * 6);
      }
      first = false;
      const step = (TAU * R) / 60, tall = step * 1.55, thick = step * 0.28, wide = step * 1.7;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU, f = fall[i];
        c.save(); c.rotate(a); c.translate(0, -R);
        const len = thick + (tall - thick) * f;
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-thick / 2 + 7, -wide / 2 + 9, len, wide);
        c.fillStyle = i % 5 === 4 ? '#FFC48A' : '#FFF4E8'; c.fillRect(-thick / 2, -wide / 2, len, wide);
        if (f > 0.6) { c.fillStyle = DARK; c.beginPath(); disc(c, len / 2 - thick / 2, 0, step * 0.16); c.fill(); }
        c.restore();
      }
      for (let i = 0; i < 60; i += 5) { const a = (i / 60) * TAU; label(c, String(i), Math.sin(a) * (R - wide * 0.85), -Math.cos(a) * (R - wide * 0.85), 22, e.mono, '#F6C9B5', 500); }
      if (resetting || (s === 59 && e.n.f > 0.5)) {
        const a = (resetting ? sweep : 0) * TAU;
        c.save(); c.rotate(a); c.translate(0, -R - 8);
        c.fillStyle = '#E9B48B'; c.beginPath(); c.ellipse(0, -30, 34, 42, 0, 0, TAU); c.fill();
        for (let k = -2; k < 2; k++) line(c, k * 16 + 8, -20, k * 18 + 8, 30 + (k === 0 ? 10 : 0), 14, '#E9B48B');
        line(c, 0, -60, 10, -150, 56, DARK);
        c.restore();
      }
      // two great dominoes in the middle say the hour and the minute
      const text = digits(e.n.h, e.n.m, e.h12);
      if (text !== shown) { flip = shown && !e.still ? 0 : 1; shown = text; }
      flip = Math.min(1, flip + dt * 2.6);
      const q = Math.min(R * 0.3, 135), bounce = 1 + Math.sin(flip * Math.PI) * 0.12 - (1 - flip) * 0.25;
      for (let d = 0; d < 4; d++) {
        const x = (d % 2 ? q * 0.5 : -q * 0.5), y = (d < 2 ? -q * 0.62 : q * 0.62);
        c.save(); c.translate(x, y); c.scale(1, bounce);
        c.fillStyle = '#FFF4E8'; c.fillRect(-q / 2, -q / 2, q, q);
        const n = text[d] === ' ' ? 0 : +text[d];
        c.fillStyle = d < 2 ? DARK : RED; c.beginPath();
        for (const k of PIPS[n]) disc(c, ((k % 3) - 1) * q * 0.29, (Math.floor(k / 3) - 1) * q * 0.29, q * 0.105);
        c.fill();
        c.restore();
        if (p.over && Math.abs(p.x - x) < q / 2 && Math.abs(p.y - y) < q / 2) label(c, String(n), x, y, q * 0.8, e.font, '#C93A14', 800);
      }
      for (const y of [-q * 0.62, q * 0.62]) line(c, 0, y - q * 0.4, 0, y + q * 0.4, 5, '#B8A595');
    },
    press(x, y) {
      const r = Math.hypot(x, y);
      if (Math.abs(r - R) > R * 0.14) return null;
      flick = Math.floor((((Math.atan2(x, -y) / TAU) + 1) % 1) * 60); flickT = 0;
      return () => 0;
    },
    parts: () => Array.from({ length: 60 }, (_, i) => [Math.sin((i / 60) * TAU) * R, -Math.cos((i / 60) * TAU) * R]).flat(),
  };
}

/* ---------------------------------------------------------------- words ---- */
interface Word { text: string; x: number; y: number; ox: number; oy: number; vx: number; vy: number; w: number; age: number; size: number; soft: boolean }

export function words(): Clock {
  let list: Word[] = [], key = '';
  return {
    name: 'In so many words', hint: 'Shove the words about.', bg: MINT, ink: DARK, accent: RED, tick: [340, 0.1, 'sine', 0.3],
    draw(c, e) {
      const { W, H, dt, p } = e;
      const main = sentence(e.n.h, e.n.m, e.h12), sec = e.n.s === 0 ? 'Exactly.' : `And ${spell(e.n.s)} second${e.n.s === 1 ? '' : 's'}.`;
      const k = `${main}|${sec}|${Math.round(W)}|${Math.round(H)}|${e.font}`;
      if (k !== key) {
        key = k;
        const width = Math.min(W * 0.86, 1300);
        let size = 200;
        const wrap = (text: string, s: number) => {
          c.font = `800 ${s}px ${e.font}`;
          const rows: { words: string[]; w: number }[] = [];
          for (const word of text.split(' ')) {
            const row = rows[rows.length - 1], w = c.measureText(word).width;
            if (row && row.w + s * 0.24 + w <= width) { row.words.push(word); row.w += s * 0.24 + w; } else rows.push({ words: [word], w });
          }
          return rows;
        };
        let rows = wrap(main, size);
        while (size > 60 && (rows.length * size > H * 0.56 || rows.some((r) => r.w > width))) { size -= 8; rows = wrap(main, size); }
        const next: Word[] = [], old = [...list];
        const top = -(rows.length * size * 0.98) / 2 - 60;
        const add = (text: string, x: number, y: number, s: number, w: number, soft: boolean) => {
          const i = old.findIndex((o) => o.text === text && o.soft === soft);
          const was = i >= 0 ? old.splice(i, 1)[0] : null;
          next.push({ text, x, y, size: s, w, soft, vx: was?.vx ?? 0, vy: was?.vy ?? 0, ox: was ? was.x + was.ox - x : 0, oy: was ? was.y + was.oy - y : e.still ? 0 : soft ? 50 : H * 0.35 + next.length * 60, age: was ? was.age : 0 });
        };
        rows.forEach((r, ri) => {
          let x = -width / 2;
          c.font = `800 ${size}px ${e.font}`;
          for (const word of r.words) { const w = c.measureText(word).width; add(word, x, top + ri * size * 1.02 + size / 2, size, w, false); x += w + size * 0.24; }
        });
        const small = Math.max(44, size * 0.42);
        c.font = `500 ${small}px ${e.font}`;
        let x = -width / 2;
        for (const word of sec.split(' ')) { const w = c.measureText(word).width; add(word, x, top + rows.length * size * 1.02 + small * 1.1, small, w, true); x += w + small * 0.26; }
        list = next;
      }
      c.textAlign = 'left'; c.textBaseline = 'middle';
      for (const w of list) {
        w.age += dt;
        if (e.still) w.ox = w.oy = w.vx = w.vy = 0;
        else {
          const cx = w.x + w.ox + w.w / 2, cy = w.y + w.oy, dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy), reach = w.w / 2 + 70;
          if (p.over && d < reach) { const f = (1 - d / reach) * 9000 * dt; w.vx += (dx / Math.max(d, 1e-4)) * f; w.vy += (dy / Math.max(d, 1e-4)) * f; }
          w.vx += -w.ox * 140 * dt; w.vy += -w.oy * 140 * dt;
          const damp = Math.exp(-dt * 9); w.vx *= damp; w.vy *= damp;
          w.ox += w.vx * dt; w.oy += w.vy * dt;
        }
        c.save(); c.translate(w.x + w.ox + w.w / 2, w.y + w.oy);
        c.rotate(clamp(w.vx * 0.00025, -0.22, 0.22));
        c.fillStyle = w.soft ? RED : DARK; c.font = `${w.soft ? 500 : 800} ${w.size}px ${e.font}`;
        c.fillText(w.text, -w.w / 2, 0);
        c.restore();
      }
    },
    parts: () => list.flatMap((w) => Array.from({ length: Math.ceil(w.w / 24) }, (_, i) => [w.x + i * 24 + 8, w.y + ((i % 3) - 1) * w.size * 0.18]).flat()),
  };
}

/* -------------------------------------------------------------- sundial ---- */
export function sundial(): Clock {
  let marks: { h: number; a: number }[] = [], markKey = '', tip = [0, 0], R = 400, cloud = 0;
  const place = roughPlace(new Date().getFullYear());
  return {
    name: 'The sundial', hint: 'Your hand is a cloud. Mind the shadow.', bg: '#E9D9B4', ink: '#2B2112', accent: RED, tick: [130, 0.25, 'sine', 0.1],
    draw(c, e) {
      const { W, H, p, dt } = e; R = Math.min(W, H) * 0.355;
      const now = sun(e.n.ms, place.lat, place.lon), up = now.alt > 0, cy = -Math.min(W, H) * 0.025;
      const day = new Date(e.n.ms).toDateString();
      if (day !== markKey) {
        markKey = day;
        const d0 = new Date(e.n.ms);
        marks = Array.from({ length: 24 }, (_, h) => ({ h, a: sun(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), h).getTime(), place.lat, place.lon).az + Math.PI }));
      }
      const ground = up ? '#E9D9B4' : '#1B2440', stone = up ? '#F7EDD4' : '#2C3A62', ink = up ? '#2B2112' : '#DCE6FF';
      c.fillStyle = ground; c.fillRect(-W / 2, -H / 2, W, H);
      c.save(); c.translate(0, cy);
      dot(c, 10, 16, R * 1.13, 'rgba(0,0,0,.18)'); dot(c, 0, 0, R * 1.13, stone);
      c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, R * 1.07, 0, TAU); c.moveTo(R * 0.8, 0); c.arc(0, 0, R * 0.8, 0, TAU); c.stroke();
      const hourNow = e.n.h;
      for (const m of marks) {
        const sx = Math.sin(m.a), sy = -Math.cos(m.a), night = m.h < 6 || m.h > 18;
        line(c, sx * R * 0.8, sy * R * 0.8, sx * R * (m.h === hourNow ? 0.88 : 0.84), sy * R * (m.h === hourNow ? 0.88 : 0.84), m.h === hourNow ? 8 : 3, m.h === hourNow ? RED : ink);
        c.globalAlpha = night === up ? 0.55 : 1;
        // hours crowd together near noon in summer, so odd and even sit on two rings
        const rr = R * (m.h % 2 ? 0.9 : 0.99);
        label(c, String(e.h12 ? m.h % 12 || 12 : m.h), sx * rr, sy * rr, m.h === hourNow ? 44 : 29, e.font, m.h === hourNow ? RED : ink, 700);
        c.globalAlpha = 1;
      }
      // the shadow falls away from the sun, long when the sun is low
      const a = now.az + Math.PI, len = R * clamp(0.33 / Math.tan(Math.max(Math.abs(now.alt), 0.05)), 0.34, 0.78);
      tip = [Math.sin(a) * len, -Math.cos(a) * len];
      const nx = Math.cos(a) * R * 0.07, ny = Math.sin(a) * R * 0.07;
      cloud += ((p.over && Math.hypot(p.x, p.y - cy) < R * 1.1 ? 1 : 0) - cloud) * (e.still ? 1 : ease(dt, 7));
      c.fillStyle = `rgba(${up ? '43,33,18' : '2,5,20'},${0.7 * (1 - cloud * 0.8)})`;
      c.beginPath(); c.moveTo(-nx, -ny); c.lineTo(tip[0], tip[1]); c.lineTo(nx, ny); c.fill();
      line(c, 0, 0, Math.sin(a) * R * 0.8, -Math.cos(a) * R * 0.8, 3, RED);
      // the gnomon, a bronze fin standing on the dial
      const north = place.lat > 0 ? -1 : 1;
      c.fillStyle = '#8A5A23'; c.beginPath(); c.moveTo(-9, -north * R * 0.2); c.lineTo(9, -north * R * 0.2); c.lineTo(3, north * R * 0.16); c.lineTo(-3, north * R * 0.16); c.fill();
      dot(c, 0, 0, 16, '#C28A3C');
      label(c, 'N', 0, -R * 0.66, 34, e.font, ink, 800);
      label(c, `${String(e.n.m).padStart(2, '0')} past`, 0, R * 0.42, 52, e.mono, ink, 600);
      c.restore();
      if (cloud > 0.05) { c.globalAlpha = cloud * 0.9; c.fillStyle = up ? '#fff' : '#8E9BC4'; c.beginPath(); disc(c, p.x - 60, p.y + 10, 52); disc(c, p.x, p.y - 22, 72); disc(c, p.x + 66, p.y + 8, 56); c.fill(); c.globalAlpha = 1; }
      const sx = Math.sin(now.az) * R * 1.3, sy = cy - Math.cos(now.az) * R * 1.3;
      if (Math.abs(sx) < W / 2 - 30 && Math.abs(sy) < H / 2 - 30) dot(c, sx, sy, 30, up ? '#F5A524' : '#3A4670');
      const note = up ? 'Approximate: the sun for your time zone, not your street.' : 'The sun is down. This is its shadow from under the floor.';
      label(c, note, 0, Math.min(H / 2 - 26, cy + R * 1.13 + 44), Math.min(32, W * 0.029), e.font, ink, 500);
    },
    parts() {
      return marks.flatMap((m) => Array.from({ length: 8 }, (_, i) => [Math.sin(m.a) * R * (0.4 + i * 0.09), -Math.cos(m.a) * R * (0.4 + i * 0.09)]).flat());
    },
  };
}

/* --------------------------------------------------------- falling type ---- */
interface Key { x: number; y: number; vx: number; vy: number; a: number; r: number; ch: string; slot: number; held: boolean }
const CAPS = ['#FBF3DF', '#F2C14E', '#8FD3C1', '#F08A6A'];

export function falling(): Clock {
  const keys: Key[] = [], at: (Key | null)[] = [null, null, null, null];
  return {
    name: 'The falling type', hint: 'Old minutes pile up underneath. Pick one up and throw it.', bg: '#24303A', ink: '#FBF3DF', accent: '#F2C14E', tick: [1100, 0.06, 'square', 0.7],
    draw(c, e) {
      const { W, H, dt } = e;
      const text = digits(e.n.h, e.n.m, e.h12), r = Math.min(W * 0.105, H * 0.11), shelf = -H * 0.06, floor = H * 0.44;
      const slotX = (i: number) => (i - 1.5) * r * 2.14 + (i > 1 ? r * 0.25 : -r * 0.25);
      for (let i = 0; i < 4; i++) {
        const k = at[i];
        if (k && k.ch === text[i] && !e.still) continue;
        if (k) { k.slot = -1; k.vx = rnd(-160, 160); k.vy = 80; at[i] = null; }
        if (text[i] === ' ') continue;
        const n: Key = { x: slotX(i), y: e.still ? shelf - r : -H / 2 - r - i * 90, vx: 0, vy: 0, a: e.still ? 0 : rnd(-1.5, 1.5), r, ch: text[i], slot: i, held: false };
        at[i] = n; keys.push(n);
      }
      // a few already spent, so there is something to throw on arrival
      if (keys.length < 8) for (let i = 0; i < 9; i++) keys.push({ x: rnd(-0.4, 0.4) * W, y: e.still ? floor - r * 0.6 : rnd(0.05, 0.3) * H, vx: 0, vy: 0, a: rnd(-1, 1), r: r * 0.6, ch: String((i * 7 + e.n.m) % 10), slot: -1, held: false });
      let spent = 0;
      for (const k of keys) if (k.slot < 0) spent++;
      while (spent > 26) { const i = keys.findIndex((k) => k.slot < 0 && !k.held); if (i < 0) break; keys.splice(i, 1); spent--; }
      const h = Math.min(dt, 0.032) / 3;
      for (let step = 0; step < (e.still ? 1 : 3); step++) {
        for (const k of keys) {
          if (k.slot < 0) k.r = Math.min(k.r, r * 0.6); else k.r = r;
          if (k.held || e.still) continue;
          k.vy += 2600 * h; k.x += k.vx * h; k.y += k.vy * h;
          if (k.slot >= 0) {
            k.x += (slotX(k.slot) - k.x) * ease(h, 12); k.vx = 0;
            if (k.y > shelf - k.r) { k.y = shelf - k.r; k.vy = k.vy > 200 ? -k.vy * 0.36 : 0; }
            k.a *= Math.exp(-h * (Math.abs(k.y - shelf + k.r) < 30 ? 9 : 1));
            continue;
          }
          if (k.y > floor - k.r) { k.y = floor - k.r; k.vy *= -0.3; k.vx *= 0.97; }
          const wall = W / 2 - k.r;
          if (Math.abs(k.x) > wall) { k.x = Math.sign(k.x) * wall; k.vx *= -0.5; }
          k.a += (k.vx * h) / k.r;
        }
        if (e.still) break;
        for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
          const a = keys[i], b = keys[j];
          if (a.slot >= 0 || b.slot >= 0) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
          if (d >= min) continue;
          const nx = dx / Math.max(d, 1e-4), ny = dy / Math.max(d, 1e-4), o = (min - d) / 2;
          if (!a.held) { a.x -= nx * o; a.y -= ny * o; }
          if (!b.held) { b.x += nx * o; b.y += ny * o; }
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rel < 0) { const q = rel * 0.65; a.vx += q * nx; a.vy += q * ny; b.vx -= q * nx; b.vy -= q * ny; }
        }
      }
      // the composing stick
      c.fillStyle = '#A97B45'; c.fillRect(slotX(0) - r * 1.25, shelf, slotX(3) - slotX(0) + r * 2.5, 24);
      c.fillStyle = '#7C562C'; c.fillRect(slotX(0) - r * 1.25, shelf + 24, slotX(3) - slotX(0) + r * 2.5, 10);
      dot(c, 0, shelf - r * 1.35, r * 0.11, '#F2C14E'); dot(c, 0, shelf - r * 0.65, r * 0.11, '#F2C14E');
      for (let i = 0; i < 60; i++) { c.fillStyle = i < e.n.s ? '#F2C14E' : '#4A5A66'; c.fillRect(slotX(0) - r + (i / 60) * (slotX(3) - slotX(0) + r * 2), shelf + 50, (slotX(3) - slotX(0) + r * 2) / 90, i % 10 === 9 ? 26 : 16); }
      line(c, -W / 2, floor + 4, W / 2, floor + 4, 8, '#131B21');
      for (const k of keys) {
        c.save(); c.translate(k.x, k.y); c.rotate(k.a);
        const old = k.slot < 0;
        dot(c, 0, 0, k.r, '#A9B4BA'); dot(c, 0, -k.r * 0.04, k.r * 0.86, old ? CAPS[1 + (+k.ch % 3)] : CAPS[0]);
        label(c, k.ch, 0, k.r * 0.04, k.r * 1.2, e.font, '#17222A', 800);
        c.restore();
      }
    },
    press(x, y) {
      let k: Key | undefined;
      for (const q of keys) if (Math.hypot(q.x - x, q.y - y) < q.r + 20) k = q;
      if (!k) return null;
      const hit = k;
      if (hit.slot >= 0) at[hit.slot] = null; // knocked out of the stick: a new one drops in
      hit.slot = -1; hit.held = true;
      let last = performance.now();
      const up = () => { hit.held = false; window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      return (nx, ny) => {
        const now = performance.now(), d = Math.max(0.012, (now - last) / 1000); last = now;
        hit.vx = clamp((nx - hit.x) / d, -2600, 2600); hit.vy = clamp((ny - hit.y) / d, -2600, 2600); hit.x = nx; hit.y = ny;
        return 0;
      };
    },
    parts() { return keys.flatMap((k) => Array.from({ length: 10 }, (_, i) => [k.x + Math.cos((i / 10) * TAU) * k.r * 0.7, k.y + Math.sin((i / 10) * TAU) * k.r * 0.7]).flat()); },
  };
}


