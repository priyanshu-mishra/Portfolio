import { reducedMotion } from '@/lib/prefs';
import { MAX_OPS, OpList, makeRenderer, type Job, type Renderer, type Target } from './gl';
import { PATTERNS, decode, drop, encode, pattern, snap, swirl, tines, MAX_HASH, type Op, type Step } from './logic';
import { renderPrint, type Layer } from './print';

export type Tool = 'drop' | 'stylus' | 'rake' | 'comb' | 'swirl';
export interface Print { id: number; layers: Layer[]; url: string; ratio: number; arriving?: boolean }
export interface State { tool: Tool; ink: number; say: string; prints: Print[]; lifting: boolean; canUndo: boolean; under: number; drops: number; strokes: number; showing: number; wavy: boolean }

interface Anim { at: number; ms: number; back: number }
interface Held { id: number; i: number; kind: Tool; sx: number; sy: number; x: number; y: number; t0: number; v: number; vel: number; goal: number; up: boolean; made: boolean; angle: number; locked: boolean; turn: number; last: number; swings: number[]; side: number }
interface Lift { phase: 'lay' | 'wait' | 'peel' | 'finish' | 'back' | 'fly'; t: number; w: number; h: number; layers: Layer[]; auto: boolean; ready: boolean; cx: number; cy: number; qx: number; qy: number; tx: number; ty: number; fromX: number; fromY: number; slot: DOMRect | null; lastDrip: number }

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Past the mark and back: the bath is thick and keeps moving after the tool stops. */
const settle = (t: number, back: number) => 1 + (back + 1) * (t - 1) ** 3 + back * (t - 1) ** 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const TINES: Record<'stylus' | 'rake' | 'comb', { count: number; sharp: number }> = { stylus: { count: 1, sharp: 0.035 }, rake: { count: 17, sharp: 0.03 }, comb: { count: 43, sharp: 0.012 } };

export interface Engine {
  setTool(t: Tool): void; setInk(i: number): void; lift(): void; undo(): void; fresh(): void; show(i: number): void;
  save(p: Print): Promise<void>; backdrop(p: Print): Promise<string | null>; again(p: Print): void; spread(by: number): void; wave(): void;
  dispose(): void;
}

export function makeEngine(host: HTMLElement, well: HTMLElement, slot: (i: number) => DOMRect | null, emit: (s: State) => void): Engine | null {
  const canvas = document.createElement('canvas');
  const made = makeRenderer(canvas);
  if (!made) return null;
  const r: Renderer = made, gl = r.gl;
  host.appendChild(canvas);
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');

  const list = new OpList(gl);
  let ops: Op[] = [], marks: number[] = [];
  const saved: { ops: Op[]; marks: number[] }[] = [];
  const anims = new Map<number, Anim>();
  let held: Held | null = null, lifting: Lift | null = null, skim = -1;
  let tool: Tool = 'drop', ink = 0, say = '', under: Print | null = null, prints: Print[] = [], nextId = 1, wavy = false, showing = -1;
  const spacing = { rake: 0.22, comb: 0.055, stylus: 1 };
  let queue: Step[] = [], queueAt = 0, attract = false, attractNext = 0, attractPattern = 0;
  let alive = true, dirty = true, raf = 0, prev = 0, clock = 0;
  let W = 1, H = 1, dpr = 1, U = 1, bath = { x: 0, y: 0, w: 1, h: 1 };
  let base: Target = r.target(2, 2), back: Target = r.target(2, 2), baked = 0, job: Job | null = null;
  const bmin: [number, number] = [0, 0], bsize: [number, number] = [1, 1];
  const ripples = new Float32Array(40); let rip = 0;
  const pointer = { x: 0, y: 0, over: false, lift: 1 };
  const pinch = new Map<number, [number, number]>();
  let kx = 0, ky = 0, keys = false, hashTimer = 0;

  const still = () => reducedMotion();
  const counts = () => ({ drops: ops.filter((o) => o[0] === 0).length, strokes: ops.filter((o) => o[0] !== 0).length });
  const publish = () => emit({ tool, ink, say, prints: prints.slice(), lifting: !!lifting, canUndo: ops.length > 0 || saved.length > 0 || !!lifting, under: under?.id ?? 0, showing, wavy, ...counts() });
  const tell = (s: string) => { say = s; publish(); };
  const ripple = (x: number, y: number, s: number) => { if (!still()) { ripples.set([x, y, 0, s], (rip = (rip + 1) % 10) * 4); } };

  /* ------------------------------------------------------------------ the list of operations */
  const writeAll = () => { for (let i = 0; i < ops.length; i++) list.set(i, ops[i]); };
  const forget = () => { baked = 0; job = null; dirty = true; };
  const hash = () => {
    clearTimeout(hashTimer);
    hashTimer = window.setTimeout(() => {
      const s = encode(ops);
      history.replaceState(history.state, '', ops.length && s.length <= MAX_HASH ? `#m=${s}` : location.pathname + location.search);
    }, 600);
  };
  const push = (op: Op, ms: number, back = 0) => {
    if (ops.length >= MAX_OPS) { tell('The bath is full. Lift the print, or take fresh water.'); return -1; }
    const i = ops.push(op) - 1;
    if (ms && !still()) anims.set(i, { at: clock, ms, back }); else list.set(i, op);
    dirty = true; hash();
    return i;
  };
  /** Operations before this one never change again, so they can be baked. */
  const settled = () => { let k = held?.made ? held.i : ops.length; for (const i of anims.keys()) k = Math.min(k, i); return k; };

  /* ------------------------------------------------------------------ layout */
  const resize = () => {
    const a = host.getBoundingClientRect(), b = well.getBoundingClientRect();
    if (!a.width || !b.width) return;
    W = a.width; H = a.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    bath = { x: b.left - a.left + 13, y: b.top - a.top + 13, w: b.width - 26, h: b.height - 26 };
    U = Math.min(bath.w, bath.h);
    const m = 0.08, max = r.maxSize;
    bsize[0] = bath.w / U + 2 * m; bsize[1] = bath.h / U + 2 * m;
    bmin[0] = -bsize[0] / 2; bmin[1] = -bsize[1] / 2;
    const k = Math.min(U * dpr, max / Math.max(...bsize));
    r.free(base); r.free(back);
    base = r.target(Math.round(bsize[0] * k), Math.round(bsize[1] * k)); back = r.target(base.w, base.h);
    forget();
  };
  const bathPoint = (cx: number, cy: number) => [(cx - bath.x - bath.w / 2) / U, (cy - bath.y - bath.h / 2) / U] as const;
  /** The sheet laid on the water: most of the bath, never longer than three by two. */
  const sheet = () => {
    let w = (bath.w / U) * 0.47, h = (bath.h / U) * 0.465;
    w = Math.min(w, h * 2); h = Math.min(h, w * 1.45);
    return { w, h };
  };

  /* ------------------------------------------------------------------ hands */
  const finishHeld = () => {
    if (!held) return;
    const h = held; held = null;
    if (h.made) {
      const op = ops[h.i];
      op[op[0] === 0 ? 3 : 4] = h.goal;
      ops[h.i] = snap(op); list.set(h.i, ops[h.i]); hash();
    }
    dirty = true; publish();
  };
  const stopShow = () => { queue = []; attract = false; showing = -1; };
  const down = (cx: number, cy: number, id: number) => {
    if (lifting) return grab(cx, cy);
    if (cx < bath.x || cy < bath.y || cx > bath.x + bath.w || cy > bath.y + bath.h || skim >= 0) return;
    if (attract || queue.length) { stopShow(); say = 'Your turn. The ink stays where it is.'; }
    finishHeld();
    say = HINTS[tool];
    const [x, y] = bathPoint(cx, cy);
    held = { id, i: -1, kind: tool, sx: x, sy: y, x, y, t0: clock, v: 0, vel: 0, goal: 0, up: false, made: false, angle: 0, locked: false, turn: 0, last: 0, swings: [], side: 0 };
    if (tool === 'drop') {
      marks.push(ops.length);
      held.goal = 0.06;
      held.i = push(drop(x, y, 0, ink), 0);
      held.made = held.i >= 0;
      if (still()) held.v = held.goal;
      ripple(x, y, 0.55);
    }
    publish();
  };
  const move = (cx: number, cy: number) => {
    const [x, y] = bathPoint(cx, cy);
    pointer.x = x; pointer.y = y; pointer.over = cx >= bath.x && cy >= bath.y && cx <= bath.x + bath.w && cy <= bath.y + bath.h;
    dirty = true;
    if (lifting) { if (lifting.phase === 'peel') { lifting.tx = x; lifting.ty = y; } return; }
    const h = held;
    if (!h || h.up) return;
    const px = h.x, py = h.y;
    h.x = x; h.y = y;
    const dx = x - h.sx, dy = y - h.sy, d = Math.hypot(dx, dy);
    if (h.kind === 'drop') {
      // moved while pressed: flick fine speckles along the way
      if (d > 0.035) { h.goal = Math.max(h.v, 0.03); h.up = true; }
      return;
    }
    if (h.kind === 'swirl') {
      if (d < 0.02) return;
      const a = Math.atan2(dy, dx);
      if (h.made) { let da = a - Math.atan2(py - h.sy, px - h.sx); da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI; h.turn += da; }
      else { marks.push(ops.length); h.i = push(swirl(h.sx, h.sy, d, 0, 0.06), 0); h.made = h.i >= 0; }
      if (h.made) { ops[h.i][3] = Math.max(ops[h.i][3], d); h.goal = h.turn; }
      return;
    }
    const t = TINES[h.kind], sp = spacing[h.kind];
    if (!h.made) {
      if (d < 0.02) return;
      marks.push(ops.length);
      h.angle = Math.atan2(dy, dx);
      h.i = push(tines(h.sx, h.sy, h.angle, 0, sp, t.count, t.sharp), 0);
      h.made = h.i >= 0;
      if (!h.made) return;
    }
    // the stroke takes its direction from the first stretch of the drag, then holds it
    if (!h.locked) { h.angle = Math.atan2(dy, dx); h.locked = d > 0.14; ops[h.i][3] = h.angle; }
    const mx = Math.cos(h.angle), my = Math.sin(h.angle), along = dx * mx + dy * my, off = dy * mx - dx * my;
    h.goal = along;
    // swing the comb from side to side and it cuts waves
    if (h.locked && Math.abs(off) > 0.02) {
      const side = Math.sign(off);
      if (side !== h.side) { h.side = side; h.swings.push(Math.abs(off), along); }
      else if (Math.abs(off) > h.swings[h.swings.length - 2]) h.swings[h.swings.length - 2] = Math.abs(off);
    }
    const n = h.swings.length / 2;
    if (n < 2 && !wavy) return;
    let amp = 0.05, len = 0.3;
    if (n >= 2) {
      let a = 0; for (let i = 0; i < n; i++) a += h.swings[2 * i];
      amp = clamp(a / n, 0.02, 0.09);
      len = clamp((2 * Math.abs(h.swings[2 * n - 1] - h.swings[1])) / (n - 1), 0.12, 0.6);
    }
    ops[h.i][8] = amp; ops[h.i][9] = len;
  };
  const up = () => {
    if (lifting) { if (lifting.phase === 'peel') release(); return; }
    if (!held) return;
    held.up = true; held.id = -2;
    if (!held.made) held = null;
    else if (held.kind === 'drop') held.goal = Math.max(held.goal, 0.06);
  };

  /** Speckles, and the spring that lets ink and tools follow the hand a moment late. */
  const stepHeld = (dt: number) => {
    const h = held;
    if (!h) return;
    if (h.kind === 'drop' && !h.up) h.goal = Math.min(0.3, Math.sqrt(0.06 ** 2 + 0.014 * ((clock - h.t0) / 1000)));
    if (!h.made) return;
    const op = ops[h.i];
    if (still()) { h.v = h.goal; h.vel = 0; }
    else {
      const k = h.kind === 'drop' ? 260 : 150, c = h.kind === 'drop' ? 21 : 17;
      for (let s = 0; s < 2; s++) { h.vel += (k * (h.goal - h.v) - c * h.vel) * (dt / 2); h.v += h.vel * (dt / 2); }
    }
    list.set(h.i, op, 1);
    const value = op[0] === 0 ? 3 : 4, keep = op[value];
    op[value] = h.kind === 'drop' ? Math.max(h.v, 0) : h.v;
    list.set(h.i, op); op[value] = keep;
    dirty = true;
    if (h.up && Math.abs(h.goal - h.v) < 2e-4 && Math.abs(h.vel) < 4e-3) finishHeld();
    else if (h.kind !== 'drop' && !h.up && Math.abs(h.vel) > 0.25 && clock - h.last > 90) { h.last = clock; ripple(h.x, h.y, 0.35 * Math.min(1, Math.abs(h.vel))); }
  };
  let raining = 0, rainX = 0, rainY = 0, rainT = 0, rained = false;
  const startRain = (id: number) => { raining = tool === 'drop' && held ? id : 0; rainX = pointer.x; rainY = pointer.y; rained = false; };
  const rain = () => {
    if (!raining || clock - rainT < 24) return;
    const d = Math.hypot(pointer.x - rainX, pointer.y - rainY);
    if (d < (rained ? 0.012 : 0.035)) return;
    rained = true; rainT = clock; rainX = pointer.x; rainY = pointer.y;
    for (let k = 0; k < 2; k++) push(snap(drop(pointer.x + (Math.random() - 0.5) * 0.09, pointer.y + (Math.random() - 0.5) * 0.09, 0.005 + Math.random() ** 2 * 0.02, ink)), 220, 2.2);
    if (Math.random() < 0.3) ripple(pointer.x, pointer.y, 0.2);
  };

  /* ------------------------------------------------------------------ lifting a print */
  const lift = (auto = false) => {
    if (lifting || skim >= 0) return;
    if (!auto) stopShow();
    finishHeld(); raining = 0;
    if (!ops.length) return tell('There is no ink on the water yet.');
    anims.forEach((_, i) => list.set(i, ops[i])); anims.clear(); queue = [];
    const size = sheet(), layers = [...(under?.layers ?? []), { ops: ops.slice(), ...size }];
    const L: Lift = { phase: 'lay', t: 0, ...size, layers, auto, ready: false, cx: size.w, cy: size.h, qx: 0, qy: 0, tx: 0, ty: 0, fromX: 0, fromY: 0, slot: null, lastDrip: 0 };
    lifting = L; dirty = true;
    renderPrint(r, layers, 1600, false, () => alive && lifting === L).then((img) => { if (img && lifting === L) { r.sheetImage(img); L.ready = true; dirty = true; if (still()) hang(L); } });
    tell('Laying the paper.');
  };
  const captured = () => { saved.push({ ops: ops.slice(), marks: marks.slice() }); if (saved.length > 6) saved.shift(); ops = []; marks = []; anims.clear(); forget(); hash(); };
  const hang = async (L: Lift) => {
    // made large and scaled down here: fine combing shimmers if the browser does the shrinking
    const big = await renderPrint(r, L.layers, 1200, true, () => alive);
    if (!big || lifting !== L) return;
    const img = document.createElement('canvas');
    img.width = 340; img.height = Math.round((340 * big.height) / big.width);
    const x = img.getContext('2d')!;
    x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, img.width, img.height);
    if (ops.length) captured();
    const print: Print = { id: nextId++, layers: L.layers, url: img.toDataURL(), ratio: L.w / L.h };
    prints = [...prints, print].slice(-6); under = null; lifting = null; dirty = true;
    tell(L.auto && attract ? 'A print, hung up to dry. Tap the water to make your own.' : 'Hung up to dry. Choose it to save it.');
    if (attract) attractNext = clock + 2200;
  };
  const corner = (L: Lift, sx: number, sy: number) => { L.cx = sx * L.w; L.cy = sy * L.h; };
  const startPeel = (L: Lift, x: number, y: number) => {
    L.phase = 'peel'; L.qx = L.cx; L.qy = L.cy; L.tx = x; L.ty = y; L.t = 0;
    captured();
    tell('Pull it across, then let go.');
  };
  const grab = (cx: number, cy: number) => {
    const L = lifting!;
    if (!L.ready || (L.phase !== 'wait' && !(L.phase === 'lay' && L.t > 0.9))) return;
    const [x, y] = bathPoint(cx, cy);
    if (Math.abs(x) > L.w + 0.08 || Math.abs(y) > L.h + 0.08) return;
    stopShow(); L.auto = false;
    corner(L, x < 0 ? -1 : 1, y < 0 ? -1 : 1);
    startPeel(L, x, y);
  };
  /** How far the dragged corner must travel for the whole sheet to have turned over. */
  const whole = (L: Lift, ux: number, uy: number) => {
    let far = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) far = Math.max(far, (L.cx - sx * L.w) * ux + (L.cy - sy * L.h) * uy);
    return 2 * far + 0.02;
  };
  const pull = (L: Lift, far: boolean) => {
    let dx = L.cx - L.qx, dy = L.cy - L.qy, d = Math.hypot(dx, dy);
    // nobody can fold a sheet outwards from its own corner
    if (d < 1e-4 || dx * L.cx + dy * L.cy <= 0) { const l = Math.hypot(L.cx, L.cy); dx = L.cx / l; dy = L.cy / l; d = 1e-4; } else { dx /= d; dy /= d; }
    L.fromX = L.qx; L.fromY = L.qy;
    const reach = whole(L, dx, dy);
    L.tx = far ? L.cx - dx * reach : L.cx; L.ty = far ? L.cy - dy * reach : L.cy;
    L.phase = far ? 'finish' : 'back'; L.t = 0;
    return d / reach;
  };
  const release = () => {
    const L = lifting!;
    const dx = L.cx - L.tx, dy = L.cy - L.ty, d = Math.hypot(dx, dy);
    const far = d > 0.18 * whole(L, dx / Math.max(d, 1e-4), dy / Math.max(d, 1e-4));
    pull(L, far);
    if (!far) tell('A little further, then let go.');
  };
  const autoPeel = (L: Lift) => {
    corner(L, 1, 1);
    startPeel(L, L.cx, L.cy);
    L.qx = L.cx; L.qy = L.cy; L.tx = -L.w * 0.3; L.ty = -L.h * 0.1;
    L.auto = true;
  };
  const stepLift = (dt: number) => {
    const L = lifting!;
    dirty = true;
    if (L.phase === 'lay') {
      L.t += dt / 1.25;
      if (clock - L.lastDrip > 150 && L.t < 1) { L.lastDrip = clock; ripple(-L.w + 2 * L.w * ease(Math.min(L.t, 1)), (Math.random() - 0.5) * L.h, 0.5); }
      if (L.t >= 1 && L.ready) { L.phase = 'wait'; L.t = 0; tell('Take a corner of the paper and peel.'); }
    } else if (L.phase === 'wait') {
      L.t += dt;
      if (L.t > (L.auto ? 0.5 : 4.5)) autoPeel(L);
    } else if (L.phase === 'peel') {
      // wet paper is heavy: it comes a little behind the finger
      const k = 1 - Math.exp(-dt / (L.auto ? 0.28 : 0.055));
      L.qx += (L.tx - L.qx) * k; L.qy += (L.ty - L.qy) * k;
      if (L.auto) { L.t += dt; if (L.t > 1.1) pull(L, true); }
    } else if (L.phase === 'finish' || L.phase === 'back') {
      L.t += dt / (L.phase === 'back' ? 0.4 : L.auto ? 1.5 : 0.8);
      const e = L.phase === 'back' ? settle(Math.min(L.t, 1), 1.4) : ease(Math.min(L.t, 1));
      L.qx = L.fromX + (L.tx - L.fromX) * e; L.qy = L.fromY + (L.ty - L.fromY) * e;
      if (L.t >= 1) {
        if (L.phase === 'back') { L.phase = 'wait'; L.t = 0; }
        else { L.phase = 'fly'; L.t = 0; L.slot = slot(Math.min(prints.length, 5)); }
      }
    } else if (L.phase === 'fly') {
      if (L.t < 1 && (L.t += dt / 0.75) >= 1) hang(L);
    }
    if ((L.phase === 'peel' || L.phase === 'finish') && clock - L.lastDrip > 170) {
      L.lastDrip = clock;
      ripple((L.cx + L.qx) / 2 + (Math.random() - 0.5) * 0.1, (L.cy + L.qy) / 2 + (Math.random() - 0.5) * 0.1, 0.7);
    }
  };
  const drawLift = (L: Lift) => {
    const u = r.paper.u;
    gl.useProgram(r.paper.p);
    const box = host.getBoundingClientRect(), at = L.slot;
    gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uHalf, L.w, L.h);
    gl.uniform2f(u.uCentre, bath.x + bath.w / 2, bath.y + bath.h / 2);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uU, U);
    let fx = 0, fy = 0, ux = 1, uy = 0, R = 0.07, max = Math.PI, wet = 1;
    if (L.phase === 'lay' || L.phase === 'wait') {
      const t = L.phase === 'lay' ? Math.min(L.t, 1) : 1;
      fx = -L.w - 0.06 + (2 * L.w + 0.12) * ease(t); max = 0.62; R = 0.13; wet = t;
      // a resting sheet has one corner just off the water, asking to be taken
      if (L.phase === 'wait') {
        const l = Math.hypot(L.w, L.h); ux = L.w / l; uy = L.h / l;
        const lip = 0.1 + 0.014 * Math.sin(clock / 260);
        fx = L.w - ux * lip; fy = L.h - uy * lip; R = 0.045; max = 2.5;
      }
    } else {
      let dx = L.cx - L.qx, dy = L.cy - L.qy, d = Math.hypot(dx, dy);
      if (d < 1e-4) { const l = Math.hypot(L.cx, L.cy); dx = L.cx / l; dy = L.cy / l; d = 0; } else { dx /= d; dy /= d; }
      ux = dx; uy = dy;
      R = Math.min(0.12, d / 4.5) + 0.001;
      const d0 = (d + Math.PI * R) / 2;
      fx = L.cx - ux * d0; fy = L.cy - uy * d0;
    }
    gl.uniform2f(u.uF, fx, fy); gl.uniform2f(u.uDir, ux, uy);
    gl.uniform1f(u.uR, R); gl.uniform1f(u.uMax, max); gl.uniform1f(u.uWet, wet);
    const fly = L.phase === 'fly' ? ease(Math.min(L.t, 1)) : 0;
    gl.uniform1f(u.uFly, fly);
    gl.uniform2f(u.uSlot, at ? at.left - box.left + at.width / 2 : W / 2, at ? at.top - box.top + at.height / 2 : 60);
    gl.uniform1f(u.uSlotS, at ? Math.min(at.width / (2 * L.w), at.height / (2 * L.h)) : 40);
    r.drawSheet();
  };

  /* ------------------------------------------------------------------ the frame */
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - (prev || now)) / 1000);
    prev = now;
    if (document.hidden) return;
    clock += dt * 1000;
    if (still() && anims.size) { anims.forEach((_, i) => list.set(i, ops[i])); anims.clear(); dirty = true; }

    // the demonstration
    if (queue.length && clock >= queueAt && !lifting && skim < 0) {
      const s = queue.shift()!;
      marks.push(ops.length);
      const i = push(s.op, s.ms, s.op[0] === 0 ? 1.6 : 0.7);
      if (i >= 0 && s.op[0] === 0) ripple(s.op[1], s.op[2], 0.45);
      queueAt = clock + s.wait;
      if (s.say) tell(s.say);
      if (!queue.length) { if (attract) attractNext = clock + 3400; else { showing = -1; tell(`That is ${PATTERNS[attractPattern]}. Lift it, or carry on with it.`); } }
    } else if (attract && !queue.length && !lifting && skim < 0 && attractNext && clock >= attractNext) {
      attractNext = 0;
      if (ops.length) lift(true);
      else { attractPattern = (attractPattern + 1) % 3; const s = sheet(); queue = pattern(attractPattern, s.w * 1.12, s.h * 1.12, nextId * 13); queueAt = clock; }
    }

    anims.forEach((a, i) => {
      const t = (clock - a.at) / a.ms;
      if (t >= 1) { list.set(i, ops[i]); anims.delete(i); } else list.set(i, ops[i], settle(Math.max(t, 0), a.back));
      dirty = true;
    });
    stepHeld(dt);
    rain();
    if (lifting) stepLift(dt);
    if (skim >= 0) {
      skim += dt / 0.8; dirty = true;
      if (skim >= 1) { skim = -1; captured(); tell('Fresh water.'); }
    }
    for (let i = 0; i < 10; i++) if (ripples[i * 4 + 3] > 0) { ripples[i * 4 + 2] += dt; if (ripples[i * 4 + 2] > 1.6) ripples[i * 4 + 3] = 0; dirty = true; }
    list.flush();

    // bake what has settled, a few tiles a frame, then swap
    const k = settled();
    if (baked > k) baked = 0;
    if (job && job.count > k) job = null;
    if (!job && k > baked && (k - baked > 6 || (!anims.size && !held))) job = { list, count: k, to: back, min: bmin, px: bsize[0] / back.w, next: 0 };
    if (job && r.work(job, 2.4e7)) { [base, back] = [back, base]; baked = job.count; job = null; dirty = true; }

    // the slow light on the water keeps moving unless motion is reduced
    if (!dirty && still()) return;
    dirty = false;
    const u = r.screen.u;
    gl.useProgram(r.screen.p);
    gl.uniform4f(u.uBath, bath.x, bath.y, bath.w, bath.h);
    gl.uniform1f(u.uH, canvas.height); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uU, U);
    gl.uniform1f(u.uTime, still() ? 0 : clock / 1000); gl.uniform1f(u.uCalm, still() ? 1 : 0);
    gl.uniform1f(u.uSkim, skim);
    gl.uniform1i(u.uFrom, baked); gl.uniform1i(u.uTo, ops.length);
    gl.uniform2f(u.uBaseMin, bmin[0], bmin[1]); gl.uniform2f(u.uBaseSize, bsize[0], bsize[1]);
    gl.uniform4fv(u.uRip, ripples);
    setTool(dt);
    r.drawScreen(list, base);
    if (lifting?.ready) drawLift(lifting);
  };
  const setTool = (dt: number) => {
    const u = r.screen.u, h = held;
    const down_ = !!h && !h.up;
    pointer.lift += ((down_ ? 0 : 1) - pointer.lift) * (1 - Math.exp(-dt / 0.06));
    const show = !lifting && skim < 0 && (pointer.over || keys || down_);
    let x = pointer.x, y = pointer.y, angle = 0, kind = 0;
    if (show) kind = tool === 'drop' ? 3 : tool === 'rake' || tool === 'comb' ? 1 : 2;
    if (kind === 1) {
      angle = h?.made ? h.angle : Math.PI / 2;
      if (h?.made && h.locked) {
        // the comb trails a little behind the hand, as far as the ink has come
        const m = [Math.cos(angle), Math.sin(angle)], off = (x - h.sx) * -m[1] + (y - h.sy) * m[0];
        x = h.sx + m[0] * h.v - m[1] * off; y = h.sy + m[1] * h.v + m[0] * off;
      }
    }
    gl.uniform4f(u.uTool, x, y, angle, kind);
    const t = tool === 'rake' || tool === 'comb' ? tool : 'stylus';
    gl.uniform4f(u.uTool2, spacing[t], TINES[t].count, pointer.lift, ink);
  };

  /* ------------------------------------------------------------------ input */
  const local = (e: PointerEvent | WheelEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
  const spread = (by: number) => {
    if (tool !== 'rake' && tool !== 'comb') return;
    spacing[tool] = tool === 'rake' ? clamp(spacing.rake * by, 0.1, 0.5) : clamp(spacing.comb * by, 0.028, 0.11);
    if (held?.made) ops[held.i][5] = spacing[tool];
    dirty = true;
  };
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = local(e);
    pinch.set(e.pointerId, [x, y]);
    keys = false;
    if (pinch.size > 1) return;
    move(x, y); down(x, y, e.pointerId);
    startRain(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    const [x, y] = local(e);
    if (pinch.size > 1 && pinch.has(e.pointerId)) {
      const gap = () => { const [a, b] = [...pinch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
      const was = gap(); pinch.set(e.pointerId, [x, y]);
      if (was > 1) spread(gap() / was);
      return;
    }
    if (pinch.has(e.pointerId)) pinch.set(e.pointerId, [x, y]);
    move(x, y);
  };
  const onUp = (e: PointerEvent) => {
    pinch.delete(e.pointerId);
    if (raining === e.pointerId) raining = 0;
    up();
    if (e.pointerType === 'touch') pointer.over = false;
    dirty = true;
  };
  const onLeave = () => { pointer.over = false; dirty = true; };
  const onWheel = (e: WheelEvent) => { if (tool === 'rake' || tool === 'comb') { e.preventDefault(); spread(Math.exp(e.deltaY * 0.0012)); } };
  const toCss = () => [bath.x + bath.w / 2 + kx * U, bath.y + bath.h / 2 + ky * U] as const;
  const onKey = (e: KeyboardEvent) => {
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const a = arrows[e.key];
    if (a) {
      e.preventDefault(); keys = true;
      const s = e.shiftKey ? 0.1 : 0.03;
      kx = clamp(kx + a[0] * s, -bath.w / U / 2 + 0.02, bath.w / U / 2 - 0.02); ky = clamp(ky + a[1] * s, -bath.h / U / 2 + 0.02, bath.h / U / 2 - 0.02);
      move(...toCss()); pointer.over = true;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      keys = true;
      if (lifting?.phase === 'wait') return autoPeel(lifting);
      move(...toCss()); down(...toCss(), -1); pointer.over = true; startRain(-1);
    } else if (e.key === 'Escape' && held) up();
  };
  const onKeyUp = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { raining = 0; if (held?.id === -1) up(); } };
  const onShortcut = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('input, textarea, select, [role="dialog"]')) return;
    const k = e.key.toLowerCase(), t = ({ d: 'drop', s: 'stylus', r: 'rake', c: 'comb', w: 'swirl' } as Record<string, Tool>)[k];
    if (t) api.setTool(t);
    else if (/^[1-6]$/.test(k)) api.setInk(Number(k) - 1);
    else if (k === 'l') lift(); else if (k === 'z') api.undo(); else if (k === 'f') api.fresh(); else if (k === 'v') api.wave();
    else if (k === '[') spread(1 / 1.12); else if (k === ']') spread(1.12);
  };

  /* ------------------------------------------------------------------ what the bench can do */
  const api: Engine = {
    setTool(t) { finishHeld(); tool = t; dirty = true; tell(HINTS[t]); },
    setInk(i) { finishHeld(); ink = i; tool = 'drop'; dirty = true; tell(HINTS.drop); },
    lift: () => lift(),
    wave() { wavy = !wavy; tell(wavy ? 'Wavy combing is on: every stroke ripples.' : 'Combing is straight again.'); },
    spread,
    undo() {
      stopShow(); finishHeld(); skim = -1;
      if (lifting) { const taken = !ops.length; lifting = null; if (!taken) { dirty = true; return tell('The paper is put away.'); } }
      if (ops.length) { ops.length = marks.pop() ?? ops.length - 1; anims.forEach((_, i) => { if (i >= ops.length) anims.delete(i); else list.set(i, ops[i]); }); anims.clear(); }
      else if (saved.length) { ({ ops, marks } = saved.pop()!); writeAll(); }
      forget(); hash(); tell(ops.length ? 'Undone.' : 'The water is clear.');
    },
    fresh() {
      if (lifting) return;
      stopShow(); finishHeld(); under = null;
      if (!ops.length) return tell('The water is already clear.');
      anims.forEach((_, i) => list.set(i, ops[i])); anims.clear();
      if (still()) { captured(); tell('Fresh water.'); } else { skim = 0; tell('Skimming.'); }
    },
    show(i) {
      if (lifting) return;
      stopShow(); finishHeld(); skim = -1;
      if (ops.length) { saved.push({ ops, marks }); ops = []; marks = []; anims.clear(); forget(); hash(); }
      const s = sheet();
      attractPattern = i; showing = i; queue = pattern(i, s.w * 1.12, s.h * 1.12, 3 + nextId);
      if (still()) { for (const step of queue) push(step.op, 0); marks = [0]; queue = []; showing = -1; tell(`${PATTERNS[i]}, made at once. Lift it, or carry on with it.`); }
      else queueAt = clock + 120;
      publish();
    },
    async save(p) {
      tell('Making the large picture.');
      const img = await renderPrint(r, p.layers, 3600, true, () => alive);
      img?.toBlob((b) => {
        if (!b) return tell('The picture could not be made on this device.');
        const a = document.createElement('a'), url = URL.createObjectURL(b);
        a.href = url; a.download = `marbled-${p.id}.png`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        tell(`Saved at ${img.width} by ${img.height}.`);
      }, 'image/png');
    },
    async backdrop(p) {
      const img = await renderPrint(r, p.layers, 2200, true, () => alive);
      return img ? img.toDataURL('image/jpeg', 0.92) : null;
    },
    again(p) { under = p; tell('The next print will be pulled on top of that one. Put ink on the water.'); },
    dispose() {
      alive = false; cancelAnimationFrame(raf); clearTimeout(hashTimer); ro.disconnect();
      window.removeEventListener('keydown', onShortcut);
      r.dispose(); canvas.remove();
    },
  };

  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('keydown', onKey); canvas.addEventListener('keyup', onKeyUp);
  window.addEventListener('keydown', onShortcut);
  const ro = new ResizeObserver(resize);
  ro.observe(host); ro.observe(well);
  resize();

  const linked = decode(location.hash.startsWith('#m=') ? location.hash.slice(3) : '');
  if (linked.length) { ops = linked.slice(0, MAX_OPS); marks = ops.map((_, i) => i); writeAll(); say = 'Someone’s marbling, as they left it. Lift it, or carry on.'; }
  else if (still()) { const s = sheet(); ops = pattern(0, s.w * 1.12, s.h * 1.12).map((x) => x.op); marks = [0]; writeAll(); say = HINTS.drop; }
  else { attract = true; const s = sheet(); queue = pattern(0, s.w * 1.12, s.h * 1.12); queueAt = 150; say = HINTS.drop; }
  publish();
  raf = requestAnimationFrame(frame);
  return api;
}

export const HINTS: Record<Tool, string> = {
  drop: 'Tap the water to drop ink, or hold. Drag to flick speckles.',
  stylus: 'Draw the stylus through the ink.',
  rake: 'Drag the rake across. Scroll or pinch to space its teeth.',
  comb: 'Drag the comb across. Swing it for waves.',
  swirl: 'Press the water and circle round that point.',
};
