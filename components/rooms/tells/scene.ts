/** Everything you see: the low sun, the ridges, the ground that keeps the ink, the two bodies and your shadow. */
import { J, POSE, SHEET, drawBody, newJoints, poseOf, restPose, silhouette, solve, type Joints, type Pose, type Skin } from './body';
import { ACTS, MOVES, newWorld, rng, type Act, type Fighter, type World } from './logic';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; };
/* afternoon, dusk, night */
const DAY = {
  top: ['#FF6A1A', '#B92F17', '#190B08'], low: ['#FFB76E', '#FF7C26', '#B0441A'], sun: ['#FFF1DC', '#FFD29A', '#FFF1DC'],
  far: ['#FF8C3C', '#D2511C', '#7C2B15'], mid: ['#F2701F', '#AE3A18', '#5A1D10'], near: ['#DA561A', '#8E2C15', '#46160D'],
  ground: ['#FF7A24', '#C84C1A', '#8C3514'], shade: ['#B84710', '#7C2810', '#4C190B'], rim: ['#FFD9A6', '#FFAE5E', '#FFC48A'],
};
const tone = (k: keyof typeof DAY, t: number) => { const i = Math.min(1, Math.floor(t)); return mix(DAY[k][i], DAY[k][i + 1], Math.max(0, Math.min(1, t - i))); };

const ridge = (seed: number, base: number, amp: number) => {
  const r = rng(seed), pts: number[] = [];
  let h = base;
  for (let i = 0; i <= 48; i++) { h += (r() - 0.5) * amp; h += (base - h) * 0.3; pts.push(Math.max(8, h)); }
  return pts;
};
const RIDGES = [{ pts: ridge(11, 150, 90), k: 0.12, key: 'far' }, { pts: ridge(5, 96, 56), k: 0.28, key: 'mid' }, { pts: ridge(23, 48, 30), k: 0.5, key: 'near' }] as const;

const SAY: Record<Act, string> = { strike: 'a strike', kick: 'a kick', heavy: 'a heavy', throw: 'a throw', guard: 'your guard', hop: 'a hop' };

/** What each guess looks like when your shadow acts it out. */
const REHEARSE: Pose[] = (() => {
  const w = newWorld(), f = w.f[0];
  return ACTS.map((a) => {
    f.state = 'free'; f.guard = false; f.y = 0; f.move = null;
    if (a === 'guard') f.guard = true;
    else if (a === 'hop') { f.state = 'hop'; f.t = 14; }
    else { const m = a === 'strike' ? 'jab' : a; f.state = 'attack'; f.move = m; f.t = MOVES[m].startup; }
    const p = restPose(); poseOf(f, 0, p, false); return p;
  });
})();

class Cloth {
  p: Float32Array; q: Float32Array;
  constructor(private n: number, private len: number) { this.p = new Float32Array(n * 2); this.q = new Float32Array(n * 2); }
  step(x: number, y: number, wind: number) {
    const { p, q, n, len } = this;
    if (Math.abs(p[0] - x) > 200) for (let i = 0; i < n; i++) { p[i * 2] = q[i * 2] = x; p[i * 2 + 1] = q[i * 2 + 1] = y - i * len; }
    p[0] = x; p[1] = y;
    for (let i = 1; i < n; i++) {
      const vx = (p[i * 2] - q[i * 2]) * 0.9, vy = (p[i * 2 + 1] - q[i * 2 + 1]) * 0.9;
      q[i * 2] = p[i * 2]; q[i * 2 + 1] = p[i * 2 + 1];
      p[i * 2] += vx + wind; p[i * 2 + 1] += vy - 0.45;
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
      const dx = p[i * 2] - p[i * 2 - 2], dy = p[i * 2 + 1] - p[i * 2 - 1], d = Math.max(1e-4, Math.hypot(dx, dy)), k = len / d;
      p[i * 2] = p[i * 2 - 2] + dx * k; p[i * 2 + 1] = Math.max(3, p[i * 2 - 1] + dy * k);
    }
  }
  draw(c: CanvasRenderingContext2D, width: number, colour: string) {
    c.strokeStyle = colour; c.lineCap = 'round';
    for (let i = 1; i < this.n; i++) {
      c.lineWidth = width * (1 - (i / this.n) * 0.7);
      c.beginPath(); c.moveTo(this.p[i * 2 - 2], this.p[i * 2 - 1]); c.lineTo(this.p[i * 2], this.p[i * 2 + 1]); c.stroke();
    }
  }
}

interface Puppet {
  pose: Pose; want: Pose; j: Joints; belt: Cloth; tie: Cloth;
  foot: number[]; from: number[]; to: number[]; prog: number[]; trail: Float32Array; n: number;
}
const puppet = (): Puppet => ({ pose: restPose(), want: restPose(), j: newJoints(), belt: new Cloth(10, 6.5), tie: new Cloth(7, 6), foot: [0, 0], from: [0, 0], to: [0, 0], prog: [1, 1], trail: new Float32Array(16), n: 0 });

interface Bit { life: number; max: number; x: number; y: number; vx: number; vy: number; r: number; kind: 'dust' | 'ray' | 'ring' | 'mote'; colour: string }
interface Bird { home: number; x: number; y: number; vx: number; vy: number; away: number; seed: number }

export interface View {
  round: number; fighting: boolean; title: number; reduced: boolean; winner: number;
  /** the model of you: its best guess and how sure it is */
  act: number; sure: number; shadowOn: boolean; eyes: boolean;
  keys: Set<string> | null; font: string; display: string;
}

export class Scene {
  private c: CanvasRenderingContext2D;
  private W = 1; private H = 1; private dpr = 1;
  private cam = 0; private zoom = 0; private push = 0; private shake = 0; private tod = 0; private time = 0; private flash = 0;
  private pup = [puppet(), puppet()];
  private ghost = newJoints(); private ghostPose = restPose(); private lean = 0; private ghostAct = 0;
  private bits: Bit[] = Array.from({ length: 180 }, () => ({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, r: 1, kind: 'dust', colour: '' }));
  private next = 0;
  private birds: Bird[];
  private ink = document.createElement('canvas');
  private rand = rng(99);
  private keyFade: Record<string, number> = {};

  constructor(private el: HTMLCanvasElement) {
    this.c = el.getContext('2d')!;
    this.ink.width = 2400; this.ink.height = 360;
    this.birds = Array.from({ length: 17 }, (_, i) => ({ home: (i < 9 ? 0.06 + i * 0.022 : 0.72 + (i - 9) * 0.027) + this.rand() * 0.01, x: 0, y: 0, vx: 0, vy: 0, away: 0, seed: this.rand() * 9 }));
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = this.el.clientWidth; this.H = this.el.clientHeight;
    this.el.width = Math.round(this.W * this.dpr); this.el.height = Math.round(this.H * this.dpr);
    this.zoom = 0;
  }
  clearInk() { this.ink.getContext('2d')!.clearRect(0, 0, this.ink.width, this.ink.height); }
  get night() { return this.tod > 0.7; }

  private bit(kind: Bit['kind'], x: number, y: number, vx: number, vy: number, r: number, max: number, colour: string) {
    Object.assign(this.bits[this.next], { kind, x, y, vx, vy, r, max, life: max, colour });
    this.next = (this.next + 1) % this.bits.length;
  }
  private dust(x: number, amount: number) {
    for (let i = 0; i < 10 * amount; i++) this.bit('dust', x + (this.rand() - 0.5) * 30, 3, (this.rand() - 0.5) * 5 * amount, this.rand() * 1.4, 3 + this.rand() * 7, 24 + this.rand() * 22, '#FFC48A');
  }
  /** A splash of ink that stays where it fell. */
  private splash(x: number, dir: number, size: number, colour: string) {
    const c = this.ink.getContext('2d')!, r = this.rand, px = (x + 600) * 2, py = 40 + r() * 120;
    c.fillStyle = colour; c.globalAlpha = 0.85;
    const dot = (a: number, b: number, rx: number, ry: number) => { c.beginPath(); c.ellipse(a, b, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
    for (let i = 0; i < 6; i++) dot(px + (r() - 0.5) * 36 * size, py + (r() - 0.5) * 10 * size, (8 + r() * 20) * size, (3 + r() * 7) * size);
    for (let i = 0; i < 22; i++) { const d = r() ** 2 * 190 * size, s = (1 - d / (200 * size)) * 6 * size * r() + 1; dot(px + dir * d, py + (r() - 0.5) * d * 0.4, s * 2.2, s * 0.8); }
    c.globalAlpha = 1;
  }

  events(w: World, reduced: boolean) {
    for (const e of w.ev) {
      const dir = w.f[e.who].face;
      if (e.type === 'hit' || e.type === 'break') {
        const red = e.power > 0.6;
        for (let i = 0; i < 6 + e.power * 10; i++) { const a = this.rand() * Math.PI * 2; this.bit('ray', e.x, e.y, Math.cos(a), Math.sin(a), 24 + this.rand() * 60 * e.power, 10 + this.rand() * 6, i % 3 ? '#FFF1DC' : '#9E1B10'); }
        this.bit('ring', e.x, e.y, 0, 0, 30 + e.power * 70, 14, red ? '#9E1B10' : '#FFF1DC');
        for (let i = 0; i < 12 * e.power; i++) this.bit('mote', e.x, e.y, dir * (2 + this.rand() * 9), (this.rand() - 0.3) * 8, 2 + this.rand() * 4, 30, '#140A06');
        this.splash(e.x + dir * 30, dir, 0.5 + e.power, '#140A06');
        this.flash = e.power; this.shake = 4 + e.power * 14; this.push = 0.02 + e.power * 0.07;
        if (e.power > 0.6) this.scatter();
      } else if (e.type === 'block') { this.bit('ring', e.x, e.y, 0, 0, 34, 10, '#FFF1DC'); this.shake = 3; }
      else if (e.type === 'parry') { this.bit('ring', e.x, e.y, 0, 0, 120, 26, '#FFF1DC'); this.bit('ring', e.x, e.y, 0, 0, 60, 20, '#FFF1DC'); this.push = 0.08; this.flash = 0.5; this.scatter(); }
      else if (e.type === 'slam') { this.dust(e.x, 3); this.splash(e.x, dir, 1.6, '#140A06'); this.shake = 18; this.push = 0.08; this.scatter(); }
      else if (e.type === 'land') { this.dust(e.x, e.power); if (e.power > 0.8) { this.splash(e.x, -1, 0.5, '#140A06'); this.shake = 6; } }
      else if (e.type === 'ko') { this.shake = 22; this.push = 0.16; this.flash = 1; this.scatter(); }
    }
    if (reduced) { this.shake = 0; this.push = 0; this.flash = 0; }
  }
  private scatter() {
    for (const b of this.birds) if (!b.away) { b.away = 500 + this.rand() * 200; b.vx = (b.home < 0.5 ? -1 : 1) * (0.6 + this.rand() * 2); b.vy = -1.2 - this.rand() * 2; }
  }

  /** One 60 Hz tick of everything cosmetic: poses, planted feet, cloth, particles, camera. */
  update(w: World, v: View) {
    const reduced = v.reduced;
    this.time += reduced ? 0 : 1 / 60;
    this.tod += (v.round - this.tod) * (reduced ? 1 : 0.02);
    for (let i = 0; i < 2; i++) {
      const f = w.f[i], u = this.pup[i];
      poseOf(f, this.time, u.want, v.winner === i && f.state === 'free');
      const busy = f.state === 'attack' || f.state === 'throwing' || f.state === 'thrown';
      const k = reduced || busy ? 0.82 : f.state === 'stun' || f.state === 'block' || f.state === 'parried' ? 0.6 : 0.3;
      for (let n = 0; n < POSE; n++) u.pose[n] += (u.want[n] - u.pose[n]) * k;
      this.plant(f, u);
      solve(u.pose, f.x, f.y, f.face, u.j);
      u.belt.step(u.j[J.hip * 2] - f.face * 9, u.j[J.hip * 2 + 1] + 10, reduced ? 0 : -f.face * 0.16 + Math.sin(this.time * 3 + i * 2) * 0.12);
      u.tie.step(u.j[J.head * 2] - f.face * 12, u.j[J.head * 2 + 1] + 5, reduced ? 0 : -f.face * 0.22 + Math.sin(this.time * 4.3 + i) * 0.16);
      u.trail.copyWithin(4, 0, 12);
      const end = f.move === 'kick' ? J.ftF : f.move === 'cross' || f.move === 'launch' ? J.haB : J.haF;
      u.trail[0] = u.j[end * 2]; u.trail[1] = u.j[end * 2 + 1];
      u.n = f.state === 'attack' && f.move !== 'throw' ? u.n + 1 : 0;
    }
    // your shadow leans towards what it thinks you will do next
    const f = w.f[0], u = this.pup[0], sure = v.shadowOn && f.state !== 'down' && f.state !== 'air' && f.state !== 'thrown' ? v.sure : 0;
    this.lean += (Math.min(1, Math.max(0, (sure - 0.14) / 0.32)) - this.lean) * 0.07;
    if (this.lean < 0.3 || v.act === this.ghostAct) this.ghostAct = v.act; else this.lean *= 0.85;
    const beat = reduced ? 1 : Math.min(1, Math.max(0, Math.sin(this.time * 3.4)) * 1.5);
    for (let n = 0; n < POSE; n++) this.ghostPose[n] = u.pose[n] + (REHEARSE[this.ghostAct][n] - u.pose[n]) * this.lean * beat;
    solve(this.ghostPose, f.x, f.y, f.face, this.ghost);

    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life--;
      if (b.kind === 'dust') { b.x += b.vx; b.y += b.vy; b.vx *= 0.9; b.vy *= 0.92; }
      else if (b.kind === 'mote') { b.x += b.vx; b.y += b.vy; b.vy -= 0.55; if (b.y < 3) { b.y = 3; b.vx *= 0.5; b.vy = 0; } }
    }
    if (!reduced) for (const b of this.birds) {
      if (!b.away) continue;
      b.away = Math.max(0, b.away - 1);
      if (b.away > 200) { b.x += b.vx; b.y += b.vy; b.vy += 0.008; b.vx += Math.sin(this.time + b.seed) * 0.02; }
      else { b.x *= 0.975; b.y *= 0.975; }
      if (!b.away) b.x = b.y = 0;
    }
    this.shake *= 0.84; this.push *= 0.9; this.flash *= 0.8;

    const portrait = this.H > this.W * 1.1, dist = Math.abs(w.f[0].x - w.f[1].x);
    const viewW = portrait ? Math.min(660, Math.max(350, dist * 1.15 + 150)) : Math.min(960, Math.max(660, dist * 1.25 + 420));
    const zoom = Math.min(this.W / viewW, this.H / (portrait ? 560 : 440)), mid = (w.f[0].x + w.f[1].x) / 2;
    if (!this.zoom) { this.zoom = zoom; this.cam = mid; }
    this.zoom += (zoom - this.zoom) * 0.06; this.cam += (mid - this.cam) * 0.08;
  }

  private plant(f: Fighter, u: Puppet) {
    const standing = (f.state === 'free' || f.state === 'charge' || f.state === 'block') && f.y === 0;
    for (let s = 0; s < 2; s++) {
      const n = 8 + s * 2, ideal = f.x + f.face * u.pose[n];
      if (!standing) { u.foot[s] = ideal; u.prog[s] = 1; continue; }
      if (u.prog[s] >= 1) {
        if (Math.abs(ideal - u.foot[s]) > (f.walk ? 17 : 9) && u.prog[1 - s] > 0.7) { u.from[s] = u.foot[s]; u.prog[s] = 0; }
        if (Math.abs(ideal - u.foot[s]) > 90) u.foot[s] = ideal;
      }
      if (u.prog[s] < 1) {
        u.prog[s] = Math.min(1, u.prog[s] + 1 / 8);
        u.to[s] = ideal + f.walk * 5;
        const k = u.prog[s];
        u.foot[s] = u.from[s] + (u.to[s] - u.from[s]) * k * k * (3 - 2 * k);
        u.pose[n + 1] = u.want[n + 1] + Math.sin(k * Math.PI) * 11;
      }
      u.pose[n] = (u.foot[s] - f.x) * f.face;
    }
  }

  draw(w: World, v: View) {
    const c = this.c, { W, H, dpr } = this, t = this.tod, portrait = H > W * 1.1;
    const gy = H * (portrait ? 0.56 : 0.72), s = this.zoom * (1 + this.push);
    const sx = this.shake * Math.sin(this.time * 91), sy = this.shake * Math.cos(this.time * 77) * 0.6;
    const flat = () => c.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* world space: x right, y up, ground at 0 */
    const space = () => c.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (W / 2 - this.cam * s + sx), dpr * (gy + sy));
    flat();
    const sky = c.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, tone('top', t)); sky.addColorStop(1, tone('low', t));
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    // one low sun, sinking through the match; a moon by the third round
    const sunX = W * (0.19 + 0.03 * t) - this.cam * 0.02, sunY = gy - Math.min(W, H) * (0.4 - 0.12 * Math.min(t, 1.4)), sunR = Math.min(W, H) * (0.15 - 0.045 * Math.max(0, t - 1));
    c.fillStyle = mix('#FFF1DC', '#FFA24E', v.title); if (v.title < 0.01) c.fillStyle = tone('sun', t);
    // the disc wanes to a crescent
    const wane = Math.max(0, Math.min(1, (t - 1.2) * 1.4));
    c.beginPath(); c.arc(sunX, sunY, sunR, Math.PI / 2, Math.PI * 1.5);
    c.ellipse(sunX, sunY, sunR * Math.abs(1 - 1.6 * wane), sunR, 0, Math.PI * 1.5, Math.PI / 2, wane > 0.625);
    c.fill();
    if (v.title > 0.01) {
      c.globalAlpha = v.title; c.fillStyle = '#FFF1DC'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      const size = Math.min(W * (portrait ? 0.52 : 0.4), H * 0.62);
      c.font = `400 ${size}px ${v.display}`;
      c.fillText('Tells', W / 2 - this.cam * 0.06, gy - size * (portrait ? 0.74 : 0.1));
      c.globalAlpha = 1;
    }
    for (const r of RIDGES) {
      const span = Math.max(W * 1.7, 1100), x0 = W / 2 - span / 2 - this.cam * s * r.k + sx * r.k, k = Math.min(1.5, H / 800);
      c.fillStyle = tone(r.key, t);
      c.beginPath(); c.moveTo(x0, H);
      r.pts.forEach((h, i) => c.lineTo(x0 + (i / 48) * span, gy - h * k));
      c.lineTo(x0 + span, H); c.fill();
      c.strokeStyle = tone('rim', t); c.globalAlpha = 0.35; c.lineWidth = 1.2;
      c.beginPath(); r.pts.forEach((h, i) => c.lineTo(x0 + (i / 48) * span, gy - h * k)); c.stroke(); c.globalAlpha = 1;
      if (r.key === 'mid') this.drawBirds(x0, span, gy, k, r.pts);
    }
    c.fillStyle = tone('ground', t); c.fillRect(0, gy + sy - 10 * s, W, H);
    c.fillStyle = tone('rim', t); c.globalAlpha = 0.45; c.fillRect(0, gy + sy - 10 * s, W, 1.5); c.globalAlpha = 1;
    // the ink, lying on the ground
    c.drawImage(this.ink, W / 2 + (-600 - this.cam) * s + sx, gy + sy - 12 * s, 1200 * s, 180 * s);

    // long shadows, towards us and away from the sun
    const shadow = (j: Joints, face: number, colour: string) => {
      c.setTransform(dpr * s, 0, dpr * s * 0.72, dpr * s * 0.52, dpr * (W / 2 - this.cam * s + sx), dpr * (gy + sy));
      silhouette(c, j, face, colour);
    };
    shadow(this.pup[1].j, w.f[1].face, tone('shade', t));
    shadow(this.ghost, w.f[0].face, mix(DAY.shade[Math.round(Math.min(2, t))], '#8E0F08', this.lean));
    if (v.shadowOn && this.lean > 0.35) {
      flat();
      const x = W / 2 + (w.f[0].x - this.cam) * s - 95 * s, y = gy + 34 * s;
      c.globalAlpha = Math.min(1, (this.lean - 0.35) * 3); c.fillStyle = '#FFF1DC'; c.textAlign = 'center';
      c.font = `600 ${Math.max(15, 9 * s)}px ${v.font}`;
      const text = `your shadow expects ${SAY[ACTS[this.ghostAct]]}`, half = c.measureText(text).width / 2 + 10, tx = Math.max(half, Math.min(W - half, x));
      c.fillStyle = '#140A06'; c.fillRect(tx - half, y - Math.max(15, 9 * s) - 3, half * 2, Math.max(15, 9 * s) + 12);
      c.fillStyle = '#FFF1DC'; c.fillText(text, tx, y + 1);
      c.globalAlpha = 1;
    }

    space();
    const rim = tone('rim', t);
    for (const i of [1, 0]) {
      const u = this.pup[i], f = w.f[i];
      const skin: Skin = { front: '#140A06', back: '#3A1A0C', rim, sash: i ? '#9E1B10' : '#FFF1DC', eyes: i === 1 };
      // smear: the path of the fist or foot when it is moving fast
      const tr = u.trail;
      if (u.n > 3 && Math.hypot(tr[0] - tr[8], tr[1] - tr[9]) > 30) {
        c.fillStyle = i ? '#9E1B10' : '#FFF1DC'; c.globalAlpha = 0.65;
        c.beginPath(); c.moveTo(tr[0], tr[1] + 9); c.quadraticCurveTo(tr[4], tr[5] + 9, tr[12], tr[13]); c.quadraticCurveTo(tr[4], tr[5] - 9, tr[0], tr[1] - 9); c.fill();
        c.globalAlpha = 1;
      }
      u.tie.draw(c, 7, skin.sash);
      drawBody(c, u.j, f.face, skin);
      u.belt.draw(c, 11, skin.sash);
      if (f.state === 'charge' || (f.move === 'heavy' && f.charged && f.t < MOVES.heavy.startup)) {
        const full = Math.min(1, f.charge / 30), x = u.j[J.haB * 2], y = u.j[J.haB * 2 + 1];
        c.strokeStyle = full >= 1 ? '#9E1B10' : '#FFF1DC'; c.lineWidth = 2 + full * 3;
        c.beginPath(); c.arc(x, y, 26 - full * 14 + Math.sin(this.time * 30) * full * 2, 0, Math.PI * 2 * full); c.stroke();
      }
      if (skin.eyes && v.eyes) {
        const x = u.j[J.head * 2] + f.face * 5, y = u.j[J.head * 2 + 1] - 2, h = Math.max(0.9, 3.6 - v.sure * 5);
        c.fillStyle = '#FFF1DC';
        for (const dx of [-1.5, 7]) { c.beginPath(); c.ellipse(x + f.face * dx, y, 3, h, -f.face * v.sure * 0.5, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = '#FFF1DC'; c.lineWidth = 2.4; c.globalAlpha = 0.9;
        c.beginPath(); c.arc(u.j[J.head * 2], u.j[J.head * 2 + 1], 23, Math.PI / 2 - Math.PI * 2 * Math.min(1, v.sure * 1.4), Math.PI / 2); c.stroke(); c.globalAlpha = 1;
      }
    }
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      const k = b.life / b.max;
      if (b.kind === 'dust') { c.fillStyle = b.colour; c.globalAlpha = k * 0.6; c.beginPath(); c.arc(b.x, b.y, b.r * (1.6 - k), 0, Math.PI * 2); c.fill(); }
      else if (b.kind === 'mote') { c.fillStyle = b.colour; c.globalAlpha = k; c.beginPath(); c.ellipse(b.x, b.y, b.r * 1.8, b.r * 0.8, Math.atan2(b.vy, b.vx), 0, Math.PI * 2); c.fill(); }
      else if (b.kind === 'ray') { c.strokeStyle = b.colour; c.globalAlpha = k; c.lineWidth = 5 * k; c.beginPath(); c.moveTo(b.x + b.vx * b.r * (1.2 - k), b.y + b.vy * b.r * (1.2 - k)); c.lineTo(b.x + b.vx * b.r * (1.5 - k * 0.5), b.y + b.vy * b.r * (1.5 - k * 0.5)); c.stroke(); }
      else { c.strokeStyle = b.colour; c.globalAlpha = k; c.lineWidth = 7 * k + 1; c.beginPath(); c.arc(b.x, b.y, b.r * (1 - k * k * 0.8), 0, Math.PI * 2); c.stroke(); }
    }
    c.globalAlpha = 1;
    flat();
    if (this.flash > 0.04) { c.fillStyle = '#FFF1DC'; c.globalAlpha = this.flash * 0.22; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    if (v.keys) this.drawKeys(v.keys, v.font);
  }

  private drawBirds(x0: number, span: number, gy: number, k: number, pts: readonly number[]) {
    const c = this.c;
    c.strokeStyle = '#140A06'; c.lineWidth = 1.8; c.lineCap = 'round';
    for (const b of this.birds) {
      const at = b.home * 48, i = Math.floor(at), h = pts[i] + (pts[i + 1] - pts[i]) * (at - i);
      const x = x0 + b.home * span + b.x, y = gy - h * k - 3 + b.y;
      const flap = b.away ? Math.sin(this.time * 17 + b.seed) * 5 : 2.5;
      c.beginPath(); c.moveTo(x - 7, y - flap); c.quadraticCurveTo(x - 3, y - 3, x, y); c.quadraticCurveTo(x + 3, y - 3, x + 7, y - flap); c.stroke();
    }
  }

  /** The keys, painted on the ground until each has been used. */
  private drawKeys(used: Set<string>, font: string) {
    const c = this.c, list: [string, string, string][] = [['move', 'A D', 'move'], ['hop', 'W', 'hop'], ['down', 'S', 'crouch'], ['strike', 'J', 'strike'], ['kick', 'K', 'kick'], ['throw', 'L', 'throw'], ['heavy', 'I', 'heavy, hold'], ['guard', 'Space', 'guard']];
    const gap = Math.min(112, (this.W - 40) / list.length), y = this.H - 74;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    list.forEach(([id, key, what], i) => {
      const a = (this.keyFade[id] = Math.max(0, (this.keyFade[id] ?? 1) - (used.has(id) ? 0.02 : 0)));
      if (!a) return;
      const x = this.W / 2 + (i - (list.length - 1) / 2) * gap, w = key.length > 1 ? 62 : 36;
      c.globalAlpha = a; c.fillStyle = '#FFF1DC'; c.beginPath(); c.roundRect(x - w / 2, y - 18, w, 34, 7); c.fill();
      c.fillStyle = '#140A06'; c.fillRect(x - w / 2 + 3, y + 16, w - 6, 3);
      c.font = `700 17px ${font}`; c.fillText(key, x, y);
      c.fillStyle = '#FFF1DC'; c.font = `600 15px ${font}`; c.fillText(what, x, y + 34);
    });
    c.globalAlpha = 1; c.textBaseline = 'alphabetic';
  }

  /** Every move at six frames. */
  sheet(font: string) {
    const c = this.c, { W, H, dpr } = this, w = newWorld(), f = w.f[0], pose = restPose(), j = newJoints();
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#FF8A3D'; c.fillRect(0, 0, W, H);
    const cols = W > H ? 3 : 1, rows = Math.ceil(SHEET.length / cols), cw = W / cols, ch = H / rows, s = Math.min(ch / 235, cw / 6 / 150);
    SHEET.forEach(([name, set], n) => {
      const ox = (n % cols) * cw, oy = Math.floor(n / cols) * ch + ch - 8;
      for (let k = 0; k < 6; k++) {
        Object.assign(f, newWorld().f[0]); set(f, k); poseOf(f, k / 3, pose, false);
        solve(pose, 0, f.y, 1, j);
        c.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (ox + (k + 0.5) * (cw / 6)), dpr * oy);
        drawBody(c, j, 1, { front: '#140A06', back: '#3A1A0C', rim: '#FFD9A6', sash: '#FFF1DC', eyes: false });
        c.fillStyle = '#140A06'; c.fillRect(-60, -1, 120, 1.5);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#140A06'; c.textAlign = 'left'; c.font = `600 13px ${font}`; c.fillText(name, ox + 6, oy - ch + 20);
    });
  }
}
