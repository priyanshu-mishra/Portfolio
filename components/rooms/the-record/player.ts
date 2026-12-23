/** The turntable: motor, hands, tonearm and drawing. Plain TS, outside React. */
import { createSound, DAYS_PER_SECOND, type Sound } from './audio';
import { clampDay, DAYS_PER_TURN, radiusOf, dayOfRadius, type Rec } from './data';
import { createDisc, printLabel } from './disc';
import { reducedMotion } from '@/lib/prefs';

const TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

export interface Els { stage: HTMLElement; canvas: HTMLCanvasElement; hit: HTMLElement; head: HTMLElement; arm: SVGGElement; shell: SVGGElement; base: SVGGElement; tube: SVGPathElement }
export interface Player { seek(day: number): void; toggle(): void; dispose(): void }

export function createPlayer(els: Els, rec: Rec, family: string, on: { day(d: number): void; playing(p: boolean): void; failed(): void }): Player {
  const label = printLabel(family);
  let disc = createDisc(els.canvas, rec, label);
  if (!disc) on.failed();
  let sound: Sound | null = null;
  let day = 0, vel = 0, playing = false, held: 'disc' | 'arm' | null = null;
  let upright = 0, rot = 0, offset = 0, raf = 0, last = 0, shown = -1;
  let w = 0, h = 0, cx = 0, cy = 0, R = 1, px = 0, py = 0, L = 1, D = 1, base = 0;
  let pa = 0, grabX = 0, grabY = 0, dragDay = 0;
  const nx = { x: 0, y: 0, phi: 0 };

  function layout() {
    w = els.stage.clientWidth; h = els.stage.clientHeight;
    if (w < 820 && h > w) { R = Math.min(w * 0.72, h * 0.38); cx = w * 0.7; cy = h * 0.62; px = w - 44; py = cy - R * 1.04; L = R * 0.82; }
    else { R = Math.min(h * 0.72, w * (w < 1100 ? 0.4 : 0.46)); cx = w - R * 0.62; cy = h * 0.6; px = cx - R * 0.8; py = Math.max(112, cy - R * 0.7); L = R * 0.86; }
    D = Math.hypot(px - cx, py - cy); base = Math.atan2(py - cy, px - cx);
    els.hit.style.cssText = `left:${cx - R}px;top:${cy - R}px;width:${2 * R}px;height:${2 * R}px`;
    els.base.setAttribute('transform', `translate(${px} ${py})`);
    needle(radiusOf(rec, 0)); upright = nx.phi;
    disc?.resize(w, h); shown = -1; wake();
  }

  /** Where the arm, swinging about its pivot, meets this radius. */
  function needle(radius: number) {
    const r = radius * R, g = Math.acos(Math.max(-1, Math.min(1, (D * D + r * r - L * L) / (2 * D * r))));
    nx.phi = base - g; nx.x = cx + r * Math.cos(nx.phi); nx.y = cy + r * Math.sin(nx.phi);
  }

  function paint(dt: number) {
    needle(radiusOf(rec, day));
    const still = reducedMotion();
    // With reduced motion the motor does not turn the picture; hands and seeks still do.
    if (held !== 'arm' && !(still && playing && !held)) {
      rot = nx.phi + (TAU * day) / DAYS_PER_TURN;
      offset = still ? 0 : offset * Math.exp(-dt * 7);
      if (Math.abs(offset) < 0.002) offset = 0;
    }
    // The label reads upright when the needle sits on the first day.
    disc?.draw(cx, cy, R, rot + offset, upright);
    const dir = Math.atan2(nx.y - py, nx.x - px), deg = (dir * 180) / Math.PI, len = Math.hypot(nx.x - px, nx.y - py);
    els.arm.setAttribute('transform', `translate(${px} ${py}) rotate(${deg})`);
    els.tube.setAttribute('d', `M-30 0 H${len - 30}`);
    els.shell.setAttribute('transform', `translate(${len} 0) rotate(20)`);
    els.head.style.transform = `translate(${nx.x - Math.cos(dir) * 22 - 28}px, ${nx.y - Math.sin(dir) * 22 - 28}px)`;
    const d = Math.round(day);
    if (d !== shown) { shown = d; on.day(d); }
  }

  function setPlaying(p: boolean) {
    if (playing === p) return;
    if (p) { if (day >= rec.n - 1.5) day = 0; if (!sound) sound = createSound(rec); sound.suspend(false); }
    playing = p; on.playing(p); wake();
  }

  function frame(t: number) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.004, last ? (t - last) / 1000 : 1 / 60)); last = t;
    const prev = day;
    if (held === 'disc') { day = dragDay; vel += ((day - prev) / dt - vel) * Math.min(1, dt * 18); }
    else if (!held) {
      const target = playing ? DAYS_PER_SECOND : 0;
      vel += (target - vel) * (1 - Math.exp(-dt * (playing ? 3.5 : 2.4)));
      if (!playing && Math.abs(vel) < 0.15) vel = 0;
      day = clampDay(rec, day + vel * dt);
      if ((day >= rec.n - 1 && vel > 0) || (day <= 0 && vel < 0)) { vel = 0; if (playing && day > 0) setPlaying(false); }
    }
    sound?.tick(prev, day, held === 'arm' ? 0 : vel, dt);
    paint(dt);
    if (playing || held || vel !== 0 || offset !== 0) wake(); else last = 0;
  }
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

  const at = (e: PointerEvent) => { const b = els.stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    const el = e.currentTarget as HTMLElement, [x, y] = at(e);
    el.setPointerCapture(e.pointerId);
    if (!sound) sound = createSound(rec);
    sound.suspend(false);
    if (el === els.head) { held = 'arm'; needle(radiusOf(rec, day)); grabX = nx.x - x; grabY = nx.y - y; }
    else { held = 'disc'; dragDay = day; pa = Math.atan2(y - cy, x - cx); vel = 0; }
    el.dataset.held = ''; last = 0; wake();
  }
  function move(e: PointerEvent) {
    if (!held) return;
    const [x, y] = at(e);
    if (held === 'arm') { day = dayOfRadius(rec, Math.hypot(x + grabX - cx, y + grabY - cy) / R); }
    else { const a = Math.atan2(y - cy, x - cx); dragDay = clampDay(rec, dragDay + (wrap(a - pa) * DAYS_PER_TURN) / TAU); pa = a; }
    wake();
  }
  function up(e: PointerEvent) {
    if (!held) return;
    delete (e.currentTarget as HTMLElement).dataset.held;
    if (held === 'arm') { vel = 0; needle(radiusOf(rec, day)); offset = wrap(rot - nx.phi - (TAU * day) / DAYS_PER_TURN); }
    held = null; wake();
  }
  const targets = [els.hit, els.head];
  for (const el of targets) {
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  function seek(d: number) { day = clampDay(rec, d); if (!playing) vel = 0; wake(); }
  function key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || window.scrollY > els.stage.clientHeight / 2) return;
    const el = e.target as HTMLElement;
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowUp' ? DAYS_PER_TURN : e.key === 'ArrowDown' ? -DAYS_PER_TURN : 0;
    if (step) { e.preventDefault(); seek(Math.round(day) + step); }
    else if (e.key === ' ' && !el.closest('button:not([role="slider"]), a, input, textarea')) { e.preventDefault(); setPlaying(!playing); }
  }
  const vis = () => { sound?.suspend(document.hidden); if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; } else wake(); };
  const lost = (e: Event) => e.preventDefault();
  const restored = () => { disc = createDisc(els.canvas, rec, label); layout(); };
  window.addEventListener('keydown', key);
  document.addEventListener('visibilitychange', vis);
  els.canvas.addEventListener('webglcontextlost', lost);
  els.canvas.addEventListener('webglcontextrestored', restored);
  const ro = new ResizeObserver(layout); ro.observe(els.stage);
  layout();

  return {
    seek,
    toggle: () => setPlaying(!playing),
    dispose() {
      cancelAnimationFrame(raf); raf = -1; ro.disconnect();
      window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis);
      els.canvas.removeEventListener('webglcontextlost', lost); els.canvas.removeEventListener('webglcontextrestored', restored);
      for (const el of targets) { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); }
      disc?.dispose(); sound?.dispose();
    },
  };
}
