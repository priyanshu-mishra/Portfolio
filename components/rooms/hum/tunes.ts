import type { Tune } from './music';

/** Three openings, all long out of copyright. Written as [note, length in beats]. */
const line = (bpm: number, ...p: [number, number][]): Tune => { let t = 0; return { bpm, notes: p.map(([m, d]) => ({ m, d, t: (t += d) - d })) }; };
const [C, D, E, F, G, A] = [72, 74, 76, 77, 79, 81];

export const OPENINGS: { id: string; name: string; by: string; tune: Tune }[] = [
  // Ninth Symphony, finale: the tune in D, here in C, first eight bars' first half and answer.
  { id: 'joy', name: 'Ode to Joy', by: 'Beethoven', tune: line(112, [E, 1], [E, 1], [F, 1], [G, 1], [G, 1], [F, 1], [E, 1], [D, 1], [C, 1], [C, 1], [D, 1], [E, 1], [E, 1.5], [D, 0.5], [D, 2],
    [E, 1], [E, 1], [F, 1], [G, 1], [G, 1], [F, 1], [E, 1], [D, 1], [C, 1], [C, 1], [D, 1], [E, 1], [D, 1.5], [C, 0.5], [C, 2]) },
  // Symphony No. 9 "From the New World", Largo, the cor anglais tune (D flat, here in C).
  { id: 'largo', name: 'Largo', by: 'Dvořák', tune: line(66, [E, 1.5], [G, 0.5], [G, 2], [E, 1.5], [D, 0.5], [C, 2], [D, 1], [E, 1], [G, 1], [E, 1], [D, 4],
    [E, 1.5], [G, 0.5], [G, 2], [E, 1.5], [D, 0.5], [C, 2], [D, 1], [E, 1], [D, 1.5], [C, 0.5], [C, 4]) },
  // Peer Gynt, Morning Mood (E major, here in C): the flute's rocking figure.
  { id: 'morning', name: 'Morning Mood', by: 'Grieg', tune: line(100, [G, 0.5], [E, 0.5], [D, 0.5], [C, 0.5], [D, 0.5], [E, 0.5], [G, 0.5], [E, 0.5], [D, 0.5], [C, 0.5], [D, 0.5], [E, 0.5],
    [G, 0.5], [E, 0.5], [G, 0.5], [A, 0.5], [E, 0.5], [A, 0.5], [G, 0.5], [E, 0.5], [D, 0.5], [C, 1.5]) },
];
