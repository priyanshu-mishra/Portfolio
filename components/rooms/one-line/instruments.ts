/** Who can sit in: every instrument, the recordings or synth voice behind it, and which of them a note should use. */
import type { Band } from './bands';
import type { Note, Role } from './compose';
import { HITS, SETS, type Sample } from './samples';

export type Shape = 'violin' | 'viola' | 'bowed' | 'pizz' | 'guitar' | 'keys' | 'synth' | 'harp' | 'zither' | 'flute' | 'reed' | 'sax' | 'trumpet' | 'horn' | 'tuba' | 'bars' | 'tines' | 'kit' | 'hands' | 'timp';
export interface Instrument { id: string; name: string; family: string; shape: Shape; synth: string; set?: string; size: number }
const i = (id: string, name: string, family: string, shape: Shape, synth: string, set?: string, size = 1): Instrument => ({ id, name, family, shape, synth, set, size });
export const INSTRUMENTS: readonly Instrument[] = [
  i('piano', 'Piano', 'Keys', 'keys', 'piano', 'piano'), i('harpsichord', 'Harpsichord', 'Keys', 'keys', 'guitar', 'harpsichord'),
  i('violin', 'Violin', 'Strings', 'violin', 'violin', 'violin', 0.86), i('viola', 'Viola section', 'Strings', 'viola', 'viola', 'viola', 0.96), i('cello', 'Cello section', 'Strings', 'bowed', 'cello', 'cello', 1.1), i('upright', 'Double bass', 'Strings', 'pizz', 'upright', 'upright', 1.24), i('pizz', 'Pizzicato strings', 'Strings', 'pizz', 'pizz', 'pizz', 0.9), i('ensemble', 'String section', 'Strings', 'bowed', 'ensemble'),
  i('flute', 'Flute', 'Woodwinds', 'flute', 'flute', 'flute'), i('oboe', 'Oboe', 'Woodwinds', 'reed', 'clarinet', 'oboe', 0.94), i('clarinet', 'Clarinet', 'Woodwinds', 'reed', 'clarinet', 'clarinet'), i('bassoon', 'Bassoon', 'Woodwinds', 'reed', 'clarinet', 'bassoon', 1.2), i('saxophone', 'Tenor saxophone', 'Woodwinds', 'sax', 'clarinet', 'saxophone'),
  i('trumpet', 'Trumpet', 'Brass', 'trumpet', 'brass', 'trumpet', 0.9), i('horn', 'French horn', 'Brass', 'horn', 'horn', 'horn'), i('trombone', 'Trombone', 'Brass', 'trumpet', 'brass', 'trombone', 1.1), i('tuba', 'Tuba', 'Brass', 'tuba', 'moog', 'tuba', 1.15),
  i('marimba', 'Marimba', 'Mallets', 'bars', 'mallet', 'marimba'), i('vibraphone', 'Vibraphone', 'Mallets', 'bars', 'mallet', 'vibraphone'), i('glockenspiel', 'Glockenspiel', 'Mallets', 'bars', 'mallet', 'glockenspiel', 0.85), i('balafon', 'Balafon', 'Mallets', 'bars', 'mallet', 'balafon'),
  i('harp', 'Harp', 'Plucked', 'harp', 'nylon', 'harp', 1.2), i('dantranh', 'Đàn tranh', 'Plucked', 'zither', 'nylon', 'dantranh'), i('kalimba', 'Kalimba', 'Plucked', 'tines', 'mallet', 'kalimba', 0.8), i('mbira', 'Mbira', 'Plucked', 'tines', 'mallet', 'mbira', 0.86), i('nylon', 'Classical guitar', 'Plucked', 'guitar', 'nylon'), i('guitar', 'Electric guitar', 'Plucked', 'guitar', 'guitar'),
  i('epiano', 'Electric piano', 'Electronic', 'keys', 'epiano'), i('synth', 'Synth lead', 'Electronic', 'synth', 'synth'), i('moog', 'Synth bass', 'Electronic', 'synth', 'moog'),
];
export const INST = new Map(INSTRUMENTS.map((x) => [x.id, x]));

type Hit = (typeof HITS)[number];
/** A kit says which recording answers each written hit. A hit it leaves out keeps the synth drum. */
const kit = (name: string, shape: Shape, low: Hit, back: Hit, tick: Hit, air: Hit, tom: Hit, extra: Partial<Record<string, Hit>> = {}) => ({ name, shape, map: { kick: low, softkick: low, taiko: low, ge: low, snare: back, brushsnare: back, na: back, rim: tick, tin: tick, te: tick, hat: tick, brush: tick, shaker: air, open: air, tom, ...extra } as Record<string, Hit | undefined> });
export const KITS = {
  machine: { name: 'Drum machine', shape: 'kit' as Shape, map: {} as Record<string, Hit | undefined> },
  orchestra: kit('Orchestral percussion', 'timp', 'bassdrum', 'snare', 'snaretap', 'cymbal', 'bassdrum', { crash: 'cymbal', brush: 'snaretap', shaker: 'snaretap' }),
  hands: kit('Darbuka and frame drum', 'hands', 'framelow', 'darbuka1', 'darbuka3', 'shaker', 'framehand', { rim: 'darbuka2', tin: 'darbuka2' }),
  cajon: kit('Cajón and congas', 'hands', 'cajonlow', 'cajonslap', 'cajontip', 'shaker', 'tumba', { na: 'conga', tin: 'conga', ge: 'tumba' }),
};
export type KitId = keyof typeof KITS;
export type Picks = Partial<Record<Role, string>>;
export const CHOOSABLE: readonly Role[] = ['lead', 'chords', 'bass', 'pulse', 'counter', 'answer'];
export const PART: Record<Role, string> = { lead: 'Melody', chords: 'Chords', bass: 'Bass', pulse: 'Rhythm', counter: 'Colour', answer: 'Answer' };
/** True when this part may be given to this id: kits for the drums, instruments for everyone else. */
export const fits = (role: Role, id: string) => (role === 'pulse' ? id in KITS : INST.has(id));

export interface Voiced { synth: string; m: number; inst?: Instrument; sample?: Sample; hit?: string }
const nearest = (set: readonly Sample[], m: number) => set.reduce((a, b) => (Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a));
/** An instrument asked for a note it does not have plays it in the nearest octave it does. */
export function fold(m: number, set: readonly Sample[]) { const lo = set[0][0] - 5, hi = set.at(-1)![0] + 5; while (m < lo) m += 12; while (m > hi) m -= 12; return m; }
/** Which sound a written note gets, given what the visitor has chosen. */
export function resolve(n: Note, band: Band, picks: Picks): Voiced {
  const chosen = picks[n.p];
  if (n.p === 'pulse') {
    const k = (chosen ?? band.kit) as KitId | undefined, pitched = !n.voice;
    // A plucked pattern given to drummers: down beats low, two and four on the backbeat, the rest light.
    const hit = n.voice ?? (chosen ? (n.t % 1 ? 'hat' : n.t % 2 ? 'snare' : 'kick') : undefined);
    if (hit) { const file = k ? KITS[k].map[hit] : undefined; return { synth: hit, m: pitched ? 60 : n.m, hit, sample: file ? [n.m, n.m, `${file}.mp3`, 1] : undefined }; }
  }
  const id = (n.p === 'pulse' ? undefined : chosen) ?? (band.borrow ? band.mix[n.p].voice : n.voice ?? band.mix[n.p].voice), inst = INST.get(id), set = inst?.set ? SETS[inst.set] : undefined, m = set ? fold(n.m, set) : n.m;
  return { synth: inst?.synth ?? id, m, inst, sample: set && nearest(set, m) };
}
