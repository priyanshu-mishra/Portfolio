/** The CV at /cv. Every fact here is also in content/path.ts, content/projects or content/side.ts; `at` is where a reader can check it. */
export type Lens = 'risk' | 'software' | 'ai';
export const LENSES: { id: Lens; label: string }[] = [{ id: 'risk', label: 'Risk and finance' }, { id: 'software', label: 'Software' }, { id: 'ai', label: 'AI and AI safety' }];
export interface Proof { label: string; href?: string }
export interface Item { when: string; title: string; where: string; lens: Lens[]; lines: { text: string; lens?: Lens[] }[]; at: Proof[] }

export const SUMMARY: Record<Lens | 'all', string> = {
  all: 'I build risk models, market simulators and AI tools, then publish how often they are wrong.',
  risk: 'I build risk models and check them in public, day by day, against what the market did.',
  software: 'I build software that has to work on live data: alerts for ships, a market engine in Rust, tools with AI inside.',
  ai: 'I build tools that keep AI honest about numbers, and I teach AI safety to a group of 30.',
};

export const WORK: Item[] = [
  { when: 'Apr–Oct 2026', title: 'Quantitative research assistant', where: 'Frankfurt School, energy and infrastructure finance', lens: ['risk'],
    lines: [{ text: 'Compared 13 data-centre financings across 5 capital structures and tested which would struggle if rates rose by 1 to 2 percentage points.' }, { text: 'Presented at Klima Tag 2026. A whitepaper with the University of Stuttgart is in progress.', lens: ['risk'] }],
    at: [{ label: 'How I did it', href: '/work/data-centre-finance' }] },
  { when: 'Jan–Aug 2025', title: 'Software engineer', where: 'Edge 2 Systems, Mumbai, on a project for the Indian Navy', lens: ['software', 'ai'],
    lines: [{ text: 'Built Python pipelines that watch about 200,000 readings a day from more than 15 naval systems and flag the unusual ones.' }, { text: '92% precision, 25% fewer false alarms, alerts 30% faster.' }, { text: 'Designed and launched the company website.', lens: ['software'] }],
    at: [{ label: 'What I can show', href: '/work/naval-telemetry' }] },
  { when: 'Feb–Oct 2024', title: 'Researcher', where: 'CITIES Research Center, NYU Abu Dhabi', lens: ['risk'],
    lines: [{ text: 'Simulated in Python how the failure of one bank spreads through a financial network.' }], at: [{ label: 'A game about it', href: '/side/bank-run' }] },
  { when: 'Summer 2023', title: 'Global engineering intern', where: 'Tata Consultancy Services, Mumbai', lens: ['software', 'risk'],
    lines: [{ text: 'Built data pipelines for financial reporting on SAP BW/4HANA and AWS. Risk reports arrived 40% faster.' }], at: [] },
  { when: '2022–23', title: 'Researcher', where: 'NYU Center for AI & Robotics, New York', lens: ['ai'],
    lines: [{ text: 'Trained neural networks (GANs, PyTorch) to generate synthetic data. My custom loss functions improved convergence by 25%.' }], at: [] },
  { when: '2020–21', title: 'Venture capital research intern', where: 'startAD, Abu Dhabi', lens: ['risk'],
    lines: [{ text: 'Valued 24 startups with discounted cash flows and comparable companies.' }], at: [] },
];

export const BUILT: Item[] = [
  { when: 'Dec 2026', title: 'Aegis: credit', where: 'Python and TypeScript', lens: ['ai', 'software', 'risk'],
    lines: [{ text: 'AI agents write a credit report, plain code does the sums, and a person signs it. 9 checks on every memo, 364 tests. An early version: some benchmarks are still placeholders.' }],
    at: [{ label: 'Live', href: 'https://priyanshu-mishra.github.io/agentic-credit-platform/' }, { label: 'Code', href: 'https://github.com/priyanshu-mishra/agentic-credit-platform' }, { label: 'Story', href: '/work/aegis-credit' }] },
  { when: 'Nov 2026', title: 'Better with Less', where: 'Python and TypeScript, course project', lens: ['ai', 'software'],
    lines: [{ text: 'Rebuilt a paper: a model 287 times smaller reads card receipts at 94.1% against 95.8%. On the hardest ones the big model still wins, 85.7% to 78.0%.' }],
    at: [{ label: 'Live', href: 'https://priyanshu-mishra.github.io/better-with-less-demo/' }, { label: 'Code', href: 'https://github.com/priyanshu-mishra/better-with-less-demo' }, { label: 'Story', href: '/work/better-with-less' }] },
  { when: 'Nov 2026', title: 'Apex Arena', where: 'Rust, in progress', lens: ['software', 'risk', 'ai'],
    lines: [{ text: 'A practice market for AI traders that reacts to their orders and crashes on purpose. The same seed gave the same crash in 5 runs out of 5.' }],
    at: [{ label: 'Live', href: 'https://priyanshu-mishra.github.io/Apex-Arena/' }, { label: 'Code', href: 'https://github.com/priyanshu-mishra/Apex-Arena' }, { label: 'Story', href: '/work/apex-arena' }] },
  { when: 'Nov 2026', title: 'Aegis: risk', where: 'Python, updated every weeknight', lens: ['risk', 'ai'],
    lines: [{ text: 'A daily loss limit, tested on over 1,700 days it had never seen. I also tried a language model that reads central-bank statements. It made the forecast worse, and the study says so.' }],
    at: [{ label: 'Live', href: 'https://priyanshu-mishra.github.io/aegis/' }, { label: 'Code', href: 'https://github.com/priyanshu-mishra/aegis' }, { label: 'Story', href: '/work/aegis' }] },
  { when: '2026', title: 'This website', where: 'TypeScript, three.js, GLSL', lens: ['software'],
    lines: [{ text: 'One particle system drawn on the graphics chip, and a shelf of games, instruments and tools to go with it.' }], at: [{ label: 'How it’s made', href: '/colophon' }, { label: 'The shelf', href: '/side' }] },
];

export const STUDY: { when: string; title: string; text: string }[] = [
  { when: '2025–27', title: 'MSc Financial Technology (Risk Management)', text: 'Frankfurt School of Finance & Management. FIRM Scholarship. Class representative and student ambassador.' },
  { when: 'Jul 2026', title: 'ARPM Quant Bootcamp', text: 'New York. Forty hours on probabilistic machine learning, risk and portfolio management.' },
  { when: '2019–24', title: 'BSc Computer Engineering', text: 'NYU Abu Dhabi, on a full merit scholarship. One semester at NYU Stern and Tandon in New York.' },
];

export const ALSO: { text: string; lens: Lens[]; at?: Proof }[] = [
  { text: 'Lead a group of 30 people learning about AI safety at Lens Academy.', lens: ['ai'], at: { label: 'Try the lab I built', href: '/side/careful' } },
  { text: 'Visiting young research fellow at the National University of Singapore, July 2023.', lens: ['risk', 'ai', 'software'] },
  { text: 'Write about risk, AI and what they can learn from each other.', lens: ['risk', 'ai'], at: { label: 'Blog', href: '/writing' } },
];

/** Tools, each with the thing it was used for. No tool is listed that has nothing beside it. */
export const TOOLS: { name: string; used: string; lens: Lens[] }[] = [
  { name: 'Python', used: 'Aegis, naval alerts, bank networks', lens: ['risk', 'software', 'ai'] },
  { name: 'asyncio, MQTT, scikit-learn, SciPy', used: 'naval alerts', lens: ['software', 'ai'] },
  { name: 'PyTorch', used: 'synthetic data at NYU', lens: ['ai'] },
  { name: 'Rust', used: 'Apex Arena', lens: ['software'] },
  { name: 'TypeScript, React', used: 'Aegis: credit, Kodu, this site', lens: ['software'] },
  { name: 'SAP BW/4HANA, AWS', used: 'reporting at Tata', lens: ['software', 'risk'] },
];
