/**
 * The bridge between the DOM and the WebGL stage.
 * Pages, scroll and pointer handlers write scene intents here; the frame loop reads them.
 * Plain mutable state: nothing in here is React state and nothing re-renders at 60 fps.
 */
import type { ThreadFilter } from '@/lib/threads';
import { PLACES, greatCircleKm } from '@/content/path';
import type { FormId } from './forms';

export type World = 'about' | 'path' | 'work' | 'side';
export type Mode = 'hub' | 'room';
/** Body shape held in a room: 2 terrain (work), 3 rings (side), 4 line (writing, colophon). */
export type RoomShape = 2 | 3 | 4;
export type WorkPaletteId = 'apex' | 'ember';
/**
 * The opening sequence on the first hub visit of a session (components/chrome/Intro.tsx).
 * off: never played. wait: the overlay is up, waiting for the stage. gather: the flight through the stars.
 * hold: the dots link up into the network. fly: light opens from its centre and a third of the dots cross to
 * the heading. land: they sit on its letters and the DOM heading fades in under them. settle: they let go
 * and the page rises in.
 * done: finished or skipped. fallback: no stage in time, the overlay just fades.
 */
export type IntroPhase = 'off' | 'wait' | 'gather' | 'hold' | 'fly' | 'land' | 'settle' | 'done' | 'fallback';

/** Phases in which the stage is drawing the opening sequence. */
export const introRunning = (p: IntroPhase) => p === 'gather' || p === 'hold' || p === 'fly' || p === 'land' || p === 'settle';

/** Which particle body is running: the original vertex-shader path, or the GPU simulation. */
export type EngineKind = 'classic' | 'sim';
/** Phase 3 shot/overlay mode: cinematic (default) or legacy (?shots=legacy fallback). */
export type ShotsMode = 'cinematic' | 'legacy';

export function readShotsMode(): ShotsMode {
  try {
    return new URLSearchParams(location.search).get('shots') === 'legacy' ? 'legacy' : 'cinematic';
  } catch {
    return 'cinematic';
  }
}

export const live = {
  mode: 'hub' as Mode,
  world: 'about' as World,
  /** Scroll target across the five sections, 0..4 (about, path, work, side, contact). */
  goalP: 0,
  /** Eased value of goalP, owned by the frame loop. */
  p: 0,
  /** Index into PLACES of the place the globe looks at. */
  city: 0,
  /** Previous PLACES index before the most recent flyTo(), for great-circle flight trails. */
  cityFrom: 0,
  /** Smoothed screen-space camera speed (used for speed-linked grain & shutter optics). */
  camSpeed: 0,
  /** Phase 3 cinematic overlays toggle (?shots=legacy disables them cleanly). */
  shotsMode: 'cinematic' as ShotsMode,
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
  /** The pointer is over the scene, not over words or controls. */
  free: false,
  /** The shape the hero holds (components/hub/Glimpses.tsx) and the one the Side section holds. */
  heroForm: 'network' as FormId,
  sideForm: 'waves' as FormId,
  /** Selected project terrain, -1 for none. */
  proj: -1,
  /** Interactive Phase 4 Work District controls (read at 60 fps by districts/swarm/links). */
  workCtrl: {
    varConf: 99 as 95 | 99,
    varMethod: 'aci' as 'aci' | 'dtaci' | 'gaussian' | 'hist' | 'garch',
    apexSeq: 0,
    apexAction: 'none' as 'none' | 'order' | 'crash' | 'replay',
    navalThreshold: 0.52,
    dcShockBp: 0,
    veritasPick: -1, koduSeq: 0,
    koduPairs: 12,
    creditHold: 0,
    creditStale: false,
    creditState: 'idle' as 'idle' | 'verifying' | 'repair' | 'approved' | 'stale409',
    creditRunSeq: 0,
    readSeq: 0,
  },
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
  /** A side quest is open: it draws on its own canvas, so the stage sleeps. */
  hold: false,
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
  /** Stage stress-test envelope (0..1). */
  stress: 0,
  /** What the playground's toys (components/side/Toy.tsx) are set to. */
  toy: { seq: Uint8Array.from('10001000' + '00100010' + '11011011' + '10010100', Number), step: -1, bpm: 96, swing: 0.24, stop: 0.29, ask: 0, page: 0 },
  /** One-shot: called with the canvas right after the next frame is drawn. */
  snap: null as null | ((canvas: HTMLCanvasElement) => void),
  /** Opt-in event soundscape state (default off until user enables). */
  soundEnabled: false,
  /** Telemetry for the debug pill; written by the frame loop only while `on`. */
  debug: { on: false, fps: 0, focus: 0, cx: 0, cy: 0, cz: 0, particles: 0, engine: 'classic' as EngineKind, tier: 0, gpuMs: 0 },
  /** Decided once at startup by chooseEngine(); written by the engine. */
  engine: 'classic' as EngineKind,
  /** 0 = classic; 1..4 = sim tiers. */
  tier: 0 as 0 | 1 | 2 | 3 | 4,
  /** Opening sequence phase. */
  intro: { phase: 'off' as IntroPhase },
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
  verb('splash', { x01: splash.x });
}

// ── particle grammar ──
export type EventVerb = 'gather' | 'splash' | 'scan';
export type LevelVerb = 'drift' | 'melt' | 'trails';
export interface VerbEvent {
  verb: EventVerb; seq: number; at: [number, number, number]; x01?: number;
  strength: number; duration: number; axis?: [number, number, number]; /** performance.now() */ t0: number;
}
export const grammar: { seq: number; events: VerbEvent[]; level: Record<LevelVerb, number> } = {
  seq: 0, events: [], level: { drift: 0, melt: 0, trails: 0 },
};
/** Fire an event verb. No-op under reduced motion or with no WebGL. Newest event last; the last 4 are kept. */
export function verb(v: EventVerb, o: { at?: [number, number, number]; x01?: number; strength?: number; duration?: number; axis?: [number, number, number] } = {}) {
  if (live.reduced || !live.running) return;
  const ev: VerbEvent = {
    verb: v, seq: ++grammar.seq, at: o.at ?? [0, 0, 0], x01: o.x01, strength: o.strength ?? 1,
    duration: o.duration ?? (v === 'scan' ? 1.6 : v === 'gather' ? 1.2 : 1), axis: o.axis, t0: performance.now(),
  };
  grammar.events.push(ev);
  if (grammar.events.length > 4) grammar.events.shift();
  emit('verb', ev);
}
/** Set a level verb, 0..1. No-op under reduced motion or with no WebGL. */
export function setVerb(v: LevelVerb, level01: number) {
  if (live.reduced || !live.running) return;
  const clamped = Math.max(0, Math.min(1, level01));
  grammar.level[v] = clamped;
  if (v === 'melt') emit('melt', clamped);
}

/** Set active Work district (`0..6`, or `-1` for none) and notify HUD listeners. */
export function setProj(k: number) {
  live.proj = live.proj === k ? -1 : k;
  emit('hud');
}

/** Merge interactive Phase 4 district state and notify HUD listeners. */
export function setWorkCtrl(patch: Partial<typeof live.workCtrl>) {
  Object.assign(live.workCtrl, patch);
  emit('hud');
}

/** The playground's drum pattern, tempo and swing. */
export function setBeat(p: { seq?: number[]; bpm?: number; swing?: number }) {
  if (p.seq) live.toy.seq.set(p.seq);
  live.toy.bpm = p.bpm ?? live.toy.bpm;
  live.toy.swing = p.swing ?? live.toy.swing;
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
  /** A discrete stage grammar event fired. */
  verb: VerbEvent;
  /** A chime in the hero was struck: its pitch and how hard, 0..1. */
  chime: { hz: number; force: number };
  /** Melt level changed. */
  melt: number;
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
  live.mode = pathname === '/' || pathname === '/side' ? 'hub' : 'room'; // /side is the hub's fourth stop, held still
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
  live.cityFrom = live.city;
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
