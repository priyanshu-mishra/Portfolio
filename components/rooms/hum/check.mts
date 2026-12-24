// node components/rooms/hum/check.mts
import assert from 'node:assert/strict';
import * as loader from 'node:module';

// The logic files import each other without extensions, which Node needs told; tsc refuses .ts in a literal path.
type Next = (s: string, c: unknown) => unknown;
(loader as unknown as { registerHooks(h: { resolve(s: string, c: unknown, next: Next): unknown }): void }).registerHooks({ resolve: (s, c, next) => next(/^\.\/[\w-]+$/.test(s) ? `${s}.ts` : s, c) });
const { transcribe }: typeof import('./pitch') = await import('./pitch.ts' as string);
const { OPENINGS }: typeof import('./tunes') = await import('./tunes.ts' as string);
const { compose, keyOf, MANNERS }: typeof import('./compose') = await import('./compose.ts' as string);
const { mod, ORCH }: typeof import('./music') = await import('./music.ts' as string);
const { decode, encode, midi, scoreSvg }: typeof import('./files') = await import('./files.ts' as string);
const { hum }: typeof import('./synthhum') = await import('./synthhum.ts' as string);
type Tune = import('./music').Tune;

// Heard: vibrato, slides, noise, forty cents flat.
for (const [i, o] of OPENINGS.entries()) {
  const short: Tune = { bpm: 90, notes: o.tune.notes.slice(0, 12) };
  for (const cents of [-40, 0, 30]) {
    const got = transcribe(hum(short, 44100, { cents, seed: i + 3 }), 44100);
    const rel = (n: { m: number }[]) => n.map((x) => x.m - n[0].m).join(',');
    assert.equal(rel(got.notes), rel(short.notes), `${o.id} at ${cents} cents: the notes come back`);
    assert(Math.abs(mod(got.notes[0].m - short.notes[0].m + 6, 12) - 6) <= (cents === -40 ? 1 : 0), `${o.id}: the starting note`);
    const rhythm = got.notes.slice(0, -1).filter((n, j) => Math.abs((n.d * 60) / got.bpm - (short.notes[j].d * 60) / short.bpm) < 0.2).length;
    assert(rhythm >= 9, `${o.id}: the rhythm comes back (${rhythm} of 11)`);
  }
}
assert.equal(transcribe(new Float32Array(44100), 44100).notes.length, 0, 'silence gives nothing');

const key = (id: string) => { const k = keyOf(OPENINGS.find((o) => o.id === id)!.tune.notes); return `${k.tonic}${k.minor ? 'm' : ''}`; };
for (const o of OPENINGS) assert.equal(key(o.id), '0', `${o.id} is in C major`);

const odd: Tune[] = [{ bpm: 100, notes: [{ m: 72, t: 0, d: 1 }] }, { bpm: 60, notes: [69, 72, 76, 74, 72, 71, 68, 69].map((m, i) => ({ m, t: i, d: 1 })) },
  { bpm: 140, notes: Array.from({ length: 48 }, (_, i) => ({ m: 66 + ((i * 7) % 17), t: i * 0.5, d: 0.5 })) }];
let shortest = 99, longest = 0, pieces = 0;
for (const tune of [...OPENINGS.map((o) => o.tune), ...odd]) for (const seed of [1, 2, 3, 4, 5]) {
  const seen = new Set<string>();
  for (const m of MANNERS) {
    const p = compose(tune, m.id, seed), where = `${m.id} ${seed} ${tune.notes.length}`; pieces++;
    assert.deepEqual(compose(tune, m.id, seed), p, `${where}: same seed, same piece`);
    seen.add(JSON.stringify(p.notes));
    shortest = Math.min(shortest, p.secs); longest = Math.max(longest, p.secs);
    assert(p.secs >= 45 && p.secs <= 75, `${where}: ${p.secs.toFixed(1)} s`);
    for (const n of p.notes) {
      assert(Number.isFinite(n.t + n.d + n.m + n.v) && n.d > 0 && n.v > 0 && n.v <= 1, `${where}: sound numbers`);
      if (!ORCH[n.p].drum) assert(n.m >= ORCH[n.p].lo && n.m <= ORCH[n.p].hi, `${where}: ${n.m} is out of range for ${n.p}`);
    }
    const bass = p.notes.filter((n) => n.r === 'bass'), mel = p.notes.filter((n) => n.r === 'mel');
    for (let b = 0; b < p.beats; b++) {
      if (!(b % p.meter === 0 || (p.meter === 4 && b % 2 === 0))) continue;
      const at = (l: typeof bass) => l.filter((n) => n.t <= b + 1e-6 && n.t + n.d > b + 1e-6);
      for (const x of at(bass)) for (const y of at(mel)) assert(![1, 11].includes(mod(y.m - x.m, 12)), `${where}: semitone clash on beat ${b} (${y.p} ${y.m} / ${x.p} ${x.m})`);
    }
    const end = p.slots.at(-1)!.c, before = p.slots.findLast((s) => s.c !== end)!.c;
    assert(end.root === 0 && before.root === 7, `${where}: V then I`);
    const final = (l: typeof bass) => l.filter((n) => n.t + n.d >= p.beats - 0.01);
    assert(final(bass).length && final(mel).length && [...final(bass), ...final(mel)].every((n) => mod(n.m - p.tonic, 12) === 0), `${where}: ends on the tonic`);
    assert(p.parts.length === 7);
    const file = midi(p); assert.equal(String.fromCharCode(...file.slice(0, 4)), 'MThd'); assert(file.length > 2000);
    assert(scoreSvg(p, 'x').startsWith('<svg'));
  }
  assert.equal(seen.size, MANNERS.length, 'every manner is different');
}
const link = { tune: OPENINGS[0].tune, manner: 'waltz' as const, seed: 7 };
assert.deepEqual(decode(encode(link)), link, 'a link holds the tune');
for (const bad of ['', '#x', '#m=waltz&s=1&b=90&n=zz', '#m=polka&s=1&b=90&n=2s.0.2', '#m=waltz&s=1&b=9999&n=2s.0.2']) assert.equal(decode(bad), null, bad);
console.log(`hum: ok (${pieces} pieces, ${shortest.toFixed(0)} to ${longest.toFixed(0)} s)`);
