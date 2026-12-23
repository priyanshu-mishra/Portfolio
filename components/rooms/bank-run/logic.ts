/** Interbank contagion: sequential default after Furfine (2003), one hop per beat, plus depositor queues. */

export const RECOVERY = 0.4, ORDERLY = 0.9, WEAK = 6, NERVOUS = 14, COIN = 5, PER_BEAT = 2, MAX_BEATS = 24;

export interface Bank {
  name: string; fam: number; capital: number; cash: number; other: number;
  deposits: number; drain: number; x: number; y: number;
  dead: 0 | 'solvency' | 'liquidity' | 'closed'; paid: boolean; pledged: boolean; diedAt: number;
  /** coins lent this beat: a bank only has so much good collateral */
  took: number;
}
export interface Loan { lender: number; borrower: number; amount: number; cut: boolean }
export interface State {
  banks: Bank[]; loans: Loan[]; vault: number; beat: number; tools: Tool[];
  /** running totals, for the conservation check and the score */
  losses: number; unrecovered: number; spent: number;
}
export type Tool = 'lend' | 'close' | 'pledge' | 'cut';
export type Action = { type: 'lend' | 'close' | 'pledge'; bank: number } | { type: 'cut'; loan: number };
export interface Move { beat: number; action: Action }

export interface Level {
  id: string; name: string; hint: string; vault: number; goal: number;
  tools: Tool[];
  /** [name, family, capital, cash, deposits, drain, x, y] */
  banks: [string, number, number, number, number, number, number, number][];
  /** [lender, borrower, amount] */
  loans: [number, number, number][];
  /** [bank, capital lost before the first beat] */
  shock: [number, number][];
}

export function start(level: Level): State {
  const banks: Bank[] = level.banks.map(([name, fam, capital, cash, deposits, drain, x, y]) => ({
    name, fam, capital, cash, deposits, drain, x, y, other: deposits, dead: 0, paid: false, pledged: false, diedAt: -1, took: 0,
  }));
  for (const [i, v] of level.shock) banks[i].capital -= v;
  return { banks, loans: level.loans.map(([lender, borrower, amount]) => ({ lender, borrower, amount, cut: false })), vault: level.vault, tools: level.tools, beat: 0, losses: 0, unrecovered: 0, spent: 0 };
}

export const clone = (s: State): State => ({ ...s, banks: s.banks.map((b) => ({ ...b })), loans: s.loans.map((l) => ({ ...l })) });

export const pledgedTotal = (s: State) => s.banks.reduce((n, b) => n + (b.pledged && !b.dead ? b.deposits : 0), 0);
/** A guarantee is believed only while the vault could pay every depositor it covers. */
export const believed = (s: State) => s.vault >= pledgedTotal(s);

export function queueing(s: State, i: number): boolean {
  const b = s.banks[i];
  if (b.dead || b.deposits <= 0 || (b.pledged && believed(s))) return false;
  return b.capital < WEAK || (b.capital < NERVOUS && rumourFrom(s, i) >= 0);
}
/** A failed bank of the same kind, whose story travels to this one. Orderly closures start no rumour. */
export const rumourFrom = (s: State, i: number) => s.banks.findIndex((o, j) => j !== i && (o.dead === 'solvency' || o.dead === 'liquidity') && o.fam === s.banks[i].fam);

export const exposure = (s: State, lender: number) => s.loans.reduce((n, l) => n + (!l.cut && l.lender === lender && !s.banks[l.borrower].paid ? l.amount : 0), 0);
export const cost = (s: State, a: Action): number =>
  a.type === 'lend' ? COIN : a.type === 'cut' ? Math.ceil(s.loans[a.loan].amount / 2) : a.type === 'close' ? Math.ceil(s.banks[a.bank].deposits / 5) : 0;

export function allowed(s: State, a: Action): boolean {
  if (!s.tools.includes(a.type) || cost(s, a) > s.vault) return false;
  if (a.type === 'cut') { const l = s.loans[a.loan]; return !l.cut && !s.banks[l.borrower].paid && !s.banks[l.lender].dead; }
  const b = s.banks[a.bank];
  return !b.dead && (a.type !== 'lend' || b.took < PER_BEAT) && (a.type !== 'pledge' || (!b.pledged && b.deposits > 0));
}

export function act(s: State, a: Action): boolean {
  if (!allowed(s, a)) return false;
  const c = cost(s, a);
  s.vault -= c; s.spent += c;
  if (a.type === 'lend') { s.banks[a.bank].cash += COIN; s.banks[a.bank].took++; }
  else if (a.type === 'cut') s.loans[a.loan].cut = true;
  else if (a.type === 'pledge') s.banks[a.bank].pledged = true;
  else Object.assign(s.banks[a.bank], { dead: 'closed', diedAt: s.beat });
  return true;
}

export interface Events { failed: number[]; hit: { from: number; to: number; loss: number }[]; queued: number[]; broke: number[] }

/** One beat: last beat's failures reach their lenders, queues withdraw, then anyone without capital or cash fails. */
export function step(s: State): Events {
  const ev: Events = { failed: [], hit: [], queued: [], broke: [] };
  const q = s.banks.map((_, i) => queueing(s, i));
  s.beat++;
  for (const b of s.banks) b.took = 0;
  s.banks.forEach((b, i) => {
    if (!b.dead || b.paid) return;
    b.paid = true;
    const r = b.dead === 'closed' ? ORDERLY : RECOVERY;
    for (const l of s.loans) {
      if (l.cut || l.borrower !== i) continue;
      const loss = l.amount * (1 - r);
      s.banks[l.lender].capital -= loss;
      s.losses += loss; s.unrecovered += l.amount - l.amount * r;
      ev.hit.push({ from: i, to: l.lender, loss });
    }
  });
  s.banks.forEach((b, i) => {
    if (b.dead || !q[i]) return;
    const out = Math.min(b.drain, b.deposits);
    b.deposits -= out; b.cash -= out;
    ev.queued.push(i);
  });
  s.banks.forEach((b, i) => {
    if (b.dead) return;
    const why = b.capital <= 0.001 ? 'solvency' : b.cash < 0 ? 'liquidity' : 0;
    if (!why) return;
    b.dead = why; b.diedAt = s.beat;
    ev.failed.push(i);
    if (b.pledged) { s.vault -= b.deposits; s.spent += b.deposits; ev.broke.push(i); }
  });
  return ev;
}

export const over = (s: State) => s.beat >= MAX_BEATS || (s.beat > 0 && s.banks.every((b, i) => (b.dead ? b.paid : b.capital > 0.001 && b.cash >= 0 && !queueing(s, i))));
export const standing = (s: State) => s.banks.filter((b) => !b.dead).length;
export const won = (s: State, goal: number) => standing(s) >= goal && s.vault >= 0;

/** Plays the moves and lets everything else happen. */
export function run(from: State, moves: Move[] = []): State {
  const s = clone(from);
  for (;;) {
    for (const m of moves) if (m.beat === s.beat) act(s, m.action);
    if (over(s) && !moves.some((m) => m.beat > s.beat)) return s;
    if (s.beat >= MAX_BEATS) return s;
    step(s);
  }
}

/** What falls if this bank does, and in which beat: the real model, nothing else touched. */
export function shadow(s: State, i: number): { bank: number; after: number }[] {
  const t = clone(s);
  if (!t.banks[i].dead) { t.banks[i].dead = 'solvency'; t.banks[i].diedAt = t.beat; }
  const end = run(t);
  return end.banks.flatMap((b, j) => (j !== i && b.dead && !s.banks[j].dead ? [{ bank: j, after: b.diedAt - s.beat }] : []));
}

export function actions(s: State): Action[] {
  const out: Action[] = [];
  s.banks.forEach((_, bank) => out.push({ type: 'lend', bank }, { type: 'close', bank }, { type: 'pledge', bank }));
  s.loans.forEach((_, loan) => out.push({ type: 'cut', loan }));
  return out;
}

export interface Best { moves: Move[]; standing: number; vault: number }
const better = (a: Best, b: Best) => (a.vault >= 0 ? 1 : 0) - (b.vault >= 0 ? 1 : 0) || a.standing - b.standing || a.vault - b.vault || b.moves.length - a.moves.length;

/** Exhaustive search over at most `depth` moves made in the first `beats` beats. */
export function search(from: State, depth: number, beats = 3, goal = Infinity, only?: (a: Action) => boolean): Best {
  const base = run(from);
  let best: Best = { moves: [], standing: standing(base), vault: base.vault };
  const all = actions(from).filter((a) => !only || only(a));
  const options: Move[] = [];
  for (let beat = from.beat; beat < from.beat + beats; beat++) for (const action of all) options.push({ beat, action });
  const seen = new Set<string>();
  const dfs = (moves: Move[], first: number, at: State, left: number) => {
    for (let k = first; k < options.length && best.standing < goal; k++) {
      const m = options[k];
      const s = clone(at);
      while (s.beat < m.beat) step(s);
      if (!act(s, m.action)) continue;
      const next = [...moves, m];
      const end = run(s);
      const cand = { moves: next, standing: standing(end), vault: end.vault };
      if (better(cand, best) > 0) best = cand;
      if (left > 1) {
        const key = JSON.stringify([s.beat, s.vault, s.banks.map((b) => [b.cash, b.took, b.dead, b.pledged]), s.loans.map((l) => l.cut)]);
        if (!seen.has(key + left)) { seen.add(key + left); dfs(next, k, s, left - 1); }
      }
    }
  };
  dfs([], 0, from, depth);
  return best;
}

/** Beam search for a winning game of any length: what the check uses to prove a level can be won. */
export function solve(from: State, goal: number, width = 80, depth = 24): Move[] | null {
  const lived = (s: State) => s.banks.reduce((n, b) => n + (b.dead ? b.diedAt : MAX_BEATS), 0);
  let beam = [{ s: clone(from), moves: [] as Move[], score: 0 }];
  for (let d = 0; d < depth; d++) {
    const next = new Map<string, (typeof beam)[number]>();
    for (const node of beam) {
      const push = (s: State, moves: Move[]) => {
        const end = run(s);
        if (won(end, goal)) throw moves;
        const key = JSON.stringify([s.beat, s.vault, s.banks.map((b) => [b.cash, b.took, b.dead, b.pledged]), s.loans.map((l) => l.cut)]);
        next.set(key, { s, moves, score: standing(end) * 1000 + lived(end) * 3 + end.vault });
      };
      try {
        for (const action of actions(node.s)) { const s = clone(node.s); if (act(s, action)) push(s, [...node.moves, { beat: s.beat, action }]); }
        if (node.s.beat < 6) { const s = clone(node.s); step(s); push(s, node.moves); }
      } catch (moves) { return moves as Move[]; }
    }
    beam = [...next.values()].sort((a, b) => b.score - a.score).slice(0, width);
  }
  return null;
}

export function describe(s: State, a: Action): string {
  if (a.type === 'cut') return `ring-fencing the loan from ${s.banks[s.loans[a.loan].lender].name} to ${s.banks[s.loans[a.loan].borrower].name}`;
  const n = s.banks[a.bank].name;
  return a.type === 'lend' ? `lending to ${n}` : a.type === 'close' ? `closing ${n} early` : `guaranteeing ${n}`;
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const banksWord = (n: number) => `${n} ${n === 1 ? 'bank' : 'banks'}`;

/** One sentence on what mattered, worked out by comparing your game with the best single move and with saving the biggest. */
export function verdict(initial: State, end: State, moves: Move[], goal: number): string {
  const mine = standing(end), one = search(initial, 1);
  if (one.moves.length && one.standing > mine) return `${cap(describe(initial, one.moves[0].action))} at beat ${one.moves[0].beat + 1}, and nothing else, would have kept ${banksWord(one.standing)} standing. You kept ${mine}.`;
  if (!won(end, goal)) {
    const way = solve(initial, goal);
    if (way) return `It can be held. A winning game starts by ${describe(initial, way[0].action)}${way.length > 1 ? ` and takes ${way.length} moves in all` : ''}. You kept ${banksWord(mine)}.`;
  }
  const size = (b: Bank) => b.deposits + b.cash + b.capital;
  const big = initial.banks.reduce((m, b, i) => (size(b) > size(initial.banks[m]) ? i : m), 0);
  const onBig = search(initial, 1, 3, Infinity, (a) => a.type !== 'cut' && a.bank === big && a.type !== 'close');
  if (moves.length && onBig.standing < mine) return `Spending on ${initial.banks[big].name}, the biggest, would at best have kept ${banksWord(onBig.standing)}. You kept ${mine}.`;
  if (!moves.length) return `You did nothing and ${banksWord(mine)} stood. No single move would have done better.`;
  return `No single move beats yours: ${banksWord(mine)} standing and ${Math.max(0, end.vault)} coins left.`;
}

/* ---------- levels ---------- */

export const NAMES = ['Alder', 'Bramble', 'Corvid', 'Dunlin', 'Elver', 'Fennel', 'Gorse', 'Heron', 'Ivy', 'Juniper', 'Kestrel', 'Larch', 'Mallow', 'Nettle'];

export const LEVELS: Level[] = [
  {
    id: 'short', name: 'Short of cash', hint: 'Dunlin is sound, but the queue is emptying it. Keep dragging coins onto it.', vault: 20, goal: 5,
    tools: ['lend'],
    banks: [['Alder', 0, 9, 20, 15, 5, .2, .3], ['Bramble', 1, 8, 15, 15, 5, .5, .18], ['Corvid', 2, 7, 15, 10, 5, .8, .32], ['Dunlin', 3, 5, 10, 25, 10, .5, .56], ['Elver', 1, 20, 20, 10, 5, .2, .78]],
    loans: [[0, 3, 20], [1, 3, 15], [2, 3, 15], [4, 0, 10]],
    shock: [],
  },
  {
    id: 'solvency', name: 'Cash is not capital', hint: 'One of these two needs money. The other has already lost it.', vault: 20, goal: 5,
    tools: ['lend', 'close'],
    banks: [['Fennel', 0, 3, 30, 20, 5, .25, .3], ['Gorse', 1, 5, 5, 20, 10, .75, .3], ['Heron', 2, 8, 15, 15, 5, .12, .66], ['Ivy', 3, 9, 15, 15, 5, .38, .78], ['Juniper', 4, 7, 15, 15, 5, .66, .72], ['Kestrel', 5, 8, 15, 10, 5, .9, .6]],
    loans: [[2, 0, 15], [3, 0, 20], [4, 1, 15], [5, 1, 15]],
    shock: [[0, 5]],
  },
  {
    id: 'connected', name: 'Small and everywhere', hint: 'Mallow is tiny. Hold it and look at what stands behind it.', vault: 12, goal: 6,
    tools: ['lend', 'close'],
    banks: [['Mallow', 0, 4, 20, 10, 5, .5, .5], ['Alder', 1, 8, 20, 30, 5, .2, .22], ['Bramble', 2, 9, 20, 30, 5, .78, .2], ['Corvid', 3, 8, 20, 30, 5, .9, .62], ['Dunlin', 4, 9, 20, 30, 5, .55, .84], ['Elver', 5, 8, 20, 30, 5, .14, .7], ['Larch', 6, 20, 30, 40, 5, .5, .08]],
    loans: [[1, 0, 15], [2, 0, 15], [3, 0, 15], [4, 0, 15], [5, 0, 15], [6, 1, 10]],
    shock: [[0, 4]],
  },
  {
    id: 'between', name: 'The one in between', hint: 'Two quiet circles, and one small bank joining them. Swipe across a cable to ring-fence it.', vault: 10, goal: 6,
    tools: ['lend', 'close', 'cut'],
    banks: [['Gorse', 0, 6, 30, 60, 5, .1, .32], ['Heron', 1, 8, 20, 30, 5, .2, .72], ['Ivy', 2, 12, 20, 30, 5, .34, .36], ['Nettle', 3, 6, 20, 10, 5, .5, .54], ['Juniper', 4, 7, 20, 30, 5, .66, .34], ['Kestrel', 5, 8, 20, 30, 5, .84, .24], ['Larch', 6, 8, 20, 30, 5, .86, .7]],
    loans: [[2, 0, 10], [0, 1, 10], [3, 0, 15], [4, 3, 15], [5, 3, 15], [6, 4, 15], [2, 1, 10]],
    shock: [[0, 6]],
  },
  {
    id: 'similar', name: 'Too alike', hint: 'Banks with the same pattern lend in the same way. Depositors know it.', vault: 30, goal: 5,
    tools: ['lend', 'close', 'cut', 'pledge'],
    banks: [['Alder', 1, 4, 20, 200, 10, .5, .2], ['Bramble', 1, 9, 15, 25, 10, .2, .42], ['Corvid', 1, 10, 15, 25, 10, .8, .42], ['Dunlin', 1, 11, 15, 20, 10, .32, .76], ['Elver', 2, 14, 20, 30, 5, .68, .76], ['Fennel', 3, 16, 20, 20, 5, .5, .52]],
    loans: [[4, 0, 10], [5, 1, 10], [5, 2, 10], [4, 3, 15]],
    shock: [[0, 4]],
  },
  {
    id: 'believed', name: 'Believed', hint: 'A guarantee costs nothing while people believe your vault can honour it.', vault: 50, goal: 5,
    tools: ['lend', 'close', 'cut', 'pledge'],
    banks: [['Gorse', 0, 5, 0, 45, 20, .3, .34], ['Heron', 1, 5, 10, 15, 5, .72, .28], ['Ivy', 2, 8, 20, 30, 5, .14, .72], ['Juniper', 3, 9, 20, 30, 5, .46, .76], ['Kestrel', 4, 7, 20, 30, 5, .84, .66]],
    loans: [[2, 0, 20], [3, 0, 20], [4, 1, 15], [3, 1, 10]],
    shock: [],
  },
  {
    id: 'biggest', name: 'The biggest one', hint: 'Larch is enormous and already broken. You cannot save everything.', vault: 25, goal: 7,
    tools: ['lend', 'close', 'cut', 'pledge'],
    banks: [['Larch', 0, 6, 25, 60, 15, .5, .42], ['Mallow', 1, 9, 15, 20, 5, .2, .2], ['Nettle', 2, 10, 15, 20, 5, .82, .22], ['Alder', 0, 9, 10, 25, 10, .12, .6], ['Bramble', 3, 4, 5, 15, 5, .34, .82], ['Corvid', 4, 14, 15, 20, 5, .66, .82], ['Dunlin', 5, 9, 20, 20, 5, .9, .6], ['Elver', 6, 8, 20, 20, 5, .5, .12]],
    loans: [[1, 0, 15], [2, 0, 15], [6, 0, 15], [3, 1, 10], [5, 4, 20], [7, 2, 10]],
    shock: [[0, 8]],
  },
];

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Endless mode: a small core that lends to itself and a periphery hanging off it. The seed decides everything. */
export function generate(seed: number): Level {
  const r = rng(seed), int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const core = int(3, 4), n = core + int(4, 5), banks: Level['banks'] = [], loans: Level['loans'] = [];
  const names = [...NAMES];
  for (let i = 0; i < n; i++) {
    const inner = i < core, t = (inner ? i / core : (i - core) / (n - core)) * Math.PI * 2 + (inner ? 0.6 : 0.2) + r() * 0.3;
    banks.push([names.splice(int(0, names.length - 1), 1)[0], int(0, 2), inner ? int(8, 15) : int(6, 11), int(2, 5) * 5, int(3, 7) * 5, int(1, 3) * 5,
      0.5 + Math.cos(t) * (inner ? 0.19 : 0.41), 0.5 + Math.sin(t) * (inner ? 0.2 : 0.4)]);
  }
  for (let i = 0; i < core; i++) loans.push([i, (i + 1) % core, int(2, 3) * 5]);
  for (let i = core; i < n; i++) {
    const hub = int(0, core - 1);
    loans.push(r() < 0.6 ? [hub, i, int(2, 4) * 5] : [i, hub, int(2, 4) * 5]);
    if (r() < 0.35) loans.push([i, (hub + 1) % core, int(2, 3) * 5]);
  }
  const borrowers = [...new Set(loans.map((l) => l[1]))];
  const a = borrowers[int(0, borrowers.length - 1)];
  const shock: Level['shock'] = [[a, banks[a][2]]];
  if (r() < 0.5) { const b = int(0, n - 1); if (b !== a) shock.push([b, banks[b][2] - 3]); }
  return { id: `seed-${seed}`, name: `Sheet ${seed}`, hint: 'A network nobody has seen. Keep as many open as the clerks say can be kept.', vault: int(4, 7) * 5, goal: 0, tools: ['lend', 'close', 'cut', 'pledge'], banks, loans, shock };
}

/** The endless goal is what a two-move search can keep, and always more than doing nothing keeps. */
export function seeded(seed: number): Level {
  for (let k = 0; ; k++) {
    const level = generate(seed + k * 100003), s = start(level);
    const idle = standing(run(s)), best = search(s, 2, 2);
    if (best.standing > idle && best.vault >= 0) return { ...level, id: `seed-${seed}`, name: `Sheet ${seed}`, goal: best.standing };
  }
}
