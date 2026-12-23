// The map: real positions and real transitions. Odds and energy costs are this game's own, not statistics.
export type Side = 'a' | 'b'; // a: on top or attacking, b: underneath or defending
export type Kind = 'takedown' | 'pull' | 'sweep' | 'pass' | 'escape' | 'advance' | 'sub';
export interface Node { id: string; name: string; x: number; y: number; line: string; roles: [string, string]; finish?: boolean }
export interface Edge { from: string; side: Side; name: string; to: string; toSide: Side; kind: Kind; base: number; cost: number; fail?: [string, Side] }

export const NODES: Node[] = [
  { id: 'standing', name: 'Standing', x: 300, y: 45, roles: ['you', 'them'], line: 'Every round starts on the feet, and grips decide who gets to choose where it goes.' },
  { id: 'closed', name: 'Closed guard', x: 90, y: 170, roles: ['in the guard', 'guard player'], line: 'The bottom player locks their ankles behind your back to control distance and attack.' },
  { id: 'open', name: 'Open guard', x: 300, y: 170, roles: ['passing', 'guard player'], line: 'Feet and grips keep the passer at range while the guard player looks to off-balance them.' },
  { id: 'butterfly', name: 'Butterfly guard', x: 505, y: 205, roles: ['passing', 'guard player'], line: 'Sitting up with both insteps under their thighs gives you a lever to lift and tip them.' },
  { id: 'half', name: 'Half guard', x: 90, y: 305, roles: ['passing', 'guard player'], line: 'One leg is still trapped, so the top has not passed and the bottom still has a say.' },
  { id: 'side', name: 'Side control', x: 300, y: 305, roles: ['on top', 'underneath'], line: 'The guard is passed; the top pins chest to chest while the bottom frames for space.' },
  { id: 'turtle', name: 'Turtle', x: 510, y: 325, roles: ['attacking', 'in turtle'], line: 'Elbows and knees tight, a place to defend from briefly before someone takes your back.' },
  { id: 'kob', name: 'Knee on belly', x: 175, y: 440, roles: ['on top', 'underneath'], line: 'A mobile pin: heavy on the stomach, free to step away or attack whatever reaches up.' },
  { id: 'mount', name: 'Mount', x: 330, y: 440, roles: ['mounted', 'underneath'], line: 'Sitting astride the hips or chest, with both hands free to attack.' },
  { id: 'back', name: 'Back control', x: 490, y: 450, roles: ['has the back', 'back taken'], line: 'Chest to back with both hooks in, the strongest place to attack from.' },
  { id: 'kimura', name: 'Kimura', x: 70, y: 575, roles: ['attacking', 'tapping'], finish: true, line: 'A figure-four grip that rotates the shoulder; the tap comes before anything gives.' },
  { id: 'armbar', name: 'Armbar', x: 365, y: 585, roles: ['attacking', 'tapping'], finish: true, line: 'The arm held straight between the legs, hips up under the elbow.' },
  { id: 'triangle', name: 'Triangle', x: 150, y: 672, roles: ['attacking', 'tapping'], finish: true, line: 'The legs close around the neck and one arm.' },
  { id: 'americana', name: 'Americana', x: 215, y: 575, roles: ['attacking', 'tapping'], finish: true, line: 'The arm pinned bent with the hand by the head, then the elbow slid low.' },
  { id: 'collar', name: 'Cross collar choke', x: 385, y: 672, roles: ['attacking', 'tapping'], finish: true, line: 'Both hands deep in the collar, forearms crossed, elbows drawn in.' },
  { id: 'rnc', name: 'Rear naked choke', x: 510, y: 575, roles: ['attacking', 'tapping'], finish: true, line: 'One arm under the chin, the other behind the head, from the back.' },
  { id: 'guillotine', name: 'Guillotine', x: 515, y: 80, roles: ['attacking', 'tapping'], finish: true, line: 'The head trapped under your arm, facing you.' },
];

const e = (from: string, side: Side, name: string, to: string, toSide: Side, kind: Kind, base: number, cost: number, fail?: [string, Side]): Edge => ({ from, side, name, to, toSide, kind, base, cost, fail });

// Standing is symmetrical: its moves are open to both players (side 'a' here).
export const EDGES: Edge[] = [
  e('standing', 'a', 'Double-leg takedown', 'side', 'a', 'takedown', 0.4, 16, ['turtle', 'b']),
  e('standing', 'a', 'Single-leg takedown', 'open', 'a', 'takedown', 0.5, 12),
  e('standing', 'a', 'Osoto gari', 'side', 'a', 'takedown', 0.35, 14),
  e('standing', 'a', 'Snap down', 'turtle', 'a', 'advance', 0.5, 9),
  e('standing', 'a', 'Pull closed guard', 'closed', 'b', 'pull', 0.9, 4),

  e('closed', 'b', 'Scissor sweep', 'mount', 'a', 'sweep', 0.4, 12),
  e('closed', 'b', 'Hip bump sweep', 'mount', 'a', 'sweep', 0.38, 13),
  e('closed', 'b', 'Armbar', 'armbar', 'a', 'sub', 0.26, 15, ['open', 'a']),
  e('closed', 'b', 'Triangle', 'triangle', 'a', 'sub', 0.26, 15),
  e('closed', 'b', 'Kimura', 'kimura', 'a', 'sub', 0.24, 13),
  e('closed', 'b', 'Guillotine', 'guillotine', 'a', 'sub', 0.22, 14, ['half', 'b']),
  e('closed', 'b', 'Arm drag to the back', 'back', 'a', 'advance', 0.3, 11),
  e('closed', 'a', 'Knee-in-tailbone guard break', 'open', 'a', 'advance', 0.55, 11),
  e('closed', 'a', 'Standing guard break', 'open', 'a', 'advance', 0.6, 13),

  e('open', 'b', 'Tripod sweep', 'open', 'a', 'sweep', 0.45, 10),
  e('open', 'b', 'Technical stand-up', 'standing', 'a', 'escape', 0.7, 8),
  e('open', 'b', 'Close the guard', 'closed', 'b', 'advance', 0.55, 7),
  e('open', 'b', 'Set butterfly hooks', 'butterfly', 'b', 'advance', 0.65, 6),
  e('open', 'a', 'Toreando pass', 'side', 'a', 'pass', 0.38, 13),
  e('open', 'a', 'Knee cut pass', 'side', 'a', 'pass', 0.4, 12, ['half', 'a']),
  e('open', 'a', 'Double-under pass', 'side', 'a', 'pass', 0.35, 14),
  e('open', 'a', 'Step back to standing', 'standing', 'a', 'escape', 0.9, 4),

  e('butterfly', 'b', 'Butterfly hook sweep', 'side', 'a', 'sweep', 0.42, 12),
  e('butterfly', 'b', 'Arm drag to the back', 'back', 'a', 'advance', 0.35, 10),
  e('butterfly', 'b', 'Technical stand-up', 'standing', 'a', 'escape', 0.65, 8),
  e('butterfly', 'a', 'Flatten into half guard', 'half', 'a', 'advance', 0.55, 10),
  e('butterfly', 'a', 'Step back to standing', 'standing', 'a', 'escape', 0.85, 4),

  e('half', 'b', 'Old school sweep', 'half', 'a', 'sweep', 0.4, 12),
  e('half', 'b', 'Underhook to the back', 'back', 'a', 'advance', 0.3, 13),
  e('half', 'b', 'Recover closed guard', 'closed', 'b', 'advance', 0.45, 9),
  e('half', 'a', 'Knee cut pass', 'side', 'a', 'pass', 0.45, 12),
  e('half', 'a', 'Free the leg to mount', 'mount', 'a', 'pass', 0.32, 13),
  e('half', 'a', 'Kimura', 'kimura', 'a', 'sub', 0.24, 12),

  e('side', 'b', 'Elbow escape to half guard', 'half', 'b', 'escape', 0.45, 11),
  e('side', 'b', 'Shrimp back to closed guard', 'closed', 'b', 'escape', 0.32, 13),
  e('side', 'b', 'Turn to turtle', 'turtle', 'b', 'escape', 0.6, 8),
  e('side', 'a', 'Step to knee on belly', 'kob', 'a', 'advance', 0.65, 7),
  e('side', 'a', 'Step over to mount', 'mount', 'a', 'advance', 0.45, 10, ['half', 'a']),
  e('side', 'a', 'Kimura', 'kimura', 'a', 'sub', 0.28, 12),

  e('kob', 'a', 'Slide to mount', 'mount', 'a', 'advance', 0.55, 9),
  e('kob', 'a', 'Far-side armbar', 'armbar', 'a', 'sub', 0.3, 14, ['side', 'a']),
  e('kob', 'a', 'Return to side control', 'side', 'a', 'advance', 0.9, 4),
  e('kob', 'b', 'Knee push and shrimp', 'open', 'b', 'escape', 0.45, 11),
  e('kob', 'b', 'Turn to turtle', 'turtle', 'b', 'escape', 0.55, 8),

  e('mount', 'a', 'Armbar', 'armbar', 'a', 'sub', 0.34, 13, ['closed', 'a']),
  e('mount', 'a', 'Americana', 'americana', 'a', 'sub', 0.34, 11),
  e('mount', 'a', 'Cross collar choke', 'collar', 'a', 'sub', 0.32, 12),
  e('mount', 'a', 'Take the back as they turn', 'back', 'a', 'advance', 0.5, 9),
  e('mount', 'b', 'Bridge and roll', 'closed', 'a', 'escape', 0.36, 14),
  e('mount', 'b', 'Elbow escape', 'half', 'b', 'escape', 0.46, 11),

  e('back', 'a', 'Rear naked choke', 'rnc', 'a', 'sub', 0.38, 13),
  e('back', 'a', 'Armbar from the back', 'armbar', 'a', 'sub', 0.26, 14, ['closed', 'a']),
  e('back', 'a', 'Slide to mount', 'mount', 'a', 'advance', 0.6, 8),
  e('back', 'b', 'Shoulders to the mat and turn in', 'closed', 'a', 'escape', 0.34, 14),
  e('back', 'b', 'Slip out to half guard', 'half', 'a', 'escape', 0.3, 13),

  e('turtle', 'a', 'Seat belt and hooks', 'back', 'a', 'advance', 0.45, 11),
  e('turtle', 'a', 'Front headlock guillotine', 'guillotine', 'a', 'sub', 0.24, 13),
  e('turtle', 'a', 'Tip them to side control', 'side', 'a', 'advance', 0.5, 9),
  e('turtle', 'b', 'Granby roll to guard', 'open', 'b', 'escape', 0.45, 11),
  e('turtle', 'b', 'Stand up', 'standing', 'a', 'escape', 0.5, 10),
  e('turtle', 'b', 'Sit out', 'turtle', 'a', 'sweep', 0.3, 13),
];

export const node = (id: string) => NODES.find((n) => n.id === id)!;
export const movesFrom = (id: string, side: Side) => EDGES.filter((x) => x.from === id && (id === 'standing' || x.side === side));
export const flip = (s: Side): Side => (s === 'a' ? 'b' : 'a');
