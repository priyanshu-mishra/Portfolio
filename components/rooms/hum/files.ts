/** Keeping a piece: the link, a MIDI file, a printed score and a WAV. Nothing here holds any recorded sound. */
import { MANNERS, seconds, type Ev, type Manner, type Piece } from './compose';
import { mod, ORCH, SECS, type Sec, type Tune } from './music';

export interface Kept { tune: Tune; manner: Manner; seed: number }
/** Notes as pitch.start.length in eighth notes, base 36. */
export const encode = ({ tune, manner, seed }: Kept) => `#m=${manner}&s=${seed}&b=${tune.bpm}&n=${tune.notes.map((n) => [n.m, Math.round(n.t * 2), Math.round(n.d * 2)].map((x) => x.toString(36)).join('.')).join('_')}`;
export function decode(hash: string): Kept | null {
  const q = new URLSearchParams(hash.replace(/^#/, '')), manner = MANNERS.find((x) => x.id === q.get('m'))?.id, seed = Number(q.get('s')), bpm = Number(q.get('b'));
  const notes = (q.get('n') ?? '').split('_').slice(0, 65).map((s) => { const [m, t, d] = s.split('.').map((x) => parseInt(x, 36)); return { m, t: t / 2, d: d / 2 }; });
  const ok = notes.length <= 64 && notes.every((n, i) => n.m >= 48 && n.m <= 100 && n.t >= (i ? notes[i - 1].t + notes[i - 1].d : 0) && n.t <= 256 && n.d >= 0.5 && n.d <= 8);
  return manner && ok && Number.isInteger(seed) && seed >= 1 && seed <= 1e6 && bpm >= 40 && bpm <= 200 ? { tune: { notes, bpm }, manner, seed } : null;
}

const used = (p: Piece) => SECS.filter((s) => p.notes.some((n) => n.p === s));

export function midi(p: Piece) {
  const TPB = 480, bytes = (n: number, k: number) => Array.from({ length: k }, (_, i) => (n >> (8 * (k - 1 - i))) & 255);
  const vlq = (n: number) => { const out = [n & 127]; while ((n >>= 7)) out.unshift((n & 127) | 128); return out; };
  const chunk = (id: string, data: number[]) => [...id].map((c) => c.charCodeAt(0)).concat(bytes(data.length, 4), data);
  const track = (events: [number, number[]][]) => { let at = 0; const data: number[] = []; for (const [t, e] of events.sort((a, b) => a[0] - b[0] || (a[1][0] & 0xf0) - (b[1][0] & 0xf0))) { data.push(...vlq(t - at), ...e); at = t; } return chunk('MTrk', data.concat(0, 255, 47, 0)); };
  const text = (type: number, s: string) => { const b = [...new TextEncoder().encode(s)]; return [255, type, ...vlq(b.length), ...b]; };
  // The ritardando is written into the tempo track, one value per beat.
  const tempo: [number, number[]][] = [[0, [255, 88, 4, p.meter, 2, 24, 8]]];
  for (let b = 0, was = 0; b < p.beats; b++) { const us = Math.round((seconds(b + 1, p.beats, p.bpm) - seconds(b, p.beats, p.bpm)) * 1e6); if (us !== was) tempo.push([b * TPB, [255, 81, 3, ...bytes(was = us, 3)]]); }
  const chan = new Map<number, number>(); let free = 0;
  const tracks = used(p).map((s) => {
    const o = ORCH[s];
    let c = 9;
    if (!o.drum) { c = chan.get(o.gm) ?? (free === 9 ? ++free : free); if (!chan.has(o.gm)) { chan.set(o.gm, Math.min(15, c)); free++; } c = Math.min(15, c); }
    const ev: [number, number[]][] = [[0, text(3, o.name)]];
    if (!o.drum) ev.push([0, [0xc0 | c, o.gm]], [0, [0xb0 | c, 10, Math.round(64 + o.pan * 63)]]);
    for (const n of p.notes) if (n.p === s) { const key = o.drum ? o.gm : n.m, on = Math.round(n.t * TPB); ev.push([on, [0x90 | c, key, Math.max(1, Math.round(n.v * 112))]], [Math.max(on + 1, Math.round((n.t + n.d) * TPB) - 1), [0x80 | c, key, 0]]); }
    return track(ev);
  });
  return new Uint8Array([...chunk('MThd', [0, 1, ...bytes(tracks.length + 1, 2), ...bytes(TPB, 2)]), ...track(tempo), ...tracks.flat()]);
}

// ── the printed score ──
const LETTER = [0, 0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6], SIGN = ['', '♯', '', '♭', '', '', '♯', '', '♭', '', '♭', ''];
/** Staff position in steps above middle C, and the accidental. */
export const staffStep = (m: number) => ({ y: (Math.floor(m / 12) - 5) * 7 + LETTER[mod(m, 12)], sign: SIGN[mod(m, 12)] });
type Clef = 'treble' | 'alto' | 'bass' | 'drum';
const CLEF: Partial<Record<Sec, Clef>> = { va: 'alto', vc: 'bass', cb: 'bass', bn: 'bass', tbn: 'bass', tba: 'bass', timp: 'bass', snare: 'drum', bd: 'drum', cym: 'drum' };
/** The step of the middle line. */
const MIDDLE: Record<Clef, number> = { treble: 6, alto: 0, bass: -6, drum: 6 };
/** Clefs drawn as paths so no music font is needed: stave lines are 8 apart, the middle one at 0. */
export const CLEF_PATH: Record<Clef, string> = {
  treble: 'M2 22c-4 4-9 1-7-3 2-3 7-1 5 2M2 22c3-2 2-7 1-12L-1-18c-1-8 7-13 6-6-1 8-14 14-13 24 0 11 18 13 18 3 0-9-14-9-13 0 0 3 2 5 5 5',
  bass: 'M-7 17C4 12 9 5 8-3 7-11-6-11-6-3c0 5 7 5 7 0M12-12h.5M12-4h.5',
  alto: 'M-8-16V16M-4-16V16M-4 0C0-3 2-6 2-9c2 6 9 5 9-1S4-18 1-13M-4 0C0 3 2 6 2 9c2-6 9-5 9 1S4 18 1 13',
  drum: 'M-4-8V8M2-8V8',
};
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function scoreSvg(p: Piece, title: string) {
  const parts = used(p), bars = Math.ceil(p.beats / p.meter - 1e-6), per = p.meter === 3 ? 8 : 4, W = 1240, LEFT = 190, BW = (W - LEFT - 30) / per, ROW = 56;
  // Each staff gets the room its own highest and lowest notes need, so ledger lines never run into a neighbour.
  const staves = parts.map((s) => {
    const mine = p.notes.filter((n) => n.p === s).map((n) => staffStep(n.m).y).sort((a, b) => a - b);
    const clef: Clef = s === 'harp' || s === 'hpd' ? (mine[mine.length >> 1] < 0 ? 'bass' : 'treble') : CLEF[s] ?? 'treble';
    const reach = (y: number) => (clef === 'drum' ? 0 : (y - MIDDLE[clef]) * 4);
    return { s, clef, above: Math.max(ROW / 2, reach(mine.at(-1)!) + 30), below: Math.max(ROW / 2, -reach(mine[0]) + 30), mid: 0 };
  });
  let tall = 0; for (const x of staves) { x.mid = tall + x.above; tall += x.above + x.below; }
  const systems = Math.ceil(bars / per), SH = tall + 70, H = 150 + systems * SH;
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Bodoni Moda, Didot, Georgia, serif" fill="#101114"><rect width="${W}" height="${H}" fill="#fff"/>`,
    `<text x="${W / 2}" y="62" font-size="38" text-anchor="middle">${esc(title)}</text><text x="${W / 2}" y="94" font-size="17" font-style="italic" text-anchor="middle">${MANNERS.find((m) => m.id === p.manner)!.name}, in ${['C', 'D flat', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'A flat', 'A', 'B flat', 'B'][p.tonic]} ${p.minor ? 'minor' : 'major'}, ${p.bpm} beats a minute. Version ${p.seed}. All instruments written at sounding pitch.</text>`];
  const by = new Map<string, Ev[]>(); for (const n of p.notes) { const key = `${n.p}.${Math.floor(n.t / p.meter + 1e-6)}`; by.set(key, [...(by.get(key) ?? []), n]); }
  for (let sys = 0; sys < systems; sys++) {
    const top = 140 + sys * SH, first = sys * per, count = Math.min(per, bars - first);
    for (const part of p.parts) { const bar = Math.floor(part.t / p.meter + 1e-6) - first; if (bar >= 0 && bar < count) out.push(`<text x="${LEFT + bar * BW + 4}" y="${top - 2}" font-size="16" font-style="italic">${esc(part.name)}</text>`); }
    out.push(`<text x="${LEFT - 8}" y="${top - 2}" font-size="12" text-anchor="end">bar ${first + 1}</text><path d="M${LEFT} ${top + 20}V${top + 8 + tall}" stroke="#101114" stroke-width="2"/>`);
    staves.forEach(({ s, clef, mid: offset }) => {
      const mid = top + 8 + offset, drum = clef === 'drum', end = LEFT + count * BW;
      out.push(`<text x="14" y="${mid + 4}" font-size="15">${ORCH[s].name}</text><path d="${(drum ? [0] : [-2, -1, 0, 1, 2]).map((i) => `M${LEFT} ${mid + i * 8}H${end}`).join('')}" stroke="#101114" stroke-width=".7" fill="none"/>`,
        `<path transform="translate(${LEFT + 14} ${mid})" d="${CLEF_PATH[clef]}" stroke="#101114" stroke-width="1.6" fill="none" stroke-linecap="round"/>`);
      for (let b = 0; b < count; b++) {
        const x0 = LEFT + b * BW, notes = by.get(`${s}.${first + b}`) ?? [];
        out.push(`<path d="M${x0 + BW} ${mid - (drum ? 8 : 16)}v${drum ? 16 : 32}" stroke="#101114" stroke-width=".8"/>`);
        if (!notes.length) { out.push(`<rect x="${x0 + BW / 2 - 6}" y="${mid - (drum ? 0 : 8)}" width="12" height="4"/>`); continue; }
        for (const n of notes) {
          const at = n.t - (first + b) * p.meter, x = x0 + (b ? 10 : 36) + (at / p.meter) * (BW - (b ? 14 : 40));
          const st = staffStep(n.m), y = drum ? mid : mid - (st.y - MIDDLE[clef]) * 4, up = y > mid;
          for (let l = mid + 24; l <= y && !drum; l += 8) out.push(`<path d="M${x - 7} ${l}h14" stroke="#101114" stroke-width=".8"/>`);
          for (let l = mid - 24; l >= y && !drum; l -= 8) out.push(`<path d="M${x - 7} ${l}h14" stroke="#101114" stroke-width=".8"/>`);
          if (st.sign && !drum) out.push(`<text x="${x - 12}" y="${y + 4}" font-size="12">${st.sign}</text>`);
          out.push(`<ellipse cx="${x}" cy="${y}" rx="4.8" ry="3.5" transform="rotate(-18 ${x} ${y})" fill="${n.d >= 2 ? '#fff' : '#101114'}" stroke="#101114" stroke-width="1.2"/>`);
          if (n.d < 4) { const sx = up ? x + 4.4 : x - 4.4, sy = up ? y - 26 : y + 26; out.push(`<path d="M${sx} ${y}V${sy}${n.d < 1 ? `q${up ? '2 8 7 12' : '2 -8 7 -12'}` : ''}${n.d < 0.5 ? `M${sx} ${sy + (up ? 6 : -6)}q${up ? '2 8 7 12' : '2 -8 7 -12'}` : ''}" stroke="#101114" stroke-width="1" fill="none"/>`); }
          if (n.d === 1.5 || n.d === 3) out.push(`<circle cx="${x + 9}" cy="${y - 2}" r="1.6"/>`);
        }
      }
    });
  }
  return out.join('') + '</svg>';
}

export function wav(ch: Float32Array[], sr: number) {
  const n = ch[0].length, buf = new DataView(new ArrayBuffer(44 + n * ch.length * 2)), str = (at: number, s: string) => [...s].forEach((c, i) => buf.setUint8(at + i, c.charCodeAt(0)));
  str(0, 'RIFF'); buf.setUint32(4, buf.byteLength - 8, true); str(8, 'WAVEfmt '); buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, ch.length, true);
  buf.setUint32(24, sr, true); buf.setUint32(28, sr * ch.length * 2, true); buf.setUint16(32, ch.length * 2, true); buf.setUint16(34, 16, true); str(36, 'data'); buf.setUint32(40, n * ch.length * 2, true);
  for (let i = 0, at = 44; i < n; i++) for (const c of ch) { buf.setInt16(at, Math.round(Math.max(-1, Math.min(1, c[i])) * 32767), true); at += 2; }
  return new Uint8Array(buf.buffer);
}
