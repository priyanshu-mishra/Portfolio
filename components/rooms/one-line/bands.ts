/** Eight bands: what each one plays, how it plays, how it is mixed and what the night looks like around it. */
import type { Role } from './compose';
import type { Harmony, Mode } from './theory';

/** Level (dB), pan, high-pass, a tone band [Hz, dB], air above 5 kHz (dB), room and echo sends. */
export interface Strip { voice: string; db: number; pan: number; hp: number; bell: readonly [number, number]; air: number; room: number; echo: number }
export interface Look {
  sky: string; low: string; ground: string; hill: string; home: string; away: string; pull: string; lent: string; ribbon: string; second: string; mark: string; disc: string;
}
export type Style = 'strings' | 'midnight' | 'desert' | 'film' | 'drone';
export interface Band {
  /** Which way of arranging it follows. A borrowed style keeps this band's own instruments throughout. */
  style: Style; borrow?: boolean; kit?: 'orchestra' | 'hands' | 'cajon';
  id: string; name: string; about: string; seed: number; modes: readonly [Mode, Mode]; keys: readonly number[]; bpm: number; h: Harmony; rhythm: readonly number[]; sync: number; parts: number;
  range: { lead: number; counter: readonly [number, number]; bass: readonly [number, number]; chords: readonly [number, number]; answer: number };
  climb: number; pedal: boolean; swing: number; loose: number; lay: number; under: boolean; glide: Partial<Record<Role, number>>;
  players: Record<Role, string>; mix: Record<Role, Strip>; hall: { secs: number; dark: number; pre: number; level: number }; echo: { beats: number; back: number; dark: number }; duck: number; drive: number; gain: number;
  look: Look;
}
const s = (voice: string, db: number, pan: number, hp: number, bell: [number, number], air: number, room: number, echo = 0): Strip => ({ voice, db, pan, hp, bell, air, room, echo });

export const BANDS: readonly Band[] = [
  {
    id: 'strings', style: 'strings', name: 'Strings', about: 'A small string group and a piano in a wooden room.', seed: 11, modes: ['ionian', 'aeolian'], keys: [9, 2, 7, 4, 0, 5, 10], bpm: 84,
    h: { functional: true, sevenths: false, ninths: false }, rhythm: [1, 1, 1, 2, 1, 1, 2, 1], sync: 0, parts: 3,
    range: { lead: 75, counter: [55, 72], bass: [36, 55], chords: [55, 77], answer: 70 }, climb: 5, pedal: false, swing: 0, loose: 0.011, lay: 0.006, under: true, glide: { lead: 0.03, counter: 0.03 },
    players: { lead: 'Violin', counter: 'Viola', bass: 'Cello', chords: 'Piano', pulse: 'Plucked strings', answer: 'Clarinet' },
    mix: { lead: s('violin', -7, -0.22, 180, [2600, -2], 1.5, 0.3), counter: s('viola', -11.5, 0.3, 130, [420, -1.5], 0, 0.3), bass: s('cello', -2, 0.12, 45, [220, -2], 0, 0.2), chords: s('piano', -3, -0.05, 90, [300, -2.5], 1, 0.24), pulse: s('pizz', -2, 0.42, 110, [900, 1], 0, 0.3), answer: s('clarinet', -6, -0.45, 160, [1500, 1], 0, 0.34) },
    hall: { secs: 1.9, dark: 0.42, pre: 0.018, level: 0.8 }, echo: { beats: 0.75, back: 0.2, dark: 2500 }, duck: 0, drive: 1.05, gain: 2.3,
    look: { sky: '#0B1038', low: '#2B2A6B', ground: '#171C57', hill: '#35347F', home: '#5E57B5', away: '#8A6FC4', pull: '#C77BB0', lent: '#5AA6A6', ribbon: '#F5EFE0', second: '#FF9EC7', mark: '#F5EFE0', disc: '#FFD9E8' },
  },
  {
    id: 'midnight', style: 'midnight', name: 'Past midnight', about: 'Broken beat, electric piano and a round bass.', seed: 23, modes: ['ionian', 'dorian'], keys: [5, 0, 7, 2, 9, 4, 10], bpm: 116,
    h: { functional: false, sevenths: true, ninths: true }, rhythm: [1, 1, 1, 1, 1, 1, 2, 1], sync: 1, parts: 4,
    range: { lead: 74, counter: [62, 79], bass: [31, 48], chords: [52, 75], answer: 79 }, climb: 3, pedal: false, swing: 0.024, loose: 0.005, lay: 0.014, under: false, glide: { lead: 0.05 },
    players: { lead: 'Synth voice', counter: 'Mallets', bass: 'Bass', chords: 'Electric piano', pulse: 'Drums', answer: 'Flute' },
    mix: { lead: s('synth', -6, 0.06, 220, [1200, -1.5], 1, 0.24, 0.26), counter: s('mallet', -3, -0.4, 250, [900, -1], 1, 0.26, 0.3), bass: s('moog', 0, 0, 32, [180, -2], -2, 0), chords: s('epiano', -8, 0.12, 130, [350, -2.5], 1.5, 0.2, 0.06), pulse: s('kit', -3.5, 0, 28, [380, -3], 1, 0.09), answer: s('flute', -4, 0.45, 260, [2200, 0], 0, 0.3, 0.2) },
    hall: { secs: 1.3, dark: 0.36, pre: 0.012, level: 0.7 }, echo: { beats: 0.75, back: 0.42, dark: 2600 }, duck: 5, drive: 1.35, gain: -0.8,
    look: { sky: '#070E33', low: '#0F2C66', ground: '#0C1B52', hill: '#123A78', home: '#1F6FA8', away: '#2FA7A0', pull: '#F08A4B', lent: '#D9578C', ribbon: '#FFE27A', second: '#7FE3E0', mark: '#FFE27A', disc: '#F08A4B' },
  },
  {
    id: 'desert', style: 'desert', name: 'Desert', about: 'Two guitars, a tape echo and a lot of air.', seed: 37, modes: ['mixolydian', 'aeolian'], keys: [4, 9, 2, 7, 4, 9, 2], bpm: 74,
    h: { functional: false, sevenths: false, ninths: false }, rhythm: [1, 1, 1, 1, 1, 1, 2, 1], sync: 0.45, parts: 3,
    range: { lead: 65, counter: [64, 81], bass: [28, 47], chords: [50, 69], answer: 82 }, climb: 7, pedal: false, swing: 0, loose: 0.014, lay: 0.018, under: false, glide: { counter: 0.16, answer: 0.07 },
    players: { lead: 'Guitar', counter: 'Slide', bass: 'Upright bass', chords: 'Second guitar', pulse: 'Brushes', answer: 'Whistle' },
    mix: { lead: s('guitar', -3, -0.12, 110, [2400, 1.5], 0, 0.26, 0.34), counter: s('slide', -4, 0.42, 200, [1100, -1], 0, 0.4, 0.3), bass: s('upright', 2, 0.04, 34, [240, -2], 0, 0.06), chords: s('nylon', 0, 0.34, 120, [260, -2.5], 1.5, 0.22, 0.08), pulse: s('kit', -3.5, -0.08, 30, [420, -2], 0, 0.16), answer: s('whistle', -8, -0.34, 400, [2500, 0], 0, 0.45, 0.3) },
    hall: { secs: 2.3, dark: 0.3, pre: 0.03, level: 0.85 }, echo: { beats: 0.75, back: 0.46, dark: 1900 }, duck: 0, drive: 1.25, gain: 0,
    look: { sky: '#1B0C35', low: '#6B2147', ground: '#3A1240', hill: '#7A2A48', home: '#A23E48', away: '#D0693F', pull: '#F2A65A', lent: '#6E5AA8', ribbon: '#FFF0D2', second: '#FF9A62', mark: '#FFD9A0', disc: '#FF7A45' },
  },
  {
    id: 'film', style: 'film', name: 'Film score', about: 'Horns, low strings and timpani on a big stage.', seed: 53, modes: ['lydian', 'aeolian'], keys: [2, 9, 0, 7, 5, 10, 3], bpm: 92,
    h: { functional: true, sevenths: false, ninths: false }, rhythm: [1, 1, 1, 1, 1, 1, 2, 1], sync: 0.15, parts: 4,
    range: { lead: 62, counter: [69, 88], bass: [29, 48], chords: [48, 69], answer: 57 }, climb: 4, pedal: false, swing: 0, loose: 0.013, lay: 0.01, under: false, glide: { lead: 0.03, answer: 0.05 },
    players: { lead: 'Horns', counter: 'High strings', bass: 'Low strings', chords: 'Low brass', pulse: 'Timpani', answer: 'Solo cello' },
    mix: { lead: s('horn', -6, -0.25, 90, [700, 1], 1.5, 0.38), counter: s('ensemble', -7.5, 0.12, 240, [3000, -1.5], 1, 0.4), bass: s('spicc', -4, 0.3, 36, [250, -2.5], 1, 0.26), chords: s('brass', -9, 0.18, 70, [320, -3], 0, 0.36), pulse: s('kit', -5, 0, 28, [300, -2], 1.5, 0.34), answer: s('cello', -4.5, -0.4, 90, [400, 0], 1, 0.36) },
    hall: { secs: 3, dark: 0.34, pre: 0.032, level: 0.8 }, echo: { beats: 1, back: 0.1, dark: 2000 }, duck: 0, drive: 1.1, gain: -1.3,
    look: { sky: '#050816', low: '#1C2A4A', ground: '#0B1230', hill: '#24375C', home: '#48608A', away: '#7A8FB0', pull: '#D9A441', lent: '#A8434A', ribbon: '#FFD27A', second: '#CFE0F5', mark: '#F2F5FA', disc: '#E8EEF8' },
  },
  {
    id: 'drone', style: 'drone', name: 'Drone', about: 'A bowed voice over a drone, with hand drums in a cycle of sixteen beats.', seed: 71, modes: ['mixolydian', 'dorian'], keys: [2, 1, 2, 3, 4, 2, 0], bpm: 88,
    h: { functional: false, sevenths: false, ninths: false, roots: [0, 5, 7, 10] }, rhythm: [1, 1, 1, 1, 1, 1, 1, 1], sync: 0.1, parts: 2,
    range: { lead: 65, counter: [69, 86], bass: [33, 45], chords: [50, 69], answer: 74 }, climb: 5, pedal: true, swing: 0, loose: 0.009, lay: 0.004, under: false, glide: { lead: 0.13, counter: 0.09, answer: 0.1 },
    players: { lead: 'Bowed voice', counter: 'Wood flute', bass: 'Low drone', chords: 'Plucked drone', pulse: 'Hand drums', answer: 'Reed' },
    mix: { lead: s('sarangi', -5, -0.12, 150, [1100, 1], 3, 0.3, 0.08), counter: s('flute', -6, 0.36, 260, [2000, 0], 0, 0.34, 0.14), bass: s('lowdrone', -1, 0, 40, [200, -1], 0, 0.2), chords: s('tanpura', 2, 0.24, 80, [300, -1.5], 3.5, 0.26), pulse: s('kit', -5.5, 0.06, 40, [420, -1.5], 1, 0.14), answer: s('clarinet', -9, -0.42, 160, [1300, 1], 0, 0.34) },
    hall: { secs: 2.1, dark: 0.4, pre: 0.02, level: 0.75 }, echo: { beats: 1, back: 0.28, dark: 2200 }, duck: 0, drive: 1.1, gain: -1.3,
    look: { sky: '#04202B', low: '#0B4A4A', ground: '#07303A', hill: '#0F5550', home: '#1F7F6B', away: '#4FA36B', pull: '#E0B040', lent: '#C8643C', ribbon: '#FFC861', second: '#8FE0C0', mark: '#FFE9C2', disc: '#FF9E4A' },
  },
  {
    id: 'chamber', style: 'strings', borrow: true, name: 'Chamber', about: 'Oboe, harpsichord and cellos in a small hall.', seed: 89, modes: ['ionian', 'aeolian'], keys: [7, 2, 9, 0, 5, 4, 10], bpm: 96,
    h: { functional: true, sevenths: false, ninths: false }, rhythm: [1, 1, 1, 2, 1, 1, 2, 1], sync: 0, parts: 3,
    range: { lead: 74, counter: [55, 72], bass: [36, 55], chords: [52, 74], answer: 76 }, climb: 4, pedal: false, swing: 0, loose: 0.009, lay: 0.004, under: true, glide: {},
    players: { lead: 'Oboe', counter: 'Clarinet', bass: 'Cello section', chords: 'Harpsichord', pulse: 'Pizzicato strings', answer: 'Flute' },
    mix: { lead: s('oboe', -8, -0.2, 180, [2600, -2], 0, 0.3), counter: s('clarinet', -11, 0.3, 130, [420, -1.5], 0, 0.3), bass: s('cello', -3, 0.1, 45, [220, -2], 0, 0.2), chords: s('harpsichord', -6, -0.05, 90, [300, -2], 0, 0.22), pulse: s('pizz', -4, 0.42, 110, [900, 1], 0, 0.3), answer: s('flute', -7, -0.45, 160, [1500, 1], 0, 0.34) },
    hall: { secs: 1.6, dark: 0.46, pre: 0.014, level: 0.75 }, echo: { beats: 0.75, back: 0.12, dark: 2500 }, duck: 0, drive: 1.05, gain: 4.3,
    look: { sky: '#21102F', low: '#5B2A55', ground: '#2E1440', hill: '#6E3A68', home: '#8E5A8C', away: '#B9728F', pull: '#E59A86', lent: '#5F9C9A', ribbon: '#FBEEDC', second: '#F5A9A0', mark: '#FBEEDC', disc: '#FFD6B8' },
  },
  {
    id: 'brass', style: 'film', borrow: true, kit: 'orchestra', name: 'Brass', about: 'Trumpet, horn, trombone and tuba with orchestral percussion.', seed: 97, modes: ['ionian', 'dorian'], keys: [10, 5, 3, 0, 8, 7, 2], bpm: 100,
    h: { functional: true, sevenths: false, ninths: false }, rhythm: [1, 1, 1, 1, 1, 1, 2, 1], sync: 0.15, parts: 3,
    range: { lead: 70, counter: [55, 72], bass: [31, 48], chords: [48, 67], answer: 74 }, climb: 3, pedal: false, swing: 0, loose: 0.01, lay: 0.008, under: true, glide: {},
    players: { lead: 'Trumpet', counter: 'French horn', bass: 'Tuba', chords: 'Trombone', pulse: 'Orchestral percussion', answer: 'Tenor saxophone' },
    mix: { lead: s('trumpet', -7, -0.2, 120, [1800, -2], 0, 0.3), counter: s('horn', -10, 0.32, 90, [700, 1], 0, 0.36), bass: s('tuba', -4, 0.05, 30, [250, -2], 0, 0.16), chords: s('trombone', -10, 0.2, 70, [320, -3], 0, 0.3), pulse: s('kit', -11, 0, 28, [300, -2], 0, 0.3), answer: s('saxophone', -8, -0.4, 100, [900, -1], 0, 0.32) },
    hall: { secs: 2.4, dark: 0.36, pre: 0.026, level: 0.75 }, echo: { beats: 1, back: 0.08, dark: 2000 }, duck: 0, drive: 1.05, gain: 2.4,
    look: { sky: '#23070F', low: '#6E1A22', ground: '#3A0C18', hill: '#7C2327', home: '#9C3A2E', away: '#C0622F', pull: '#E9A93A', lent: '#3F7C78', ribbon: '#FFE9B8', second: '#FFB347', mark: '#FFE9B8', disc: '#FFC15E' },
  },
  {
    id: 'zither', style: 'desert', borrow: true, kit: 'hands', name: 'Zither and mbira', about: 'Vietnamese zither, mbira, kalimba, balafon and hand drums, tuned to fit the song.', seed: 107, modes: ['mixolydian', 'dorian'], keys: [2, 7, 9, 4, 0, 5, 11], bpm: 92,
    h: { functional: false, sevenths: false, ninths: false }, rhythm: [1, 1, 1, 1, 1, 1, 2, 1], sync: 0.45, parts: 3,
    range: { lead: 66, counter: [60, 76], bass: [31, 48], chords: [50, 69], answer: 69 }, climb: 5, pedal: false, swing: 0.02, loose: 0.011, lay: 0.008, under: false, glide: {},
    players: { lead: 'Đàn tranh', counter: 'Kalimba', bass: 'Double bass', chords: 'Mbira', pulse: 'Darbuka and frame drum', answer: 'Balafon' },
    mix: { lead: s('dantranh', -2, -0.15, 110, [2400, 1], 0, 0.26, 0.16), counter: s('kalimba', -3, 0.38, 180, [900, -1], 0, 0.3, 0.14), bass: s('upright', 1, 0.04, 34, [240, -2], 0, 0.08), chords: s('mbira', -5, 0.26, 100, [320, -2], 0, 0.24), pulse: s('kit', -5, -0.08, 30, [420, -2], 0, 0.14), answer: s('balafon', -4, -0.36, 120, [1200, 0], 0, 0.3, 0.12) },
    hall: { secs: 1.5, dark: 0.34, pre: 0.016, level: 0.7 }, echo: { beats: 0.75, back: 0.24, dark: 2200 }, duck: 0, drive: 1.1, gain: 2.9,
    look: { sky: '#06231B', low: '#0F4D3A', ground: '#083024', hill: '#14603F', home: '#2C7A4B', away: '#7A9A3C', pull: '#E5A92E', lent: '#C4553B', ribbon: '#FFF1CF', second: '#FFB23E', mark: '#FFF1CF', disc: '#F4C152' },
  },
];
export const bandOf = (id: string | null) => BANDS.find((b) => b.id === id) ?? BANDS[0];
