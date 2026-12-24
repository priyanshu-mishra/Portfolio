import type { ThreadId } from '@/lib/threads';

/** 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD', only as precise as the source. */
export type PartialDate = string;

export interface LogEntry {
  date: PartialDate;
  end?: PartialDate;
  kind: 'study' | 'research' | 'build' | 'talk' | 'move' | 'site';
  text: string;
  href?: string;
  /** Where the fact comes from: '; '-separated repo paths, git SHAs ('git abc1234') or https URLs. */
  source: string;
  /** YYYY-MM-DD the entry went on the site. */
  added: string;
  threads?: ThreadId[];
}

export interface NowVersion {
  asOf: string;
  headline: string;
  lines: { text: string; href?: string; source: string }[];
}

/** Newest first. Old versions are never edited, only superseded. */
export const NOW: NowVersion[] = [
  {
    asOf: '2026-12-24',
    headline: 'MSc FinTech at Frankfurt School. A whitepaper on data-centre finance, with the University of Stuttgart, is in progress.',
    lines: [
      { text: 'MSc Financial Technology (Risk Management), Frankfurt School, 2025–27', source: 'content/path.ts' },
      { text: 'Leading a group of 30 people learning about AI safety at Lens Academy', href: '/side/careful', source: 'content/side.ts' },
      { text: 'Aegis: credit at v0.1.0; Apex Arena in progress; Kodu paused', href: '/work/aegis-credit', source: 'content/projects/aegis-credit.mdx; content/projects/apex-arena.mdx; content/projects/kodu.mdx' },
      { text: 'Aegis: risk refreshes every weeknight', href: '/work/aegis', source: 'content/projects/aegis.mdx' },
      { text: 'Writing about AI, risk and what they can learn from each other', href: '/writing', source: 'content/articles.json' },
    ],
  },
  {
    asOf: '2026-12-14',
    headline: 'MSc FinTech at Frankfurt School. FLAP-D whitepaper with Stuttgart in progress.',
    lines: [
      { text: 'MSc Financial Technology (Risk Management), Frankfurt School, 2025–27', source: 'content/path.ts' },
      { text: 'FLAP-D data-centre whitepaper with University of Stuttgart, in progress', href: '/work/data-centre-finance', source: 'content/projects/data-centre-finance.mdx' },
      { text: 'Aegis: credit at v0.1.0; Apex Arena in progress; Kodu paused', href: '/work/aegis-credit', source: 'content/projects/aegis-credit.mdx; content/projects/apex-arena.mdx; content/projects/kodu.mdx' },
      { text: 'Aegis: risk refreshes every weeknight', href: '/work/aegis', source: 'content/projects/aegis.mdx' },
    ],
  },
  {
    asOf: '2026-12-13',
    headline: 'Currently: MSc FinTech @ Frankfurt School. Researching FLAP-D data-centre debt',
    lines: [],
  },
];

/** Newest first; a partial date sorts as its first day. */
export const LOG: LogEntry[] = [
  { date: '2026-12-24', kind: 'site', text: 'Moved the blog to its own site, Loose threads, and added a section on the tools I use', href: '/writing', source: 'content/articles.json; content/kit.ts', added: '2026-12-24' },
  { date: '2026-12-23', kind: 'site', text: 'Added Veritas and Better with Less, and opened the blog', href: '/writing', source: 'content/projects/veritas.mdx; content/projects/better-with-less.mdx', added: '2026-12-23' },
  { date: '2026-12-14', kind: 'site', text: 'Added the Aegis: credit case study; renamed Aegis to Aegis: risk', href: '/work/aegis-credit', source: 'content/projects/aegis-credit.mdx; git 85f7d61', added: '2026-12-14' },
  { date: '2026-12-13', kind: 'site', text: 'Made this site’s repository public', href: 'https://github.com/priyanshu-mishra/Portfolio', source: 'https://github.com/priyanshu-mishra/Portfolio', added: '2026-12-13' },
  { date: '2026-12-08', end: '2026-12-09', kind: 'build', text: 'Built Aegis: credit v0.1.0, about 39 hours from first commit to last', href: '/work/aegis-credit', source: 'docs/research/credit-and-aegis-facts.md §1.6', added: '2026-12-14', threads: ['risk', 'realtime', 'interfaces'] },
  { date: '2026-11-27', end: '2026-11-28', kind: 'build', text: 'Rebuilt a paper on reading card receipts with very small models', href: '/work/better-with-less', source: 'content/projects/better-with-less.mdx; https://github.com/priyanshu-mishra/better-with-less-demo/commits/main', added: '2026-12-23', threads: ['realtime', 'interfaces'] },
  { date: '2026-11-12', end: '2026-11-16', kind: 'build', text: 'Started Apex Arena, a deterministic market in Rust; in progress', href: '/work/apex-arena', source: 'content/projects/apex-arena.mdx; https://github.com/priyanshu-mishra/Apex-Arena/commits/main', added: '2026-12-14', threads: ['realtime', 'risk', 'interfaces'] },
  { date: '2026-11-02', end: '2026-11-04', kind: 'build', text: 'Published Aegis: risk, a walk-forward VaR study that refreshes every weeknight', href: '/work/aegis', source: 'content/projects/aegis.mdx; docs/research/credit-and-aegis-facts.md §2.1', added: '2026-12-14', threads: ['risk', 'interfaces'] },
  { date: '2026-07', kind: 'study', text: 'Back in New York for the ARPM Quant Bootcamp, 40 hours', source: 'content/path.ts', added: '2026-12-14', threads: ['risk'] },
  { date: '2026-04', end: '2026-10', kind: 'research', text: 'Quant research assistant on data-centre debt: 13 financings, stress-tested at +100 to +200bp', href: '/work/data-centre-finance', source: 'content/projects/data-centre-finance.mdx', added: '2026-12-14', threads: ['risk', 'networks'] },
  { date: '2026', kind: 'talk', text: 'Presented the data-centre work at Klima Tag 2026 (88+ slides)', href: '/work/data-centre-finance', source: 'content/projects/data-centre-finance.mdx', added: '2026-12-14', threads: ['risk', 'networks'] },
  { date: '2025-08', end: '2025-10', kind: 'build', text: 'Built Kodu, payments on one double-entry ledger; now paused', href: '/work/kodu', source: 'content/projects/kodu.mdx; https://github.com/priyanshu-mishra/Kodu/commits/main', added: '2026-12-14', threads: ['realtime', 'interfaces'] },
  { date: '2025', kind: 'study', text: 'Started the MSc FinTech (Risk Management), FIRM Scholarship', source: 'content/path.ts', added: '2026-12-14', threads: ['risk'] },
];

export const currentNow: NowVersion = NOW[0];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(d: string) {
  const [y, m, day] = d.split('-');
  return { y, m: m ? MONTHS[Number(m) - 1] : undefined, d: day ? String(Number(day)) : undefined };
}

/** '2026-12-14' -> '14 Dec 2026', '2026-07' -> 'Jul 2026', '2026' -> '2026'. */
export function formatPartial(date: string): string {
  const p = parts(date);
  return [p.d, p.m, p.y].filter(Boolean).join(' ');
}

/** '2026-12-14' -> '14 Dec'. */
export function formatDayMonth(date: string): string {
  const p = parts(date);
  return [p.d, p.m].filter(Boolean).join(' ');
}

/** 'Apr–Oct 2026', '12–16 Nov 2026', '30 Nov–2 Dec 2026', or the single date. */
export function formatRange(date: string, end?: string): string {
  if (!end || end === date) return formatPartial(date);
  const a = parts(date), b = parts(end);
  if (a.y === b.y) {
    if (a.d && b.d && a.m === b.m) return `${a.d}–${b.d} ${a.m} ${a.y}`;
    const left = [a.d, a.m].filter(Boolean).join(' ');
    const right = [b.d, b.m].filter(Boolean).join(' ');
    return `${left}–${right} ${a.y}`;
  }
  return `${formatPartial(date)}–${formatPartial(end)}`;
}
