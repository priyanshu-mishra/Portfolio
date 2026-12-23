import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as loader from 'node:module';

// The logic files import each other without extensions, which Node needs told; tsc refuses .ts in a literal path.
type Next = (s: string, c: unknown) => unknown;
(loader as unknown as { registerHooks(h: { resolve(s: string, c: unknown, next: Next): unknown }): void }).registerHooks({ resolve: (s, c, next) => next(/^\.\/[\w-]+$/.test(s) ? `${s}.ts` : s, c) });
const { compose, FORM, FRESH, parallels, strong }: typeof import('./compose') = await import('./compose.ts' as string);
const { BANDS }: typeof import('./bands') = await import('./bands.ts' as string);
const { bend, decode, encode, READY, read }: typeof import('./gesture') = await import('./gesture.ts' as string);
const { isTone, mod, SCALE }: typeof import('./theory') = await import('./theory.ts' as string);
const { VOICES }: typeof import('./voices') = await import('./voices.ts' as string);
const { INSTRUMENTS, KITS, fold, resolve }: typeof import('./instruments') = await import('./instruments.ts' as string);
const { HITS, SETS }: typeof import('./samples') = await import('./samples.ts' as string);

const ffmpeg = !spawnSync('ffmpeg', ['-version']).error;
let seed = 5; const rnd = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 2 ** 32;
// Lines nobody would call musical: random walks at random speeds, a straight line, a flat one.
const wild = Array.from({ length: 12 }, () => { let y = rnd(), t = 0; return read(Array.from({ length: 60 }, (_, i) => ({ x: i / 60, y: (y = Math.min(1, Math.max(0, y + (rnd() - 0.5) * 0.25))), t: (t += 4 + rnd() * 90) })))!; });
const plain = [0, 0.6].map((k) => read(Array.from({ length: 40 }, (_, i) => ({ x: i / 40, y: 0.2 + (k * i) / 40, t: i * 16 })))!);
assert.equal(read([{ x: 0, y: 0, t: 0 }]), null, 'a dot is not a line');

let clashes = 0, met = 0;
for (const line of [...READY, ...wild, ...plain]) {
  assert.deepEqual(decode(encode(line)), line, 'a link holds the whole line');
  for (const band of BANDS) {
    let carry = FRESH, t0 = 0;
    for (let i = 0; i < FORM * 2 + 2; i++) {
      const ask = { line, reply: READY[i % 4], band, index: i, t0, carry }, s = compose(ask), where = `${band.id} ${i} ${s.kind}`;
      assert.deepEqual(compose(ask), s, 'same line, same music');
      const part = (p: string) => s.notes.filter((n) => n.p === p && !n.voice), lead = part('lead'), counter = part('counter'), bass = s.notes.filter((n) => n.p === 'bass' && n.voice !== 'spicc'), chord = (t: number) => s.slots.findLast((x) => x.t <= t + 1e-6)!.c;
      for (const n of [...lead, ...part('answer')]) {
        const c = chord(n.t);
        assert(SCALE[s.mode].includes(mod(n.m - s.tonic, 12)) || isTone(c, n.m), `${where}: ${n.m} is in the key or in the chord`);
        if (n.p === 'lead' && strong(n)) assert(isTone(c, n.m), `${where}: a strong note belongs to its chord`);
      }
      assert.equal(parallels(bass, counter).length, 0, `${where}: no parallel fifths or octaves against the bass`);
      assert.equal(parallels(lead, counter).length, 0, `${where}: nor against the lead`);
      for (const n of counter) { const l = lead.find((x) => x.t <= n.t + 1e-6 && x.t + x.d > n.t + 1e-6); if (l && n.t % 2 === 0) { met++; if ([1, 11, 13].includes(Math.abs(l.m - n.m))) clashes++; } }
      const end = s.slots.at(-1)!.c, last = lead.at(-1)!, dominant = (r: number) => [5, 7, 10].includes(mod(r - s.tonic, 12));
      if (s.kind === 'development' || s.kind === 'lift') assert(dominant(end.root), `${where}: stops on a chord that leads on`);
      else if (s.kind !== 'outro') assert.equal(mod(end.root - s.tonic, 12), 0, `${where}: comes home`);
      if (s.bars === 8 && s.kind !== 'development') {
        assert(dominant(chord(s.t0 + 15.9).root), `${where}: the first phrase stops half way`); assert.equal(mod(last.m - s.tonic, 12), 0, `${where}: the second ends on the home note`);
        assert.notEqual(mod(lead.filter((n) => n.t < s.t0 + 16).at(-1)!.m - s.tonic, 12), 0, `${where}: the question is not answered early`);
      }
      for (const n of s.notes) { assert(n.t >= s.t0 && n.d > 0 && n.v > 0 && n.v <= 1 && Number.isFinite(n.o)); assert(VOICES.includes(resolve(n, band, {}).synth), `${where}: ${n.voice ?? band.mix[n.p].voice} can be played`); }
      for (const x of s.slots) assert(x.voicing.length === band.parts, `${where}: every chord is voiced`);
      carry = s.carry; t0 += s.bars * 4;
    }
  }
}
assert(clashes / met < 0.01, `lead and second melody rub on ${clashes} of ${met} strong beats`);
assert(bend(READY[0], 0.5, 0.2).y[24] > READY[0].y[24], 'a pull changes the line');
assert.equal(decode('nonsense'), null);
// The instruments: enough of them, each with a synth stand-in, each recording present and in tune.
assert(INSTRUMENTS.length >= 14 && new Set(INSTRUMENTS.map((x) => x.family)).size >= 6);
for (const x of INSTRUMENTS) { assert(VOICES.includes(x.synth), `${x.id} has a stand-in`); if (x.set) assert(SETS[x.set]?.length, `${x.id} has recordings`); }
for (const k of Object.values(KITS)) for (const h of Object.values(k.map)) assert((HITS as readonly string[]).includes(h!), `kit hit ${h} exists`);
assert.equal(fold(30, SETS.flute) % 12, 30 % 12, 'folding keeps the note name');
const dir = new URL('../../../public/audio-kits/', import.meta.url);
for (const f of HITS) assert(existsSync(new URL(`${f}.mp3`, dir)), `${f} is on disk`);
/** McLeod pitch: the first strong peak of the normalised square difference. */
function pitch(x: Float32Array) {
  const SR = 44100, max = Math.min(SR / 25, x.length >> 1), n = new Float64Array(max);
  for (let t = 1; t < max; t++) { let a = 0, m = 0; for (let i = 0; i + t < x.length; i++) { a += x[i] * x[i + t]; m += x[i] * x[i] + x[i + t] * x[i + t]; } n[t] = m ? (2 * a) / m : 0; }
  let t = 1; while (t < max && n[t] > 0) t++;
  const peaks: number[] = [];
  while (t < max) { while (t < max && n[t] <= 0) t++; let b = t; while (t < max && n[t] > 0) { if (n[t] > n[b]) b = t; t++; } if (b < max - 1) peaks.push(b); }
  const top = Math.max(...peaks.map((p) => n[p])), p = peaks.find((p) => n[p] >= 0.9 * top)!, d = (n[p - 1] - n[p + 1]) / (2 * (n[p - 1] - 2 * n[p] + n[p + 1]));
  return { midi: 69 + 12 * Math.log2(SR / (p + d) / 440), q: n[p] };
}
let checked = 0, worst = 0;
for (const set of Object.values(SETS)) for (const [root, note, file] of set) {
  assert(existsSync(new URL(file, dir)), `${file} is on disk`);
  assert(Math.abs(root - note) <= 0.65, `${file}: the file is named ${note} and sounds ${root}`);
  if (!ffmpeg) continue;
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', fileURLToPath(new URL(file, dir)), '-f', 'f32le', '-']), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const best = [0.04, 0.2, 0.5].map((a) => Math.floor(a * 44100)).filter((a) => a + 4000 < x.length).map((a) => pitch(x.subarray(a, a + 8192))).reduce((a, c) => (c.q > a.q ? c : a));
  const off = Math.abs(best.midi - root) * 100; assert(off < 30, `${file}: ${off.toFixed(0)} cents from its root`); worst = Math.max(worst, off); checked++;
}
console.log(`samples: ${checked} pitched, worst ${worst.toFixed(1)} cents${ffmpeg ? '' : ' (no ffmpeg: skipped)'}`);
console.log(`one-line: ok (${met} strong beats, ${clashes} semitone rubs)`);
