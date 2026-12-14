/**
 * The bridge between the DOM and the WebGL stage.
 * Pages, scroll and pointer handlers write scene intents here; the frame loop reads them.
 * Plain mutable state: nothing in here is React state and nothing re-renders at 60 fps.
 */
import type { ThreadFilter } from '@/lib/threads';
import { PLACES, greatCircleKm } from '@/content/path';

export type World = 'about' | 'path' | 'work' | 'side';
export type Mode = 'hub' | 'room';
/** Body shape held in a room: 2 terrain (work), 3 rings (side), 4 line (writing, colophon). */
export type RoomShape = 2 | 3 | 4;
export type WorkPaletteId = 'apex' | 'ember';
/**
 * The opening sequence on the first hub visit of a session (components/chrome/Intro.tsx).
 * off: never played. wait: the overlay is up, waiting for the stage. gather: particles converge
 * into the name. hold: the name shimmers. fly: the camera pulls back while the name flies onto the
 * page heading. land: the particles sit on the heading's letters and the DOM heading fades in under
 * them. settle: the particles release into the About body and the rest of the page rises in.
 * done: finished or skipped. fallback: no stage in time, the overlay just fades.
 */
export type IntroPhase = 'off' | 'wait' | 'gather' | 'hold' | 'fly' | 'land' | 'settle' | 'done' | 'fallback';

/** Phases in which the stage is drawing the opening sequence. */
export const introRunning = (p: IntroPhase) => p === 'gather' || p === 'hold' || p === 'fly' || p === 'land' || p === 'settle';

export const live = {
  mode: 'hub' as Mode,
  world: 'about' as World,
  /** Scroll target across the five sections, 0..4 (about, path, work, side, contact). */
  goalP: 0,
  /** Eased value of goalP, owned by the frame loop. */
  p: 0,
  /** Index into PLACES of the place the globe looks at. */
  city: 0,
  /** 1 on departure, decays to 0 on arrival. */
  transit: 0,
  /** 0..1, how long-haul the current flight is; scales lift and bank. */
  haul: 0,
  /** -1 or +1: which way the camera banks. */
  bank: 1,
  /** Pointer in -0.5..0.5 viewport units. */
  px: 0,
  py: 0,
  /** Pointer in NDC for the repulsion field; far away when there is no mouse. */
  ndcX: 9,
  ndcY: 9,
  /** Selected project terrain, -1 for none. */
  proj: -1,
  /** Side quests: overall beat and FFT bands, 0..1. */
  beat: 0,
  bass: 0,
  mid: 0,
  high: 0,
  /** 0..1 progress through the Side quests section (top-down to tilted). */
  sideT: 0,
  /** 0..1 how much of the current section is on screen on narrow layouts. */
  seen: 1,
  wide: true,
  reduced: false,
  thread: 'all' as ThreadFilter,
  /** Set by the stage when WebGL is running. */
  running: false,
  /** Which shape the body holds on an inner route; written by the page's RoomIntent. */
  roomShape: 4 as RoomShape,
  /** 0 on the hub, 1 in a room; eased by the frame loop over about 0.9 s. */
  roomK: 0,
  /** Work world colours; switched from the palette. */
  palette: 'apex' as WorkPaletteId,
  /** Telemetry for the debug pill; written by the frame loop only while `on`. */
  debug: { on: false, fps: 0, focus: 0, cx: 0, cy: 0, cz: 0, particles: 0 },
  /** Opening sequence: phase, and the camera's weight on the intro pose (1 at the name, 0 at KEY[0]). */
  intro: { phase: 'off' as IntroPhase, cam: 0 },
};

/**
 * "Splash" in the particle grammar: an event (a breach, a burst of commits) sends a ripple along the
 * quiet strip held on inner routes. x01 is 0..1 across the strip. No-op on the hub, under reduced
 * motion, or with no WebGL. One ripple runs at a time; callers space splashes at least 600 ms apart.
 */
export const splash = { seq: 0, x: 0.5 };
export function splashAt(x01: number) {
  if (live.reduced || live.mode !== 'room' || !live.running) return;
  splash.x = Math.max(0, Math.min(1, x01));
  splash.seq++;
}

type Events = {
  /** The globe should fly to PLACES[index]. */
  city: number;
  /** Pointer is over a globe pin (index) or left it (-1). */
  pinHover: number;
  /** A globe pin was clicked. */
  pinClick: number;
  /** Anything the HUD shows has changed. */
  hud: void;
  /** The opening sequence moved to a new phase. */
  intro: IntroPhase;
};

type Handler<T> = (payload: T) => void;
const handlers = new Map<keyof Events, Set<Handler<never>>>();

export function on<K extends keyof Events>(event: K, fn: Handler<Events[K]>) {
  let set = handlers.get(event);
  if (!set) { set = new Set(); handlers.set(event, set); }
  const h = fn as Handler<never>;
  set.add(h);
  return () => { set.delete(h); };
}

/** Hub on `/`, a quiet horizon strip on every inner route. */
export function setMode(pathname: string) {
  live.mode = pathname === '/' ? 'hub' : 'room';
  return live.mode;
}

/** Select a thread: dims everything not tagged with it (CSS on body[data-thread]) and the globe pins. */
export function setThread(id: ThreadFilter) {
  live.thread = id;
  if (id === 'all') delete document.body.dataset.thread;
  else document.body.dataset.thread = id;
  emit('hud');
}

/**
 * A direct pick (pin, chip, ledger row, palette) outranks the scroll: while the page scrolls to
 * the picked place, the Path stops it passes must not steal the globe. Released once scrolling settles.
 */
let holdUntil = 0;
export function holdWhileScrolling() {
  const now = performance.now();
  if (now < holdUntil) holdUntil = Math.max(holdUntil, now + 450);
}

/** Point the globe at PLACES[index]. Long-haul flights lift and bank the camera more. */
export function flyTo(index: number, source: 'pick' | 'scroll' = 'pick') {
  const now = performance.now();
  if (source === 'scroll' && now < holdUntil) return;
  if (source === 'pick') holdUntil = now + 900;
  if (index < 0 || index >= PLACES.length || index === live.city) { emit('hud'); return; }
  const from = PLACES[live.city], to = PLACES[index];
  live.haul = Math.min(1, greatCircleKm(from, to) / 9000);
  let dLon = to.lon - from.lon; dLon = ((dLon + 540) % 360) - 180;
  live.bank = dLon >= 0 ? 1 : -1;
  live.city = index;
  live.transit = 1;
  emit('city', index);
  emit('hud');
}

export function emit<K extends keyof Events>(event: K, ...payload: Events[K] extends void ? [] : [Events[K]]) {
  handlers.get(event)?.forEach((fn) => (fn as Handler<Events[K]>)(payload[0] as Events[K]));
}

/** Move the opening sequence to a phase; no-op if it is already there. */
export function setIntroPhase(phase: IntroPhase) {
  if (live.intro.phase === phase) return;
  live.intro.phase = phase;
  emit('intro', phase);
}
