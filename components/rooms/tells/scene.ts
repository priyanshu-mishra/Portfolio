/** Everything you see: the low sun, the ridges, the crowd, the ground that keeps the marks, the two fighters and your shadow. */
import { J, POSE, Ragdoll, drawBody, kit, newJoints, poseOf, restPose, silhouette, solve, spin, type Joints, type Pose } from './body';
import { MOVES, STYLES, type MoveId } from './data';
import { newWorld, rng, tuned, SLAM_AT, type Fighter, type World } from './logic';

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

const SAY = ['a jab or cross', 'a power punch', 'a low kick', 'a high kick', 'a knee or elbow', 'a grab', 'your guard', 'you to move'];

/** What each guess looks like when your shadow acts it out: the move, or the state, to strike a pose from. */
const REHEARSE: (MoveId | 'guard' | 'slip')[] = ['jab', 'hook', 'lowKick', 'bodyKick', 'knee', 'clinch', 'guard', 'slip'];

class Cloth {
  p: Float32Array; q: Float32Array;
  constructor(private n: number, private len: number) { this.p = new Float32Array(n * 2); this.q = new Float32Array(n * 2); }
  step(x: number, y: number, wind: number) {
    const { p, q, n, len } = this;
    if (Math.abs(p[0] - x) > 200) for (let i = 0; i < n; i++) { p[i * 2] = q[i * 2] = x; p[i * 2 + 1] = q[i * 2 + 1] = y - i * len; }
    p[0] = x; p[1] = y;
    for (let i = 1; i < n; i++) {
      const vx = (p[i * 2] - q[i * 2]) * 0.88, vy = (p[i * 2 + 1] - q[i * 2 + 1]) * 0.88;
      q[i * 2] = p[i * 2]; q[i * 2 + 1] = p[i * 2 + 1];
      p[i * 2] += vx + wind; p[i * 2 + 1] += vy - 0.6;
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
      const dx = p[i * 2] - p[i * 2 - 2], dy = p[i * 2 + 1] - p[i * 2 - 1], d = Math.max(1e-4, Math.hypot(dx, dy)), k = len / d;
      p[i * 2] = p[i * 2 - 2] + dx * k; p[i * 2 + 1] = Math.max(3, p[i * 2 - 1] + dy * k);
    }
  }
  draw(c: CanvasRenderingContext2D, width: number, colour: string) {
    c.strokeStyle = colour; c.lineCap = 'round';
    for (let i = 1; i < this.n; i++) {
      c.lineWidth = width * (1 - (i / this.n) * 0.5);
      c.beginPath(); c.moveTo(this.p[i * 2 - 2], this.p[i * 2 - 1]); c.lineTo(this.p[i * 2], this.p[i * 2 + 1]); c.stroke();
    }
  }
}

interface Puppet {
  pose: Pose; want: Pose; j: Joints; prev: Joints; shown: Joints; doll: Ragdoll; wasDown: boolean; rise: number;
  belt: Cloth; tail: Cloth; whip: number; whipV: number; foot: number[]; from: number[]; prog: number[]; trail: Float32Array; n: number; push: number;
}
const puppet = (): Puppet => ({ pose: restPose(), want: restPose(), j: newJoints(), prev: newJoints(), shown: newJoints(), doll: new Ragdoll(), wasDown: false, rise: 0, belt: new Cloth(6, 6), tail: new Cloth(6, 6), whip: 0, whipV: 0, foot: [0, 0], from: [0, 0], prog: [1, 1], trail: new Float32Array(16), n: 0, push: 0 });

interface Bit { life: number; max: number; x: number; y: number; vx: number; vy: number; r: number; kind: 'dust' | 'ray' | 'ring' | 'mote' | 'sweat'; colour: string }
interface Bird { home: number; x: number; y: number; vx: number; vy: number; away: number; seed: number }
interface Word { life: number; x: number; y: number; text: string; big: boolean }

export interface View {
  round: number; fighting: boolean; title: number; reduced: boolean; winner: number;
  /** the model of you: its best guess and how sure it is */
  act: number; sure: number; shadowOn: boolean; hitboxes: boolean; font: string; display: string;
}

/** A row of heads and shoulders, painted once. */
function crowdStrip(seed: number, colour: string, rim: string) {
  const el = document.createElement('canvas'), c = el.getContext('2d')!, r = rng(seed);
  el.width = 1200; el.height = 90;
  for (let x = 8; x < 1200; x += 17 + r() * 15) {
    const h = 30 + r() * 24, w = 11 + r() * 5, hat = r();
    for (const [col, dx] of [[rim, -1.5], [colour, 0]] as const) {
      c.fillStyle = col; c.beginPath();
      c.ellipse(x + dx, 90 - h, 6.5, 7.5, 0, 0, Math.PI * 2);
      c.ellipse(x + dx, 90 - h + 26, w, 19, 0, 0, Math.PI * 2);
      c.rect(x + dx - w, 90 - h + 26, w * 2, 40);
      if (hat > 0.82) c.ellipse(x + dx, 90 - h - 6, 11, 3, 0, 0, Math.PI * 2);
      if (hat < 0.12) { c.moveTo(x + dx, 90 - h + 14); c.rect(x + dx + 8, 90 - h - 14, 4, 28); }
      c.fill();
    }
  }
  return el;
}

export class Scene {
  private c: CanvasRenderingContext2D;
  private W = 1; private H = 1; private dpr = 1;
  private cam = 0; private zoom = 0; private push = 0; private shake = 0; private tod = 0; private time = 0; private flash = 0; private cheer = 0;
  private pup = [puppet(), puppet()];
  private ghost = newJoints(); private ghostPose = restPose(); private ghostWant = restPose(); private lean = 0; private ghostAct = 0; private rehearsal = newWorld().f[0];
  private bits: Bit[] = Array.from({ length: 220 }, () => ({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, r: 1, kind: 'dust', colour: '' }));
  private words: Word[] = [];
  private next = 0;
  private birds: Bird[];
  private ink = document.createElement('canvas');
  private crowd = [crowdStrip(3, '#4A1A0C', '#C4501C'), crowdStrip(8, '#2A0E08', '#A53E16')];
  private rand = rng(99);

  constructor(private el: HTMLCanvasElement) {
    this.c = el.getContext('2d')!;
    this.ink.width = 2400; this.ink.height = 360;
    this.birds = Array.from({ length: 13 }, (_, i) => ({ home: (i < 7 ? 0.08 + i * 0.024 : 0.72 + (i - 7) * 0.031) + this.rand() * 0.01, x: 0, y: 0, vx: 0, vy: 0, away: 0, seed: this.rand() * 9 }));
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = this.el.clientWidth; this.H = this.el.clientHeight;
    this.el.width = Math.round(this.W * this.dpr); this.el.height = Math.round(this.H * this.dpr);
    this.zoom = 0;
  }
  clear() { this.ink.getContext('2d')!.clearRect(0, 0, this.ink.width, this.ink.height); this.words.length = 0; this.pup = [puppet(), puppet()]; this.zoom = 0; }
  get night() { return this.tod > 0.7; }

  private bit(kind: Bit['kind'], x: number, y: number, vx: number, vy: number, r: number, max: number, colour: string) {
    Object.assign(this.bits[this.next], { kind, x, y, vx, vy, r, max, life: max, colour });
    this.next = (this.next + 1) % this.bits.length;
  }
  private dust(x: number, amount: number) {
    for (let i = 0; i < 9 * amount; i++) this.bit('dust', x + (this.rand() - 0.5) * 40, 3, (this.rand() - 0.5) * 5 * amount, this.rand() * 1.4, 3 + this.rand() * 7, 24 + this.rand() * 22, '#FFC48A');
  }
  /** Scuffs that stay where someone was put down or caught. */
  private scuff(x: number, dir: number, size: number) {
    const c = this.ink.getContext('2d')!, r = this.rand, px = (x + 600) * 2, py = 40 + r() * 110;
    c.fillStyle = '#5A1D10'; c.globalAlpha = 0.45;
    for (let i = 0; i < 14; i++) { const d = r() * 90 * size; c.beginPath(); c.ellipse(px + dir * d, py + (r() - 0.5) * 24, (4 + r() * 16) * size, (1.5 + r() * 3) * size, 0, 0, Math.PI * 2); c.fill(); }
    c.globalAlpha = 1;
  }
  private say(x: number, y: number, text: string, big = false) {
    // one word at a time in any one place, so they never print over each other
    this.words = this.words.filter((o) => Math.abs(o.x - x) > 110 || (o.big && !big));
    if (this.words.some((o) => Math.abs(o.x - x) <= 110)) return;
    this.words.push({ life: 48, x, y, text, big });
  }

  events(w: World, reduced: boolean) {
    for (const e of w.ev) {
      const dir = w.f[e.who].face, other = this.pup[1 - e.who];
      if (e.note) this.say(e.x, e.y + 50, e.note, e.type === 'parry' || e.type === 'break');
      if (e.type === 'hit' || e.type === 'break') {
        for (let i = 0; i < 3 + e.power * 8; i++) { const a = this.rand() * Math.PI * 2; this.bit('ray', e.x, e.y, Math.cos(a), Math.sin(a), 18 + this.rand() * 50 * e.power, 8 + this.rand() * 6, i % 3 ? '#FFF1DC' : '#9E1B10'); }
        this.bit('ring', e.x, e.y, 0, 0, 24 + e.power * 56, 12, '#FFF1DC');
        for (let i = 0; i < 16 * e.power; i++) this.bit('sweat', e.x, e.y, dir * (1.5 + this.rand() * 7), (this.rand() - 0.2) * 7, 1.2 + this.rand() * 1.8, 34, '#FFF1DC');
        // the head goes the way the blow was travelling
        other.whipV += (e.y > 135 ? 0.22 : 0.06) * (0.4 + e.power) * (-dir * w.f[1 - e.who].face);
        other.push = dir;
        this.flash = e.power * 0.7; this.shake = 2 + e.power * 11; this.push = e.power > 0.55 ? 0.03 + e.power * 0.08 : 0.01;
        if (e.power > 0.55) { this.scatter(); this.cheer = Math.max(this.cheer, e.power); this.scuff(e.x, dir, e.power); }
      } else if (e.type === 'block') { this.bit('ring', e.x, e.y, 0, 0, 28, 9, '#FFF1DC'); this.shake = 2 + e.power * 2; other.whipV += 0.03 * -dir * w.f[1 - e.who].face; }
      else if (e.type === 'parry') { this.bit('ring', e.x, e.y, 0, 0, 110, 24, '#FFF1DC'); this.bit('ring', e.x, e.y, 0, 0, 56, 18, '#FFF1DC'); this.push = 0.07; this.flash = 0.5; this.cheer = 0.7; }
      else if (e.type === 'slam') { this.dust(e.x, 3); this.scuff(e.x, dir, 1.6); this.shake = 16; this.push = 0.08; this.scatter(); this.cheer = 1; other.push = dir; }
      else if (e.type === 'step') this.dust(e.x, e.power * 0.7);
      else if (e.type === 'escape') { this.cheer = 0.6; this.dust(e.x, 0.6); }
      else if (e.type === 'evade') this.cheer = Math.max(this.cheer, 0.3);
      else if (e.type === 'ko') { this.shake = 20; this.push = 0.16; this.flash = 1; this.cheer = 1.4; this.scatter(); }
    }
    if (reduced) { this.shake = 0; this.push = 0; this.flash = 0; this.cheer = 0; }
  }
  private scatter() {
    for (const b of this.birds) if (!b.away) { b.away = 500 + this.rand() * 200; b.vx = (b.home < 0.5 ? -1 : 1) * (0.6 + this.rand() * 2); b.vy = -1.2 - this.rand() * 2; }
  }

  /** One 60 Hz tick of everything cosmetic. */
  update(w: World, v: View) {
    const reduced = v.reduced;
    this.time += reduced ? 0 : 1 / 60;
    this.tod += (v.round - this.tod) * (reduced ? 1 : 0.02);
    for (let i = 0; i < 2; i++) {
      const f = w.f[i], u = this.pup[i];
      poseOf(f, reduced ? 0 : this.time + i * 1.7, u.want, v.winner === i && f.state === 'free');
      const quick = f.state === 'attack' || f.state === 'throwing' || f.state === 'thrown' || f.state === 'slip' || f.state === 'clinch' || f.state === 'top' || f.state === 'under';
      const k = reduced ? 1 : quick ? 0.8 : f.state === 'stun' || f.state === 'block' || f.state === 'parried' ? 0.6 : 0.26;
      for (let n = 0; n < POSE; n++) u.pose[n] += (u.want[n] - u.pose[n]) * k;
      this.plant(f, u);
      u.whipV += -u.whip * 0.11; u.whipV *= 0.82; u.whip = reduced ? 0 : Math.max(-1, Math.min(1.2, u.whip + u.whipV));
      u.prev.set(u.shown);
      solve(u.pose, f.x, 0, f.face, u.j, STYLES[f.style].scale, u.whip);
      if (f.state === 'thrown' && f.t < SLAM_AT) {
        // carried over and turned: a hip throw goes all the way round, the others fall back
        const k2 = f.t / SLAM_AT, arc = f.move === 'hipThrow' ? 120 : f.move === 'trip' ? 24 : 36;
        spin(u.j, f.face * k2 * k2 * (f.move === 'hipThrow' ? 4.4 : 1.4));
        for (let n = 1; n < 34; n += 2) u.j[n] = Math.max(4, u.j[n] + Math.sin(Math.PI * k2) * arc - (f.move === 'takedown' ? 40 * k2 : 0));
      }
      const down = f.state === 'down';
      if (down && !u.wasDown) u.doll.start(u.shown[1] ? u.shown : u.j, u.prev[1] ? u.prev : u.j, u.push * 5.5, 2.4);
      u.wasDown = down;
      if (down) { u.doll.step(); for (let n = 0; n < 34; n += 2) u.doll.j[n] += (f.x - u.doll.j[0]) * 0.06; u.shown.set(u.doll.j); u.rise = 1; }
      else if ((f.state === 'getup' || f.state === 'roll') && u.rise > 0) {
        // back from the floor: blend the loose body into the posed one
        u.rise = Math.max(0, u.rise - 1 / 12);
        for (let n = 0; n < 34; n++) u.shown[n] = u.j[n] + (u.doll.j[n] - u.j[n]) * u.rise;
      } else { u.shown.set(u.j); u.rise = 0; }
      const head = J.head * 2, hip = J.hip * 2;
      u.belt.step(u.shown[hip] + f.face * 6, u.shown[hip + 1] + 8, reduced ? 0 : -f.face * 0.12 + Math.sin(this.time * 3 + i * 2) * 0.1);
      u.tail.step(u.shown[hip] + f.face * 10, u.shown[hip + 1] + 8, reduced ? 0 : -f.face * 0.08 + Math.sin(this.time * 3.7 + i) * 0.1);
      // sweat shaken loose from a tired head
      if (!reduced && f.stam < 40 && this.rand() < 0.07) this.bit('sweat', u.shown[head] + f.face * 8, u.shown[head + 1] + 4, f.face * this.rand(), this.rand(), 1.4, 30, '#FFF1DC');
      u.trail.copyWithin(4, 0, 12);
      const move = f.move ? MOVES[f.move] : null, end = move?.fam === 'kick' ? J.ftB : f.move === 'jab' || f.move === 'hook' ? J.haF : J.haB;
      u.trail[0] = u.shown[end * 2]; u.trail[1] = u.shown[end * 2 + 1];
      u.n = f.state === 'attack' && move && move.fam !== 'grab' ? u.n + 1 : 0;
    }
    // your shadow leans towards what it thinks you will do next
    const f = w.f[0], u = this.pup[0], sure = v.shadowOn && f.state !== 'down' && f.state !== 'thrown' && f.state !== 'under' && f.state !== 'top' ? v.sure : 0;
    this.lean += (Math.min(1, Math.max(0, (sure - 0.16) / 0.3)) - this.lean) * 0.07;
    if (this.lean < 0.3 || v.act === this.ghostAct) this.ghostAct = v.act; else this.lean *= 0.85;
    const g = this.rehearsal, what = REHEARSE[this.ghostAct];
    g.style = f.style; g.face = f.face; g.guard = what === 'guard'; g.move = null;
    if (what === 'guard') g.state = 'free';
    else if (what === 'slip') { g.state = 'slip'; g.t = 10; }
    else { g.state = 'attack'; g.move = what; g.t = tuned(g, MOVES[what]).startup; }
    poseOf(g, 0, this.ghostWant, false);
    const beat = reduced ? 1 : Math.min(1, Math.max(0, Math.sin(this.time * 3.4)) * 1.5);
    for (let n = 0; n < POSE; n++) this.ghostPose[n] = u.pose[n] + (this.ghostWant[n] - u.pose[n]) * this.lean * beat;
    solve(this.ghostPose, f.x, 0, f.face, this.ghost, STYLES[f.style].scale);

    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life--;
      if (b.kind === 'dust') { b.x += b.vx; b.y += b.vy; b.vx *= 0.9; b.vy *= 0.92; }
      else if (b.kind === 'mote' || b.kind === 'sweat') { b.x += b.vx; b.y += b.vy; b.vy -= 0.45; if (b.y < 3) { b.y = 3; b.vx *= 0.5; b.vy = 0; } }
    }
    for (const word of this.words) { word.life--; if (!reduced) word.y += 0.5; }
    while (this.words.length && this.words[0].life <= 0) this.words.shift();
    if (!reduced) for (const b of this.birds) {
      if (!b.away) continue;
      b.away = Math.max(0, b.away - 1);
      if (b.away > 200) { b.x += b.vx; b.y += b.vy; b.vy += 0.008; b.vx += Math.sin(this.time + b.seed) * 0.02; }
      else { b.x *= 0.975; b.y *= 0.975; }
      if (!b.away) b.x = b.y = 0;
    }
    this.shake *= 0.84; this.push *= 0.9; this.flash *= 0.8; this.cheer *= 0.975;

    const portrait = this.H > this.W * 1.1, dist = Math.abs(w.f[0].x - w.f[1].x);
    const viewW = portrait ? Math.min(640, Math.max(330, dist * 1.15 + 150)) : Math.min(940, Math.max(600, dist * 1.25 + 380));
    const zoom = Math.min(this.W / viewW, this.H / (portrait ? 560 : 420)), mid = (w.f[0].x + w.f[1].x) / 2;
    if (!this.zoom) { this.zoom = zoom; this.cam = mid; }
    this.zoom += (zoom - this.zoom) * 0.06; this.cam += (mid - this.cam) * 0.08;
  }

  /** Feet stay where they are put and step only when the body has moved off them. */
  private plant(f: Fighter, u: Puppet) {
    const standing = f.state === 'free' || f.state === 'block' || f.state === 'stun' || f.state === 'parried';
    for (let s = 0; s < 2; s++) {
      const n = 8 + s * 2, ideal = f.x + f.face * u.pose[n];
      if (!standing) { u.foot[s] = ideal; u.prog[s] = 1; continue; }
      if (u.prog[s] >= 1) {
        if (Math.abs(ideal - u.foot[s]) > (f.walk ? 17 : 10) && u.prog[1 - s] > 0.7) { u.from[s] = u.foot[s]; u.prog[s] = 0; }
        if (Math.abs(ideal - u.foot[s]) > 80) u.foot[s] = ideal;
      }
      if (u.prog[s] < 1) {
        u.prog[s] = Math.min(1, u.prog[s] + 1 / 8);
        const k = u.prog[s];
        u.foot[s] = u.from[s] + (ideal + f.walk * 5 - u.from[s]) * k * k * (3 - 2 * k);
        u.pose[n + 1] = u.want[n + 1] + Math.sin(k * Math.PI) * 10;
      }
      u.pose[n] = (u.foot[s] - f.x) * f.face;
    }
  }

  draw(w: World, v: View) {
    const c = this.c, { W, H, dpr } = this, t = this.tod, portrait = H > W * 1.1;
    const gy = H * (portrait ? 0.56 : 0.74), s = this.zoom * (1 + this.push);
    const sx = this.shake * Math.sin(this.time * 91), sy = this.shake * Math.cos(this.time * 77) * 0.6;
    const flat = () => c.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* world space: x right, y up, ground at 0 */
    const space = () => c.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (W / 2 - this.cam * s + sx), dpr * (gy + sy));
    flat();
    const sky = c.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, tone('top', t)); sky.addColorStop(1, tone('low', t));
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    // one low sun, sinking through the match; a moon by the third round
    const sunX = W * (0.19 + 0.03 * t) - this.cam * 0.02, sunY = gy - Math.min(W, H) * (0.42 - 0.12 * Math.min(t, 1.4)), sunR = Math.min(W, H) * (0.14 - 0.04 * Math.max(0, t - 1));
    c.fillStyle = tone('sun', t); c.globalAlpha = 1 - v.title; // the name has the sky to itself
    const wane = Math.max(0, Math.min(1, (t - 1.2) * 1.4));
    c.beginPath(); c.arc(sunX, sunY, sunR, Math.PI / 2, Math.PI * 1.5);
    c.ellipse(sunX, sunY, sunR * Math.abs(1 - 1.6 * wane), sunR, 0, Math.PI * 1.5, Math.PI / 2, wane > 0.625);
    c.fill(); c.globalAlpha = 1;
    if (v.title > 0.01) {
      c.globalAlpha = v.title; c.fillStyle = '#FFF1DC'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      const size = Math.min(W * (portrait ? 0.5 : 0.36), H * 0.54);
      c.font = `400 ${size}px ${v.display}`;
      c.fillText('Tells', W / 2 - this.cam * 0.06, gy - size * (portrait ? 0.72 : 0.22));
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
    // two rows of onlookers, the nearer one moving faster past the camera
    this.crowd.forEach((strip, n) => {
      const k = 0.62 + n * 0.16, h = 72 * s * (0.82 + n * 0.22), wide = h * (1200 / 90);
      const hop = v.reduced ? 0 : Math.abs(Math.sin(this.time * (7 + n * 2) + n)) * this.cheer * 9 * s;
      let x = ((-this.cam * s * k + n * 137) % wide) - wide + sx * k;
      const y = gy + sy - h - (16 - n * 8) * s - hop;
      for (; x < W; x += wide) c.drawImage(strip, x, y, wide + 1, h);
    });
    c.fillStyle = tone('ground', t); c.fillRect(0, gy + sy - 10 * s, W, H);
    c.fillStyle = tone('rim', t); c.globalAlpha = 0.7; c.fillRect(0, gy + sy - 10 * s, W, 2.5); c.globalAlpha = 1;
    // ringside posts and two ropes
    c.strokeStyle = '#140A06'; c.lineWidth = 2.5 * s; c.globalAlpha = 0.5;
    for (const h of [38, 62]) { c.beginPath(); c.moveTo(0, gy + sy - h * s); c.lineTo(W, gy + sy - h * s); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = '#140A06';
    for (let p = -720; p <= 720; p += 240) c.fillRect(W / 2 + (p - this.cam) * s * 0.94 + sx - 3 * s, gy + sy - 76 * s, 6 * s, 68 * s);
    c.drawImage(this.ink, W / 2 + (-600 - this.cam) * s + sx, gy + sy - 12 * s, 1200 * s, 180 * s);

    // long shadows, towards us and away from the sun
    const shadow = (j: Joints, colour: string) => {
      c.setTransform(dpr * s, 0, dpr * s * 0.6, dpr * s * 0.42, dpr * (W / 2 - this.cam * s + sx), dpr * (gy + sy));
      silhouette(c, j, colour);
    };
    shadow(this.pup[1].shown, tone('shade', t));
    shadow(this.ghost, mix(DAY.shade[Math.round(Math.min(2, t))], '#8E0F08', this.lean));
    if (v.shadowOn && this.lean > 0.35) {
      flat();
      const size = Math.max(15, 9 * s), y = Math.min(H - (portrait ? 270 : 60), gy + 50 * s);
      c.globalAlpha = Math.min(1, (this.lean - 0.35) * 3); c.textAlign = 'center';
      c.font = `600 ${size}px ${v.font}`;
      const text = `your shadow expects ${SAY[this.ghostAct]}`, half = c.measureText(text).width / 2 + 10, tx = Math.max(half, Math.min(W - half, W / 2 + (w.f[0].x - this.cam) * s - 80 * s));
      c.fillStyle = '#140A06'; c.fillRect(tx - half, y - size - 3, half * 2, size + 12);
      c.fillStyle = '#FFF1DC'; c.fillText(text, tx, y + 1);
      c.globalAlpha = 1;
    }

    space();
    const rim = tone('rim', t);
    // whoever is on top, or attacking, is drawn last
    const front = w.f[1].state === 'attack' || w.f[1].state === 'top' || w.f[1].state === 'throwing' ? 1 : 0;
    for (const i of [1 - front, front]) {
      const u = this.pup[i], f = w.f[i], look = kit(f.style, i);
      const tr = u.trail;
      if (!v.reduced && u.n > 3 && Math.hypot(tr[0] - tr[8], tr[1] - tr[9]) > 34) {
        c.fillStyle = i ? '#9E1B10' : '#FFF1DC'; c.globalAlpha = 0.5;
        c.beginPath(); c.moveTo(tr[0], tr[1] + 9); c.quadraticCurveTo(tr[4], tr[5] + 9, tr[12], tr[13]); c.quadraticCurveTo(tr[4], tr[5] - 9, tr[0], tr[1] - 9); c.fill();
        c.globalAlpha = 1;
      }
      drawBody(c, u.shown, f.face, f.style, look, rim, f.state === 'stun' || f.state === 'stagger' || f.stam < 25 ? 1.4 : 0);
      if (look.belt) { u.belt.draw(c, 6, look.belt); u.tail.draw(c, 6, look.belt); }
      // a glint on the fist or foot as a strike loads: the tell the other fighter gets
      if (f.state === 'attack' && f.move) {
        const m = MOVES[f.move], T = tuned(f, m);
        if (f.t < T.startup && m.startup >= 13) {
          const end = m.fam === 'kick' ? J.ftB : J.haB, x = u.shown[end * 2], y = u.shown[end * 2 + 1], k = f.t / T.startup, r = 18 - 10 * k;
          c.strokeStyle = '#FFF1DC'; c.lineWidth = 2.5; c.beginPath();
          for (let n = 0; n < 4; n++) { const a = n * Math.PI / 2 + 0.6; c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9)); }
          c.stroke();
        }
      }
      if (v.hitboxes) this.boxes(f);
      // the one that is learning shows how sure it is, as a ring filling round its head
      if (i === 1 && v.shadowOn && v.sure > 0.05 && f.state !== 'down') {
        c.strokeStyle = '#FFF1DC'; c.lineWidth = 2.4; c.globalAlpha = 0.8;
        c.beginPath(); c.arc(u.shown[J.head * 2], u.shown[J.head * 2 + 1], 22, Math.PI / 2 - Math.PI * 2 * Math.min(1, v.sure * 1.4), Math.PI / 2); c.stroke(); c.globalAlpha = 1;
      }
    }
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      const k = b.life / b.max;
      if (b.kind === 'dust') { c.fillStyle = b.colour; c.globalAlpha = k * 0.6; c.beginPath(); c.arc(b.x, b.y, b.r * (1.6 - k), 0, Math.PI * 2); c.fill(); }
      else if (b.kind === 'mote' || b.kind === 'sweat') { c.fillStyle = b.colour; c.globalAlpha = k * 0.9; c.beginPath(); c.ellipse(b.x, b.y, b.r * 1.8, b.r * 0.8, Math.atan2(b.vy, b.vx), 0, Math.PI * 2); c.fill(); }
      else if (b.kind === 'ray') { c.strokeStyle = b.colour; c.globalAlpha = k; c.lineWidth = 4 * k; c.beginPath(); c.moveTo(b.x + b.vx * b.r * (1.2 - k), b.y + b.vy * b.r * (1.2 - k)); c.lineTo(b.x + b.vx * b.r * (1.5 - k * 0.5), b.y + b.vy * b.r * (1.5 - k * 0.5)); c.stroke(); }
      else { c.strokeStyle = b.colour; c.globalAlpha = k; c.lineWidth = 6 * k + 1; c.beginPath(); c.arc(b.x, b.y, b.r * (1 - k * k * 0.8), 0, Math.PI * 2); c.stroke(); }
    }
    c.globalAlpha = 1;
    flat();
    if (v.fighting) for (const word of this.words) {
      const x = Math.max(70, Math.min(W - 70, W / 2 + (word.x - this.cam) * s)), y = Math.max(150, gy - word.y * s);
      c.globalAlpha = Math.min(1, word.life / 16); c.textAlign = 'center';
      c.font = `400 ${word.big ? 40 : 26}px ${v.display}`;
      c.lineWidth = 5; c.strokeStyle = '#140A06'; c.lineJoin = 'round'; c.strokeText(word.text, x, y);
      c.fillStyle = '#FFF1DC'; c.fillText(word.text, x, y);
      c.globalAlpha = 1;
    }
    if (this.flash > 0.04) { c.fillStyle = '#FFF1DC'; c.globalAlpha = this.flash * 0.2; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  }

  /** Training: what can be hit, and where the strike reaches while it is live. */
  private boxes(f: Fighter) {
    const c = this.c, low = f.low || f.state === 'slip' ? 140 : f.state === 'down' || f.state === 'under' ? 30 : f.state === 'top' ? 110 : 190;
    c.lineWidth = 1.5; c.strokeStyle = '#FFF1DC'; c.setLineDash([5, 4]); c.strokeRect(f.x - 24, 0, 48, low); c.setLineDash([]);
    if (f.state !== 'attack' || !f.move) return;
    const m = MOVES[f.move], t = tuned(f, m), live = f.t >= t.startup && f.t < t.startup + t.active;
    const y = m.height === 'low' ? 30 : m.height === 'high' ? 158 : 115;
    c.fillStyle = live ? '#9E1B10' : '#FFF1DC'; c.globalAlpha = live ? 0.75 : 0.25;
    c.fillRect(Math.min(f.x, f.x + f.face * t.reach), y - 9, t.reach, 18); c.globalAlpha = 1;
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

}
