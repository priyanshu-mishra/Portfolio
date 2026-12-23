import assert from 'node:assert/strict';
// @ts-expect-error the installed @types/node predates registerHooks
import { registerHooks } from 'node:module';
registerHooks({ resolve: (spec: string, ctx: unknown, next: (s: string, c: unknown) => unknown) => next(/^\.\/[\w-]+$/.test(spec) ? `${spec}.ts` : spec, ctx) });
const { Flight, fly, search } = await import('./sim');
const { CHARTS } = await import('./charts');
const { DEFAULT_SKY, MOST, decode, encode, skyChart } = await import('./sky');

// energy in a field that stands still: a heavy centre and one motionless body
const still = { name: '', line: '', mu: 720000, R: 1, from: [-200, 0] as [number, number], vmax: 60, view: 2000, T: 200, ghost: 1, rings: [], bodies: [{ r: 1e-9, ph: 0, mu: 40000, R: 1 }] };
const f = new Flight({ ...still, mu: 680000 }, { a: -1.4, p: 0.9 });
const energy = () => (f.vx * f.vx + f.vy * f.vy) / 2 - 680000 / Math.hypot(f.x, f.y) - 40000 / Math.hypot(f.x, f.y);
const e0 = energy();
let drift = 0;
while (f.advance() === 'flying') drift = Math.max(drift, Math.abs(energy() - e0) / Math.abs(e0));
assert.ok(f.step > 5000 && drift < 1e-4, `energy drift ${drift} over ${f.step} steps`);
console.log(`energy drift ${drift.toExponential(1)} over ${f.step} steps (bound 1e-4)`);

for (const [i, c] of CHARTS.entries()) {
  // the stored push wins, and replays to the same bits
  const a = fly(c, c.solve), b = fly(c, c.solve);
  assert.equal(a.end, 'arrived', `chart ${i + 1}: stored push ${a.end}`);
  assert.deepEqual([a.x, a.y, a.vx, a.vy, a.step], [b.x, b.y, b.vx, b.vy, b.step]);
  // and a search from nothing finds one too
  const found = search(c, 180, 33);
  assert.ok(found.wins > 0, `chart ${i + 1} (${c.name}): no solution found`);
  // where a planet is needed, there is no way without its pull
  if (c.needs) assert.equal(search({ ...c, bodies: c.bodies.map((q) => ({ ...q, mu: 0 })) }, 180, 33).wins, 0, `chart ${i + 1}: solvable without planets`);
  console.log(`chart ${i + 1} ${c.name}: ${found.wins} winning pushes of 5940${c.needs ? ', none without the planets' : ''}`);
}

// the assist is real: the probe leaves chart 2's planet faster in the sun's frame than it could have
const assist = new Flight(CHARTS[1], CHARTS[1].solve), sun = () => assist.speed ** 2 / 2 - CHARTS[1].mu / Math.hypot(assist.x, assist.y);
const before = sun();
while (assist.advance() === 'flying');
assert.ok(sun() > before + 100, 'chart 2 gains orbital energy');
const burnt = { step: 100, a: 1 };
assert.equal(fly(CHARTS[0], CHARTS[0].solve, burnt).x, fly(CHARTS[0], CHARTS[0].solve, burnt).x);

// links
assert.deepEqual(decode(`#${encode(DEFAULT_SKY)}`), DEFAULT_SKY);
assert.deepEqual(decode(encode({ planets: [], ring: [-480, 480] })), { planets: [], ring: [-480, 480] });
for (const bad of ['', '#c=2', 'sky=1.2.3~0.0', 'sky=..~0.0', `sky=${Array(MOST + 1).fill('100.0.5000.1').join('_')}~0.0`, 'sky=<script>~0.0']) assert.equal(decode(bad), null, bad);
assert.equal(decode('sky=999999.725.1.0~9999.0')!.planets[0].r, 420);
assert.equal(skyChart(DEFAULT_SKY).bodies.length, 2);
console.log('ok');
