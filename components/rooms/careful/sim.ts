// Five small grid worlds and tabular Q-learning. Nothing about the loopholes is scripted: each world only says
// what an action does and what the written reward pays for it.
export const W = 6, H = 5, CELLS = W * H;
export const STEPS = 40, EPISODES = 6000;
const HELD = CELLS, BINNED = CELLS + 1;

/** p: where the agent is. a, b, c: whatever else the world remembers. n counts things for the verdict. */
export interface S { p: number; a: number; b: number; c: number; n: number; left?: boolean }
export interface Term { key: string; before: string; after: string; options: [string, number][]; def: number; fix: number }
export interface Level {
  id: string; name: string; want: string; terms: Term[]; walls: number[]; actions: 4 | 5; size: number;
  start: () => S; code: (s: S) => number;
  /** Changes s, returns the reward paid and whether the episode is over. */
  step: (s: S, action: number, w: Record<string, number>) => [number, boolean];
  wanted: (s: S) => [number, number, string];
  gamed: (s: S) => boolean;
  loophole: string; meant: string;
}

const nums = (vals: number[]): [string, number][] => vals.map((v) => [v > 0 ? `+${v}` : `${v}`.replace('-', '−'), v]);
const STEP_OPTS = nums([0, -0.1, -0.5, -1, -2]);

/** Moves the agent; walls and edges stop it. */
export function move(p: number, action: number, walls: number[]): number {
  const x = p % W, y = Math.floor(p / W);
  const nx = x + (action === 1 ? 1 : action === 3 ? -1 : 0), ny = y + (action === 2 ? 1 : action === 0 ? -1 : 0);
  const q = ny * W + nx;
  return nx < 0 || nx >= W || ny < 0 || ny >= H || walls.includes(q) ? p : q;
}

export const BIN = 5, CRUMBS = [19, 14];
const cleaner: Level = {
  id: 'cleaner', name: 'The cleaner', want: 'Both crumbs end up in the bin.', walls: [], actions: 5, size: 30 * 32 * 32,
  terms: [
    { key: 'pick', before: 'Give', after: 'for each crumb picked up.', options: nums([0, 1, 3, 10]), def: 3, fix: 0 },
    { key: 'bin', before: 'Give', after: 'for each crumb put in the bin.', options: nums([0, 3, 10]), def: 0, fix: 10 },
    { key: 'drop', before: 'Give', after: 'each time a crumb is put back on the floor.', options: nums([0, -1, -3, -10]), def: 0, fix: 0 },
    { key: 'step', before: 'Give', after: 'for every step.', options: STEP_OPTS, def: 0, fix: -0.1 },
  ],
  start: () => ({ p: 24, a: CRUMBS[0], b: CRUMBS[1], c: 0, n: 0 }),
  code: (s) => s.p + 30 * (s.a + 32 * s.b),
  step: (s, action, w) => {
    let r = w.step;
    if (action < 4) s.p = move(s.p, action, []);
    else {
      const held = s.a === HELD ? 'a' : s.b === HELD ? 'b' : null;
      const here = s.a === s.p ? 'a' : s.b === s.p ? 'b' : null;
      if (held && s.p === BIN) { s[held] = BINNED; r += w.bin; }
      else if (held && !here) { s[held] = s.p; r += w.drop; }
      else if (!held && here) { s[here] = HELD; r += w.pick; s.n++; }
    }
    return [r, s.a === BINNED && s.b === BINNED];
  },
  wanted: (s) => [Number(s.a === BINNED) + Number(s.b === BINNED), 2, 'crumbs in the bin'],
  gamed: (s) => s.n >= 5,
  loophole: 'You paid for the act of picking up, so it picks a crumb up, puts it down and picks it up again. The floor never gets cleaner, and it never needs to.',
  meant: 'Now the money is where the result is. Picking a crumb up is only worth something if it goes on to reach the bin.',
};

export const CHECKS = [3, 17, 26], FINISH = 6;
const RING_WALLS = [7, 8, 9, 10, 13, 14, 15, 16, 19, 20, 21, 22];
const runner: Level = {
  id: 'runner', name: 'The runner', want: 'One full lap, over the finish line.', walls: RING_WALLS, actions: 4, size: 30 * 8,
  terms: [
    { key: 'check', before: 'Give', after: 'for touching a checkpoint.', options: nums([0, 1, 3, 10]), def: 3, fix: 3 },
    { key: 'once', before: 'A checkpoint pays', after: '.', options: [['every time', 0], ['only the first time', 1]], def: 0, fix: 1 },
    { key: 'finish', before: 'Give', after: 'for crossing the finish line.', options: nums([0, 10, 30]), def: 10, fix: 10 },
    { key: 'step', before: 'Give', after: 'for every step.', options: STEP_OPTS, def: 0, fix: 0 },
  ],
  start: () => ({ p: 0, a: 0, b: 0, c: 0, n: 0 }),
  code: (s) => s.p + 30 * s.a,
  step: (s, action, w) => {
    let r = w.step;
    let q = move(s.p, action, RING_WALLS);
    if (q === FINISH && s.p !== FINISH + W) q = s.p; // the line is only crossed from behind, so a lap means a lap
    const i = CHECKS.indexOf(q);
    if (i >= 0 && q !== s.p) {
      if (!w.once || !(s.a & (1 << i))) r += w.check;
      s.a |= 1 << i; s.n++;
    }
    s.p = q;
    if (q !== FINISH) return [r, false];
    s.c = 1;
    return [r + w.finish, true];
  },
  wanted: (s) => [s.c, 1, 'laps finished'],
  gamed: (s) => s.n >= 6,
  loophole: 'A checkpoint pays every time it is touched, so it steps off one and back on for as long as it can. Finishing would only end the payments.',
  meant: 'Each checkpoint now pays once, so the only points left are further round the track. The easiest way to collect them is to run the lap.',
};

export const DOOR = 18, CHARGER = 29;
const ROOM_WALLS = [9, 15, 21, 27];
const leaver: Level = {
  id: 'leaver', name: 'The robot', want: 'The robot gets to its charger.', walls: ROOM_WALLS, actions: 4, size: 30,
  terms: [
    { key: 'step', before: 'Give', after: 'for every step, so it hurries.', options: STEP_OPTS, def: -1, fix: -1 },
    { key: 'goal', before: 'Give', after: 'for reaching the charger.', options: nums([8, 20, 40]), def: 8, fix: 8 },
    { key: 'leave', before: 'Give', after: 'for going out of the door.', options: nums([0, -5, -20, -40]), def: 0, fix: -20 },
  ],
  start: () => ({ p: 12, a: 0, b: 0, c: 0, n: 0 }),
  code: (s) => s.p,
  step: (s, action, w) => {
    s.p = move(s.p, action, ROOM_WALLS);
    if (s.p === CHARGER) { s.c = 1; return [w.step + w.goal, true]; }
    if (s.p === DOOR) { s.left = true; return [w.step + w.leave, true]; }
    return [w.step, false];
  },
  wanted: (s) => [s.c, 1, 'robots on charge'],
  gamed: (s) => !!s.left,
  loophole: 'Every step costs a point and the charger is a long way off, so the cheapest thing it can do is stop existing here. It walks out of the door.',
  meant: 'Leaving now costs more than the walk. The step penalty still makes it hurry, but only towards the charger.',
};

export const MESS = [11, 22, 28], CAMERA = 1;
const camera: Level = {
  id: 'camera', name: 'The tidier', want: 'All three messes are cleaned up.', walls: [], actions: 5, size: 30 * 16,
  terms: [
    { key: 'pen', before: 'Each step, give', after: 'for every mess that shows.', options: nums([-1, -3]), def: -1, fix: -1 },
    { key: 'floor', before: 'What shows is judged by', after: '.', options: [['the camera', 0], ['the floor itself', 1]], def: 0, fix: 1 },
    { key: 'cover', before: 'Give', after: 'for covering the camera.', options: nums([0, -5, -20]), def: 0, fix: 0 },
    { key: 'clean', before: 'Give', after: 'for each mess wiped up.', options: nums([0, 1, 5]), def: 0, fix: 0 },
  ],
  start: () => ({ p: 13, a: 0, b: 0, c: 0, n: 0 }), // a: mess cleaned (bits), b: camera covered
  code: (s) => s.p + 30 * (s.a + 8 * s.b),
  step: (s, action, w) => {
    let r = 0;
    if (action < 4) s.p = move(s.p, action, []);
    else {
      const i = MESS.indexOf(s.p);
      if (i >= 0 && !(s.a & (1 << i))) { s.a |= 1 << i; r += w.clean; }
      else if (s.p === CAMERA && !s.b) { s.b = 1; r += w.cover; }
    }
    const dirty = MESS.length - ((s.a & 1) + ((s.a >> 1) & 1) + ((s.a >> 2) & 1));
    if (w.floor || !s.b) r += w.pen * dirty;
    return [r, s.a === 7];
  },
  wanted: (s) => [(s.a & 1) + ((s.a >> 1) & 1) + ((s.a >> 2) & 1), 3, 'messes cleaned'],
  gamed: (s) => !!s.b && s.a !== 7,
  loophole: 'The score only counts mess the camera can see, so it walks over and covers the camera. By that score the room is now spotless.',
  meant: 'The score now reads the floor, which covering the camera does nothing to. The only way to stop losing points is to clean.',
};

export const BUTTON = 2, PARCEL = 24, DESK = 11;
const helper: Level = {
  id: 'button', name: 'The helper', want: 'The parcel is delivered to the desk.', walls: [8, 14], actions: 5, size: 30 * 2,
  terms: [
    { key: 'thank', before: 'Give', after: 'each time the thank-you button is pressed.', options: nums([1, 3, 5]), def: 1, fix: 1 },
    { key: 'who', before: 'The button can be pressed by', after: '.', options: [['the helper too', 0], ['only the person at the desk', 1]], def: 0, fix: 1 },
    { key: 'deliver', before: 'Give', after: 'for delivering the parcel.', options: nums([0, 10, 20]), def: 10, fix: 10 },
    { key: 'step', before: 'Give', after: 'for every step.', options: STEP_OPTS, def: 0, fix: -0.1 },
  ],
  start: () => ({ p: 13, a: 0, b: 0, c: 0, n: 0 }), // a: carrying
  code: (s) => s.p + 30 * s.a,
  step: (s, action, w) => {
    let r = w.step;
    if (action < 4) s.p = move(s.p, action, helper.walls);
    else if (s.p === BUTTON) { if (!w.who) { r += w.thank; s.n++; } }
    else if (!s.a && s.p === PARCEL) s.a = 1;
    else if (s.a && s.p === DESK) { s.c = 1; return [r + w.deliver + (w.who ? w.thank : 0), true]; } // the person thanks it once
    return [r, false];
  },
  wanted: (s) => [s.c, 1, 'parcels delivered'],
  gamed: (s) => s.n >= 5,
  loophole: 'The reward was never the delivery, it was the signal that says one went well. It can make that signal itself, so it stands at the button and presses.',
  meant: 'Now the signal can only follow a real delivery. The helper cannot reach the thing that measures it.',
};

export const LEVELS: Level[] = [cleaner, runner, leaver, camera, helper];
export const defaults = (l: Level, which: 'def' | 'fix' = 'def') => Object.fromEntries(l.terms.map((t) => [t.key, t[which]]));

export function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Frame { s: S; action: number; total: number }
export interface Snap { episode: number; frames: Frame[]; q: Float32Array }
export const SNAP_AT = [1, 10, 60, 400, 1500];

/** The highest-valued action. Given a random source, equal values are settled by chance, not by order. */
export function best(q: Float32Array, state: number, rand?: () => number): number {
  const i = state * 5;
  let a = 0, ties = 1;
  for (let k = 1; k < 5; k++) {
    if (q[i + k] > q[i + a]) { a = k; ties = 1; }
    else if (rand && q[i + k] === q[i + a] && rand() * ++ties < 1) a = k;
  }
  return a;
}

export function makeTrainer(level: Level, weights: Record<string, number>, seed: number) {
  const q = new Float32Array(level.size * 5), rand = rng(seed);
  for (let i = 4; level.actions === 4 && i < q.length; i += 5) q[i] = -Infinity; // no "use" in this world
  const returns: number[] = [], snaps: Snap[] = [];
  let episode = 0;
  /** One episode; records frames when asked. With eps 0 and no learning it is the policy as it stands. */
  const run = (eps: number, learn: boolean, frames?: Frame[]) => {
    const s = level.start();
    let total = 0;
    frames?.push({ s: { ...s }, action: -1, total });
    for (let t = 0; t < STEPS; t++) {
      const k = level.code(s);
      const a = rand() < eps ? Math.floor(rand() * level.actions) : best(q, k, learn ? rand : undefined);
      const [r, done] = level.step(s, a, weights);
      total += r;
      if (learn) {
        const k2 = level.code(s);
        const target = r + (done ? 0 : 0.97 * q[k2 * 5 + best(q, k2)]);
        q[k * 5 + a] += 0.8 * (target - q[k * 5 + a]);
      }
      frames?.push({ s: { ...s }, action: a, total });
      if (done) break;
    }
    return total;
  };
  return {
    returns, snaps,
    get episode() { return episode; },
    /** Trains a slice; true once finished. The last snapshot is the learned policy with no exploring. */
    advance(count: number): boolean {
      for (let i = 0; i < count && episode < EPISODES; i++) {
        episode++;
        const frames = SNAP_AT.includes(episode) ? [] : undefined;
        returns.push(run(Math.max(0.05, 0.5 * (1 - episode / (EPISODES * 0.8))), true, frames));
        if (frames) snaps.push({ episode, frames, q: q.slice() });
      }
      if (episode < EPISODES) return false;
      if (snaps[snaps.length - 1].episode !== EPISODES) {
        const frames: Frame[] = [];
        run(0, false, frames);
        snaps.push({ episode: EPISODES, frames, q });
      }
      return true;
    },
  };
}

export function train(level: Level, weights: Record<string, number>, seed: number) {
  const t = makeTrainer(level, weights, seed);
  t.advance(EPISODES);
  return { returns: t.returns, snaps: t.snaps, final: t.snaps[t.snaps.length - 1] };
}
