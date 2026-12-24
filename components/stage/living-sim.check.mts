// node components/stage/living-sim.check.mts
import assert from 'node:assert';
// @ts-expect-error node needs the .ts extension
import { AGENTS, PATHS, RING, SIM_H, SIM_W, createBoard, createChimes, createFlock, createMarket, descend, loss } from './living-sim.ts';

const out = new Float32Array(SIM_W * SIM_H * 4), flat = { x: 0, z: 0, depth: 0 };
const ends = (press: typeof flat, cx: number, cz: number) => { descend(out, press); let n = 0; for (let i = 0; i < PATHS; i++) { const o = (i * SIM_W + SIM_W - 1) * 4; if (Math.hypot(out[o] - cx, out[o + 1] - cz) < 0.45) n++; } return n; };
const basin = ends(flat, 0.55, 0.03), valley = ends({ x: -0.7, z: -0.6, depth: 1.3 }, -0.7, -0.6);
console.log('settle in the basin', basin, 'of', PATHS, '; in a pressed valley', valley);
assert(basin > PATHS * 0.8); assert(valley > PATHS * 0.25); assert(Number.isFinite(loss(0, 0, flat)[0]));

const F = createFlock(), outside = () => { let n = 0; for (let i = 0; i < AGENTS; i++) if (Math.hypot(F.p[i * 2], F.p[i * 2 + 1]) > RING) n++; return n; };
for (let i = 0; i < 240; i++) F.step(1 / 60, 0, 0);
assert(outside() === 0, 'a light inside keeps them inside');
for (let i = 0; i < 300; i++) F.step(1 / 60, 1.8, 0);
console.log('followed the light out:', outside(), 'of', AGENTS); assert(outside() > AGENTS * 0.8);

const M = createMarket();
for (let i = 0; i < 180; i++) M.step(1 / 60, { x: M.price, y: 0 });
const before = M.price; let peak = before;
for (let i = 0; i < 40; i++) { M.step(1 / 60, { x: 1.2, y: 0 }); peak = Math.max(peak, M.price); }
for (let i = 0; i < 600; i++) M.step(1 / 60, { x: 1.2, y: 0 });
console.log('price', before.toFixed(2), 'shoved to', peak.toFixed(2), 'recovers to', M.price.toFixed(2));
assert(peak - before > 0.5); assert(Math.abs(M.price) < 0.5);
const B = createBoard(), hand = { x: -1, y: 0 };
B.step(1 / 60, hand); const held = B.held, x0 = B.at[held][0];
for (let i = 0; i < 40; i++) { hand.x += 0.03; B.step(1 / 60, hand); }
console.log('block', held, 'carried', (B.at[held][0] - x0).toFixed(2)); assert(held >= 0 && B.at[held][0] - x0 > 0.8);
for (let i = 0; i < 60; i++) B.step(1 / 60, hand); assert(B.held === -1, 'resting drops it');
const tubes = [-1, 0, 1].map((x) => ({ x, z: 0, len: 1 })), K = createChimes(tubes, 1), rung = new Set<number>();
for (let i = 0; i <= 60; i++) K.step(1 / 60, { x: -0.5 + i / 60, y: 0.5 }).forEach((s) => rung.add(s.i));
assert.deepEqual([...rung], [1], 'only the chime that was passed rings'); assert(Math.abs(K.ax[1]) > 0.01);
for (let i = 0; i < 60; i++) assert(K.step(1 / 60, { x: 1 - i / 30, y: 3 }).length === 0, 'above the rail nothing is struck');
console.log('ok');
