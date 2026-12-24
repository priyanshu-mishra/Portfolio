/**
 * The stave is the stage: five lines come in from the left as an ordinary stave and bend into the five curved
 * rows of an orchestra, seen from the conductor's stand. Notes travel along them to the player who sounds them.
 */
import { CLEF_PATH } from './files';
import { clamp, mod, type Sec } from './music';

const INK = '#101114', RED = '#D00F3C', PALE = '#B4B8BA', PAPER = '#F4F6F5';
const TAU = Math.PI * 2;

/** [section, row from the conductor outwards, angle in degrees: 180 is far left]. */
const SEATS: [Sec, number, number][] = [];
const sit = (p: Sec, row: number, ...angles: number[]) => angles.forEach((a) => SEATS.push([p, row, a]));
sit('vn1', 0, 146, 126, 106); sit('va', 0, 78, 56); sit('vc', 0, 34, 14);
sit('vn1', 1, 149, 135, 121); sit('vn2', 1, 106, 91); sit('va', 1, 74, 60, 46); sit('vc', 1, 32, 19, 6);
sit('vn1', 2, 148, 137); sit('vn2', 2, 126, 115, 104); sit('fl', 2, 94, 83); sit('ob', 2, 73, 63); sit('va', 2, 52); sit('vc', 2, 41, 30); sit('cb', 2, 17, 7);
sit('harp', 3, 146); sit('hpd', 3, 133); sit('hn', 3, 120, 111, 102, 93); sit('cl', 3, 82, 73); sit('bn', 3, 63, 54); sit('cb', 3, 38, 29, 20, 11);
sit('glock', 4, 138); sit('timp', 4, 123); sit('bd', 4, 109); sit('snare', 4, 97); sit('cym', 4, 86); sit('tpt', 4, 74, 66, 58); sit('tbn', 4, 47, 39, 31); sit('tba', 4, 20);

interface Pt { x: number; y: number }
export interface Sounding { m: number; age: number; d: number }
export interface Look {
  time: number; calm: boolean;
  /** What each section is sounding right now, and how soon notes are due. */
  on: Partial<Record<Sec, Sounding>>;
  due: { p: Sec; u: number; m: number; k: number }[];
  seats: Partial<Record<Sec, 'lead' | 'rest'>>;
  /** While listening: the heard pitch so far. */
  heard: { t: number; m: number | null }[] | null;
  baton: { x: number; y: number };
  /** Room to leave clear on the left for the words. */
  inset: number;
}

export class Stage {
  private g: CanvasRenderingContext2D;
  private w = 1; private h = 1; private s = 1;
  private lines: { pts: Pt[]; len: number[] }[] = [];
  private seats: (Pt & { p: Sec; row: number; at: number })[] = [];
  private cx = 0; private cy = 0; private inset = 0;
  constructor(private el: HTMLCanvasElement) { this.g = el.getContext('2d')!; }

  size() {
    const { clientWidth: w, clientHeight: h } = this.el; if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.el.width = Math.round(w * dpr); this.el.height = Math.round(h * dpr); this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w; this.h = h;
    const wide = (w - this.inset) / h > 1.1;
    this.cx = this.inset ? this.inset + (w - this.inset) * 0.51 : w * (wide ? 0.55 : 0.53); this.cy = h - clamp(h * 0.09, 36, 90);
    const RX = Math.min(w - this.cx - (wide ? 28 : 6), this.cx - this.inset - (wide ? 40 : 8)) * 1.02, RY = Math.min(this.cy - clamp(h * 0.08, 24, 80), RX * (wide ? 1.05 : 2));
    this.s = clamp(Math.min(RX / 560, RY / 470), 0.42, 1.9);
    const radius = (row: number) => 0.32 + 0.17 * row, gap = 4 + 8 * this.s, y0 = this.cy - RY * 0.15;
    this.lines = [0, 1, 2, 3, 4].map((row) => {
      const rx = RX * radius(row), ry = RY * radius(row), th = (154 * Math.PI) / 180;
      const join = { x: this.cx + rx * Math.cos(th), y: this.cy - ry * Math.sin(th) }, tx = rx * Math.sin(th), ty = ry * Math.cos(th), tl = Math.hypot(tx, ty), a = { x: -12, y: y0 + (4 - row) * gap };
      const L = clamp(((a.y - join.y) * tl) / Math.abs(ty), 24 * this.s, Math.min(join.x * 0.45, 190 * this.s));
      const b = { x: join.x * 0.55, y: a.y }, c = { x: join.x - (tx / tl) * L, y: join.y - (ty / tl) * L };
      const pts: Pt[] = [];
      for (let i = 0; i < 30; i++) { const u = i / 30, v = 1 - u; pts.push({ x: v ** 3 * a.x + 3 * v * v * u * b.x + 3 * v * u * u * c.x + u ** 3 * join.x, y: v ** 3 * a.y + 3 * v * v * u * b.y + 3 * v * u * u * c.y + u ** 3 * join.y }); }
      for (let deg = 154; deg >= 2; deg -= 2) pts.push({ x: this.cx + rx * Math.cos((deg * Math.PI) / 180), y: this.cy - ry * Math.sin((deg * Math.PI) / 180) });
      const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      return { pts, len };
    });
    this.seats = SEATS.map(([p, row, deg]) => {
      const x = this.cx + RX * radius(row) * Math.cos((deg * Math.PI) / 180), y = this.cy - RY * radius(row) * Math.sin((deg * Math.PI) / 180);
      const l = this.lines[row]; let best = 0; for (let i = 30; i < l.pts.length; i++) if (Math.hypot(l.pts[i].x - x, l.pts[i].y - y) < Math.hypot(l.pts[best].x - x, l.pts[best].y - y)) best = i;
      return { p, row, x, y, at: l.len[best] };
    }).sort((a, b) => a.y - b.y);
  }

  /** The section under a point, if a player is close. */
  hit(x: number, y: number) {
    let best: Sec | null = null, d = Math.max(26, 30 * this.s);
    for (const s of this.seats) { const k = Math.hypot(s.x - x, s.y - 14 * this.s - y); if (k < d) { d = k; best = s.p; } }
    return best;
  }

  private along(row: number, dist: number) {
    const { pts, len } = this.lines[row]; let i = 1; while (i < len.length - 1 && len[i] < dist) i++;
    const u = clamp((dist - len[i - 1]) / (len[i] - len[i - 1] || 1), 0, 1);
    return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u };
  }

  draw(v: Look) {
    if (!this.lines.length || v.inset !== this.inset) { this.inset = v.inset; this.size(); if (!this.lines.length) return; }
    const { g, w, h, s } = this;
    g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
    g.lineCap = g.lineJoin = 'round';
    if (v.heard) return this.listening(v.heard);
    g.strokeStyle = INK; g.lineWidth = Math.max(0.8, s); g.globalAlpha = 0.5; g.beginPath();
    for (const l of this.lines) { g.moveTo(l.pts[0].x, l.pts[0].y); for (const p of l.pts) g.lineTo(p.x, p.y); }
    g.stroke(); g.globalAlpha = 1;
    // Clef at the head of the stave.
    const mid = this.lines[2].pts[0].y, gap = 4 + 8 * s;
    g.save(); g.translate(14 + 8 * s, mid); g.scale(gap / 8, gap / 8); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(new Path2D(CLEF_PATH.treble)); g.restore();

    for (const seat of this.seats) this.player(seat, v);
    if (!v.calm) {
      const taken = new Set<string>();
      for (const n of v.due) {
        const who = this.seats.filter((q) => q.p === n.p); if (!who.length) continue;
        const seat = who[n.k % who.length], key = `${seat.row}.${Math.round(n.u * 30)}`; if (taken.has(key)) continue; taken.add(key);
        const at = this.along(seat.row, seat.at * clamp(n.u, 0, 1));
        g.fillStyle = g.strokeStyle = n.u > 0.55 ? RED : INK; g.beginPath(); g.ellipse(at.x, at.y, 5.5 * s + 1, 4 * s + 0.8, -0.35, 0, TAU); g.fill();
        g.lineWidth = 1.4; g.beginPath(); g.moveTo(at.x + 5 * s + 0.6, at.y); g.lineTo(at.x + 5 * s + 0.6, at.y - 18 * s - 4); g.stroke();
      }
    }
    this.conductor(v);
  }

  private listening(heard: NonNullable<Look['heard']>) {
    const { g, w, h } = this, gap = clamp(h * 0.035, 10, 26), mid = h * 0.56, left = Math.min(70, w * 0.1), right = w - 16;
    g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(0, mid + i * gap); g.lineTo(w, mid + i * gap); } g.stroke();
    g.save(); g.translate(left / 2, mid); g.scale(gap / 8, gap / 8); g.lineWidth = 1.6; g.stroke(new Path2D(CLEF_PATH.treble)); g.restore();
    const now = heard.at(-1)?.t ?? 0, span = w < 600 ? 6 : 10, from = Math.max(0, now - span);
    // Whatever octave you hum in, the line is drawn on the stave.
    const sung = heard.flatMap((p) => p.m ?? []), centre = sung.length ? sung.reduce((a, b) => a + b, 0) / sung.length : 71, shift = Math.round((71 - centre) / 12) * 12;
    g.strokeStyle = RED; g.lineWidth = Math.max(3, gap * 0.28); g.beginPath();
    let pen = false, tip: Pt | null = null;
    for (const p of heard) {
      if (p.t < from) continue;
      if (p.m === null) { pen = false; continue; }
      const x = left + ((p.t - from) / span) * (right - left), y = mid - (p.m + shift - 71) * gap * 0.29;
      if (pen) g.lineTo(x, y); else g.moveTo(x, y);
      pen = true; tip = { x, y };
    }
    g.stroke();
    if (tip && heard.at(-1)!.m !== null) { g.fillStyle = INK; g.beginPath(); g.ellipse(tip.x, tip.y, gap * 0.62, gap * 0.46, -0.35, 0, TAU); g.fill(); }
  }

  private conductor(v: Look) {
    const { g, s, cx, cy } = this, k = s * 1.5, bx = cx, by = cy + 16 * k;
    const tx = bx + 16 * k + (v.baton.x - 0.5) * 30 * k, ty = by - 30 * k + (v.baton.y - 0.5) * 34 * k;
    g.fillStyle = INK; g.strokeStyle = INK;
    g.beginPath(); g.arc(bx, by - 30 * k, 7 * k, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(bx - 14 * k, by - 21 * k); g.lineTo(bx + 14 * k, by - 21 * k); g.lineTo(bx + 9 * k, by + 4 * k); g.lineTo(bx + 4 * k, by + 4 * k); g.lineTo(bx, by - 4 * k); g.lineTo(bx - 4 * k, by + 4 * k); g.lineTo(bx - 9 * k, by + 4 * k); g.fill();
    g.lineWidth = 4 * k; g.beginPath(); g.moveTo(bx + 11 * k, by - 18 * k); g.lineTo(tx, ty); g.moveTo(bx - 11 * k, by - 18 * k); g.lineTo(bx - 24 * k, by - 16 * k - (v.baton.y < 0.5 ? (0.5 - v.baton.y) * 20 * k : 0)); g.stroke();
    g.strokeStyle = RED; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + 14 * k + (v.baton.x - 0.5) * 16 * k, ty - 14 * k + (v.baton.y - 0.5) * 18 * k); g.stroke();
  }

  private player(seat: Stage['seats'][number], v: Look) {
    const { g } = this, p = seat.p, n = v.on[p], on = !!n, state = v.seats[p];
    const face = seat.x < this.cx ? 1 : -1, move = on && !v.calm;
    const age = n?.age ?? 9, hit = move ? Math.max(0, 1 - age * 5) : 0, sway = move ? Math.sin(v.time * clamp(5 / Math.max(0.2, n!.d), 2.5, 13) + seat.x) : 0;
    const tool = on ? RED : PALE, dress = on ? INK : PALE;
    g.save(); g.translate(seat.x, seat.y); g.scale(this.s * face, this.s);
    if (state === 'rest') g.globalAlpha = 0.35;
    const line = (w: number, c: string, ...q: number[]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); };
    const oval = (x: number, y: number, rx: number, ry: number, c: string, rot = 0, stroke = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); if (stroke) { g.strokeStyle = c; g.lineWidth = stroke; g.stroke(); } else { g.fillStyle = c; g.fill(); } };
    const shape = (c: string, ...q: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.fill(); };
    if (state === 'lead') oval(0, 9, 16, 4.5, RED);
    const stands = p === 'cb' || p === 'timp' || p === 'bd' || p === 'cym' || p === 'snare' || p === 'glock';
    if (!stands) line(1.5, dress, -9, -6, -9, 10, -9, -2, 2, -2, 2, 10);
    else line(3, dress, -5, -2, -6, 10, -5, -2, -1, 10);
    // Head, coat, shirt front.
    const lean = move ? sway * 0.8 : 0;
    oval(-4 + lean, -30, 6, 6.5, dress);
    shape(dress, -12 + lean, -21, 4 + lean, -21, 3, -2, -10, -2);
    shape(PAPER, -2 + lean, -21, 2 + lean, -21, 0, -12);
    const arm = (x: number, y: number) => line(3, dress, -4 + lean, -18, x, y);
    switch (p) {
      case 'vn1': case 'vn2': case 'va': {
        const big = p === 'va' ? 1.18 : 1;
        line(2 * big, tool, 4, -20, 17, -25); oval(2, -19, 7 * big, 4.2 * big, tool, -0.35); arm(14, -23);
        const b = sway * 7; line(1.2, on ? INK : PALE, -3 + b * 0.5, -28 + b * 0.8, 9 + b * 0.5, -8 + b * 0.8); arm(3 + b * 0.5, -17 + b * 0.8);
        break;
      }
      case 'vc': case 'cb': {
        const k = p === 'cb' ? 1.4 : 1;
        line(2.2, tool, 7, -6 * k, 3, -34 * k); oval(8, -2, 6.5 * k, 8 * k, tool, -0.15); oval(7, -13 * k, 4.5 * k, 5.5 * k, tool, -0.15); line(1, INK, 9, 6 * k, 10, 10);
        const b = sway * 8; line(1.3, on ? INK : PALE, -4 + b, -7, 18 + b, -9); arm(-2 + b, -7); arm(5, -28);
        break;
      }
      case 'fl': line(3, tool, -3, -25, 21, -27); arm(5, -24); arm(13, -25); break;
      case 'ob': case 'cl': line(p === 'cl' ? 3.6 : 2.8, tool, -1, -26, 13, -6 - (hit * 2)); shape(tool, 11, -9, 18, -4, 11, -3); arm(5, -18); arm(9, -12); break;
      case 'bn': line(4.5, tool, 10, -2, -10, -46); line(1.2, tool, -3, -26, 2, -30); arm(1, -14); arm(3, -24); break;
      case 'hn': oval(4, -12, 9, 9, tool, 0, 2.6); oval(4, -12, 4.5, 4.5, tool, 0, 1.6); oval(-6, -5, 4, 7, tool, 0.8); line(2, tool, 1, -20, -1, -27); arm(9, -11); break;
      case 'tpt': { const up = on ? -4 : 1; line(2.4, tool, 0, -26, 18, -26 + up); shape(tool, 16, -27 + up, 25, -32 + up, 25, -20 + up); line(1.4, tool, 7, -26, 7, -22, 13, -22); arm(9, -23 + up / 2); break; }
      case 'tbn': { const slide = on ? 8 + (mod(12 - n!.m, 12) / 12) * 18 : 12; line(2, tool, -2, -27, slide + 8, -20, slide + 8, -15, -1, -22); shape(tool, -4, -34, -15, -40, -13, -27); line(2, tool, -2, -27, -12, -33); arm(slide, -17); break; }
      case 'tba': oval(4, -9, 8, 11, tool, 0, 3); shape(tool, 3, -20, -1, -44 - hit * 3, 18, -44 - hit * 3, 11, -20); arm(9, -8); break;
      case 'harp': { g.strokeStyle = tool; g.lineWidth = 2.6; g.beginPath(); g.moveTo(5, 8); g.lineTo(5, -38); g.quadraticCurveTo(14, -48, 27, -31); g.lineTo(5, 8); g.stroke(); for (let i = 0; i < 4; i++) { const x = 9 + i * 4.5, y = -40 + i * 2.6, wob = move && i === n!.m % 4 ? Math.sin(v.time * 60) * 1.4 : 0; line(0.8, on ? INK : PALE, x, y, x + wob, (y + 1 - i * 6) / 2, x, 1 - i * 6); } arm(11 + sway * 3, -16); break; }
      case 'hpd': shape(tool, 4, -12, 30, -12, 30, -22, 16, -18); line(2, tool, 8, -12, 8, 10, 27, -12, 27, 10); line(2.4, on ? INK : PALE, 0, -12, 12, -12); arm(4 + sway * 2, -13 - hit * 2); break;
      case 'glock': { for (let i = 0; i < 6; i++) line(3.4, i === mod(n?.m ?? -1, 6) && on ? INK : tool, 4 + i * 5, -14 - 0, 4 + i * 5, -4 + i); line(1.2, tool, 3, -2, 32, 2, 32, 10); const x = 6 + mod(n?.m ?? 2, 6) * 5; line(1.4, dress, 2, -20, x, -24 + hit * 9); oval(x, -24 + hit * 9, 2.6, 2.6, tool); break; }
      case 'timp': for (const x of [8, 25]) { g.fillStyle = tool; g.beginPath(); g.ellipse(x, -9, 9, 10, 0, 0, Math.PI); g.fill(); oval(x, -9, 9, 2.6 + (move ? Math.abs(Math.sin(v.time * 45)) * hit : 0), on ? INK : PALE, 0, 1.2); line(1.2, tool, x, 0, x, 10); const y = -26 + (((n?.m ?? 0) + x) % 2 ? hit : 1 - hit) * (move ? 14 : 4); line(1.4, dress, x - 12, -28, x, y); oval(x, y, 2.8, 2.8, on ? INK : PALE); } break;
      case 'snare': shape(tool, 5, -14, 23, -14, 23, -4, 5, -4); oval(14, -14, 9, 2.8, on ? INK : PALE, 0, 1.2); line(1.2, tool, 9, -4, 6, 10, 19, -4, 22, 10); line(1.4, dress, 0, -22, 11, -18 + hit * 4); line(1.4, dress, 2, -26, 18, -21 + (move ? Math.abs(Math.sin(v.time * 30)) * 5 : 0)); break;
      case 'bd': oval(17, -13, 9 + hit * 1.5, 17 + hit * 1.5, tool, 0, 3); line(1.4, tool, 12, 0, 10, 10, 22, 0, 24, 10); line(1.8, dress, -2, -18, 9 - (1 - hit) * 6, -14); oval(9 - (1 - hit) * 6, -14, 3.4, 3.4, on ? INK : PALE); break;
      case 'cym': { const open = move ? 1 - hit : on ? 0.3 : 0.6; for (const side of [-1, 1]) { const x = 11 + side * (2 + open * 8); oval(x, -22, 2.6, 12, tool, side * open * 0.4); arm(x, -22); } break; }
    }
    g.restore();
  }
}
