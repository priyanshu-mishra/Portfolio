/** The numbers: every move in one table, the four styles, the cancel routes. Balance lives here. */

export const ACTS = ['straight', 'power', 'low', 'high', 'knee', 'grab', 'guard', 'evade'] as const;
export type Act = (typeof ACTS)[number];
export const A: Record<Act, number> = { straight: 0, power: 1, low: 2, high: 3, knee: 4, grab: 5, guard: 6, evade: 7 };

/** high: ducking passes under it. body: either guard stops it. rise: only a standing guard does.
 *  low: only a low guard does. grab: no guard does. */
export type Height = 'high' | 'body' | 'rise' | 'low' | 'grab';
export type Fam = 'punch' | 'kick' | 'close' | 'grab';
export interface Move {
  id: MoveId; name: string; keys: string; fam: Fam; act: number;
  startup: number; active: number; rec: number; reach: number; height: Height;
  dmg: number; stam: number; onHit: number; onBlock: number; line: boolean; kd: 'never' | 'counter' | 'always';
}

//     id            name                 keys                  fam      act         su ac rc  reach height  dmg st hit blk line kd
const ROWS = [
  ['jab',        'Jab',               'Punch',              'punch', 'straight',  5, 2,  9,  96, 'high',  3,  3,   3,  0, 1, 'never'],
  ['cross',      'Cross',             'Forward + Punch',    'punch', 'straight',  8, 3, 14, 106, 'high',  6,  6,   3, -3, 1, 'never'],
  ['hook',       'Hook',              'Back + Punch',       'punch', 'power',    10, 3, 17,  88, 'high',  8,  8,   4, -5, 0, 'counter'],
  ['uppercut',   'Uppercut',          'Down-forward + Punch','punch','power',    10, 3, 20,  82, 'rise',  9,  9,   5, -8, 0, 'counter'],
  ['overhand',   'Overhand',          'Power + forward + Punch','punch','power', 16, 3, 20, 100, 'rise', 11, 12,   5, -6, 0, 'counter'],
  ['bodyJab',    'Body jab',          'Down + Punch',       'punch', 'straight',  7, 2, 12,  94, 'body',  4,  4,   2, -2, 1, 'never'],
  ['bodyHook',   'Body hook',         'Down-back + Punch',  'punch', 'power',    10, 3, 16,  84, 'body',  7,  7,   3, -4, 0, 'never'],
  ['backfist',   'Spinning backfist', 'Power + back + Punch','punch','power',    17, 3, 22, 104, 'high', 11, 12,   5, -9, 0, 'counter'],
  ['elbow',      'Elbow',             'Power + Punch',      'close', 'knee',      7, 2, 16,  70, 'high',  8,  8,   4, -4, 0, 'never'],
  ['upElbow',    'Rising elbow',      'Power + down + Punch','close','knee',      9, 3, 19,  68, 'rise',  9, 10,   5, -8, 0, 'counter'],
  ['lowKick',    'Low kick',          'Down + Kick',        'kick',  'low',      11, 3, 17, 112, 'low',   6,  7,   1, -5, 0, 'never'],
  ['calfKick',   'Calf kick',         'Down-forward + Kick','kick',  'low',       9, 2, 15, 108, 'low',   4,  5,   2, -4, 0, 'never'],
  ['bodyKick',   'Body kick',         'Kick',               'kick',  'high',     13, 3, 19, 118, 'body',  9, 10,   2, -7, 0, 'never'],
  ['highKick',   'High kick',         'Up + Kick',          'kick',  'high',     16, 3, 23, 116, 'high', 13, 13,   4,-10, 0, 'counter'],
  ['teep',       'Front kick',        'Forward + Kick',     'kick',  'high',     11, 3, 18, 128, 'body',  5,  7,   2, -5, 1, 'never'],
  ['spinKick',   'Spinning back kick','Back + Kick',        'kick',  'high',     18, 4, 24, 130, 'body', 13, 15,   6,-11, 1, 'counter'],
  ['sweep',      'Sweep',             'Down-back + Kick',   'kick',  'low',      15, 3, 27, 112, 'low',   7, 12,   8,-14, 0, 'always'],
  ['axeKick',    'Axe kick',          'Power + back + Kick','kick',  'high',     19, 3, 22, 108, 'rise', 12, 14,   6, -5, 0, 'counter'],
  ['knee',       'Knee',              'Power + Kick',       'close', 'knee',      9, 3, 17,  78, 'rise',  8,  9,   3, -5, 0, 'never'],
  ['flyingKnee', 'Flying knee',       'Power + forward + Kick','close','knee',   15, 5, 24, 138, 'rise', 12, 17,   7,-12, 1, 'counter'],
  ['clinch',     'Clinch',            'Grab',               'grab',  'grab',      8, 3, 20,  74, 'grab',  0,  6,   0,  0, 0, 'never'],
  ['hipThrow',   'Hip throw',         'Forward + Grab',     'grab',  'grab',     10, 3, 26,  72, 'grab', 14, 14,   0,  0, 0, 'always'],
  ['trip',       'Foot sweep throw',  'Back + Grab',        'grab',  'grab',      8, 3, 24,  80, 'grab', 10, 10,   0,  0, 0, 'always'],
  ['takedown',   'Takedown',          'Down + Grab',        'grab',  'grab',     15, 6, 30, 132, 'grab',  8, 16,   0,  0, 0, 'always'],
  ['clinchKnee', 'Clinch knee',       'In clinch: Kick',    'close', 'knee',     11, 2, 16,  90, 'body',  6,  7,   0,  0, 0, 'never'],
  ['clinchElbow','Clinch elbow',      'In clinch: Punch',   'close', 'knee',      8, 2, 14,  90, 'body',  4,  5,   0,  0, 0, 'never'],
  ['groundShot', 'Ground strike',     'On top: Punch',      'punch', 'power',    12, 2, 16,  90, 'body',  4,  6,   0,  0, 0, 'never'],
  ['groundHold', 'Ground hold',       'On top: Grab',       'grab',  'grab',     14, 2, 24,  90, 'grab',  3,  9,   0,  0, 0, 'never'],
  ['upKick',     'Up-kick',           'Underneath: Kick',   'kick',  'high',     12, 3, 22,  96, 'body',  4,  9,   0,  0, 0, 'never'],
] as const;

export type MoveId = (typeof ROWS)[number][0];
export const MOVE_LIST: Move[] = ROWS.map((r) => ({
  id: r[0], name: r[1], keys: r[2], fam: r[3], act: A[r[4]], startup: r[5], active: r[6], rec: r[7], reach: r[8], height: r[9], dmg: r[10], stam: r[11], onHit: r[12], onBlock: r[13], line: r[14] === 1, kd: r[15],
}));
export const MOVES = Object.fromEntries(MOVE_LIST.map((m) => [m.id, m])) as Record<MoveId, Move>;

/** What a strike may be cancelled into once it has touched. Each move is used once per string. */
export const CANCEL: Partial<Record<MoveId, readonly MoveId[]>> = {
  jab: ['cross', 'bodyJab', 'hook', 'lowKick', 'elbow'],
  cross: ['hook', 'uppercut', 'bodyHook', 'bodyKick', 'lowKick'],
  hook: ['uppercut', 'cross', 'bodyKick', 'knee', 'lowKick'],
  uppercut: ['hook', 'elbow', 'knee'],
  bodyJab: ['cross', 'hook', 'highKick'],
  bodyHook: ['hook', 'uppercut', 'highKick'],
  lowKick: ['cross', 'bodyKick', 'highKick'],
  calfKick: ['cross', 'bodyKick'],
  bodyKick: ['highKick', 'cross'],
  teep: ['cross', 'bodyKick'],
  elbow: ['knee', 'upElbow'],
  knee: ['elbow', 'hook'],
};
/** Pressing the same button again walks these, so two buttons already look good. */
export const CHAIN: Partial<Record<MoveId, { punch?: MoveId; kick?: MoveId }>> = {
  jab: { punch: 'cross', kick: 'lowKick' }, cross: { punch: 'hook', kick: 'bodyKick' }, hook: { punch: 'uppercut', kick: 'bodyKick' },
  lowKick: { punch: 'cross', kick: 'bodyKick' }, bodyKick: { punch: 'cross', kick: 'highKick' }, bodyJab: { punch: 'cross', kick: 'highKick' },
  calfKick: { punch: 'cross', kick: 'bodyKick' }, teep: { punch: 'cross', kick: 'bodyKick' }, elbow: { punch: 'upElbow', kick: 'knee' }, knee: { punch: 'elbow' },
};

export type StyleId = 'boxer' | 'kickboxer' | 'judoka' | 'wrestler';
interface Tune { startup: number; dmg: number; reach: number }
export interface Style {
  id: StyleId; name: string; fighter: string; blurb: string;
  hp: number; walk: number; regen: number; guard: number; parry: number; slip: number; scale: number;
  punch: Tune; kick: Tune; close: Tune; grab: Tune;
  /** how much the opponent of this style likes each kind of move */
  taste: Record<Fam, number>;
}
export const STYLES: Record<StyleId, Style> = {
  boxer: {
    id: 'boxer', name: 'Boxer', fighter: 'Rook', blurb: 'Fast hands, the best head movement. Short on kicks.',
    hp: 100, walk: 3.4, regen: 1.1, guard: 1, parry: 7, slip: 1.5, scale: 1,
    punch: { startup: -1, dmg: 1.08, reach: 6 }, kick: { startup: 2, dmg: 0.75, reach: -8 }, close: { startup: 0, dmg: 0.9, reach: 0 }, grab: { startup: 2, dmg: 0.75, reach: -4 },
    taste: { punch: 2.2, kick: 0.45, close: 0.7, grab: 0.4 },
  },
  kickboxer: {
    id: 'kickboxer', name: 'Kickboxer', fighter: 'Marlow', blurb: 'Long range, heavy legs and knees. Weak when grabbed.',
    hp: 100, walk: 3, regen: 1, guard: 1, parry: 7, slip: 1, scale: 1.02,
    punch: { startup: 0, dmg: 0.95, reach: 0 }, kick: { startup: -1, dmg: 1, reach: 4 }, close: { startup: 0, dmg: 1, reach: 0 }, grab: { startup: 3, dmg: 0.8, reach: -4 },
    taste: { punch: 1, kick: 1.8, close: 1.1, grab: 0.35 },
  },
  judoka: {
    id: 'judoka', name: 'Judoka', fighter: 'Sable', blurb: 'Quick throws, a generous parry and a strong grip.',
    hp: 106, walk: 3.1, regen: 1.05, guard: 1.2, parry: 10, slip: 1, scale: 0.98,
    punch: { startup: 0, dmg: 1.12, reach: 2 }, kick: { startup: 0, dmg: 1.12, reach: 2 }, close: { startup: 0, dmg: 1, reach: 0 }, grab: { startup: -2, dmg: 1.15, reach: 14 },
    taste: { punch: 1, kick: 0.9, close: 0.8, grab: 1.7 },
  },
  wrestler: {
    id: 'wrestler', name: 'Wrestler', fighter: 'Bram', blurb: 'Takedowns, ground control, a thick guard. Slow to kick.',
    hp: 112, walk: 3.15, regen: 1.15, guard: 1.3, parry: 7, slip: 0.8, scale: 1.04,
    punch: { startup: -1, dmg: 1.2, reach: 6 }, kick: { startup: 1, dmg: 1, reach: 0 }, close: { startup: -1, dmg: 1.25, reach: 8 }, grab: { startup: -2, dmg: 1.4, reach: 14 },
    taste: { punch: 1, kick: 0.6, close: 1.1, grab: 1.8 },
  },
};
export const STYLE_IDS = Object.keys(STYLES) as StyleId[];
