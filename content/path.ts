import type { ThreadId } from '@/lib/threads';

export type EntryKind = 'Study' | 'Work' | 'Research' | 'Field';

export interface PathEntry {
  kind: EntryKind;
  when: string;
  /** Rough start date as a decimal year; orders the ledger. */
  sort: number;
  title: string;
  text: string;
  threads: ThreadId[];
}

export interface Place {
  id: string;
  name: string;
  country: string;
  flag: readonly [string, string, string];
  lat: number;
  lon: number;
  when: string;
  tier: 'anchor' | 'orbit';
  parent?: string;
  /** Short line for a compact stop with no entries. */
  summary?: string;
  /** Sort key for a compact stop with no entries. */
  sort?: number;
  entries: PathEntry[];
}

export const PLACES: Place[] = [
  {
    id: 'bhubaneswar', name: 'Bhubaneswar', country: 'India', flag: ['#FF9933', '#FFFFFF', '#138808'], lat: 20.3, lon: 85.82, when: 'to 2019', tier: 'anchor',
    summary: 'Where I’m from.', sort: 2018, entries: [],
  },
  {
    id: 'abu-dhabi', name: 'Abu Dhabi', country: 'UAE', flag: ['#009E49', '#FFFFFF', '#EF3340'], lat: 24.45, lon: 54.38, when: '2019–2024', tier: 'anchor',
    entries: [
      { kind: 'Study', when: '2019–24', sort: 2019.7, title: 'NYU Abu Dhabi, BSc Computer Engineering.', text: 'Four years of circuits, code and robots, on a full merit scholarship. Graduated in 2024.', threads: [] },
      { kind: 'Research', when: 'Feb–Oct 2024', sort: 2024.1, title: 'CITIES Research Center.', text: 'If one bank fails, who goes next? I simulated how trouble spreads through a financial network, in Python, and looked at how money gets allocated to sustainable infrastructure.', threads: ['networks', 'risk'] },
      { kind: 'Work', when: '2020–21', sort: 2020.5, title: 'startAD, venture capital research intern.', text: 'Worked out what 24 startups might be worth, using discounted cash flows and comparable companies.', threads: [] },
    ],
  },
  {
    id: 'new-york', name: 'New York', country: 'USA', flag: ['#3B6EFF', '#FFFFFF', '#E63946'], lat: 40.71, lon: -74.01, when: 'Fall/Winter 2022; returned Jul 2026', tier: 'anchor',
    entries: [
      { kind: 'Study', when: 'Fall 2022', sort: 2022.7, title: 'NYU Stern and Tandon.', text: 'A semester split between engineering and finance.', threads: [] },
      { kind: 'Research', when: '2022–23', sort: 2022.75, title: 'NYU Center for AI & Robotics.', text: 'Trained neural networks (GANs, in PyTorch) to generate synthetic data. My custom loss functions improved convergence by 25%.', threads: [] },
      { kind: 'Study', when: '2023', sort: 2023.1, title: 'Robotics capstone.', text: 'A simulated robot that learns to find its way around from human feedback (RLHF, ROS2).', threads: [] },
      { kind: 'Study', when: 'Jul 2026', sort: 2026.5, title: 'ARPM Quant Bootcamp.', text: 'Forty hours of quantitative finance: probabilistic machine learning, risk and portfolio management.', threads: ['risk'] },
    ],
  },
  {
    id: 'mumbai', name: 'Mumbai', country: 'India', flag: ['#FF9933', '#FFFFFF', '#138808'], lat: 19.08, lon: 72.88, when: 'Summer 2023; Jan–Aug 2025', tier: 'anchor',
    entries: [
      { kind: 'Work', when: 'Summer 2023', sort: 2023.45, title: 'Tata Consultancy Services, global engineering intern.', text: 'Built data pipelines for financial reporting on SAP BW/4HANA and AWS. Risk reports arrived 40% faster.', threads: ['realtime'] },
      { kind: 'Work', when: 'Jan–Aug 2025', sort: 2025.0, title: 'Edge 2 Systems, software engineer on a project for the Indian Navy.', text: 'Software that watches about 200,000 readings a day from more than 15 naval systems and flags the odd ones, in Python. 92% precision, 25% fewer false alarms, alerts 30% faster. I also designed and launched the company website.', threads: ['realtime', 'interfaces'] },
    ],
  },
  {
    id: 'frankfurt', name: 'Frankfurt', country: 'Germany', flag: ['#E63946', '#FFCE00', '#FFFFFF'], lat: 50.11, lon: 8.68, when: '2025 to now', tier: 'anchor',
    entries: [
      { kind: 'Study', when: '2025–27', sort: 2025.7, title: 'Frankfurt School of Finance & Management, MSc Financial Technology (Risk Management).', text: 'On a FIRM Scholarship. I’m also class representative and a student ambassador.', threads: ['risk'] },
      { kind: 'Research', when: '2026', sort: 2026.0, title: 'Quantitative research assistant, energy and infrastructure finance.', text: 'How do you pay for a data centre, and what happens if interest rates jump? I compared 13 financings across 5 capital structures, tested them at +100 to +200bp, and modelled the link to electricity prices. Presented at Klima Tag 2026; a whitepaper with the University of Stuttgart is in progress.', threads: ['risk', 'networks'] },
    ],
  },
  {
    id: 'london', name: 'London', country: 'UK', flag: ['#E63946', '#FFFFFF', '#3B6EFF'], lat: 51.51, lon: -0.13, when: 'Summer 2022', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Summer 2022', sort: 2022.5, title: 'London.', text: 'Financial engineering, and virtual and augmented reality.', threads: [] }],
  },
  {
    id: 'detroit-flint', name: 'Detroit / Flint', country: 'USA', flag: ['#3B6EFF', '#FFFFFF', '#E63946'], lat: 42.33, lon: -83.05, when: '2022', tier: 'orbit', parent: 'new-york',
    entries: [{ kind: 'Field', when: '2022', sort: 2022.72, title: 'Detroit / Flint.', text: 'An engineering case project.', threads: [] }],
  },
  {
    id: 'athens', name: 'Athens', country: 'Greece', flag: ['#2E9BFF', '#FFFFFF', '#2E9BFF'], lat: 37.98, lon: 23.73, when: 'Jan 2023', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Jan 2023', sort: 2023.0, title: 'Athens.', text: 'Sustainable transport and how cities plan for it.', threads: [] }],
  },
  {
    id: 'tbilisi', name: 'Tbilisi', country: 'Georgia', flag: ['#E63946', '#FFFFFF', '#E63946'], lat: 41.72, lon: 44.83, when: 'Apr 2023', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Apr 2023', sort: 2023.3, title: 'Tbilisi.', text: 'A solo trip with a camera.', threads: ['interfaces'] }],
  },
  {
    id: 'singapore', name: 'Singapore', country: 'Singapore', flag: ['#EF3340', '#FFFFFF', '#EF3340'], lat: 1.35, lon: 103.82, when: 'Jul 2023', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Jul 2023', sort: 2023.55, title: 'Singapore.', text: 'Visiting young research fellow at NUS, and a lead at IvyCamps.', threads: [] }],
  },
  {
    id: 'istanbul', name: 'Istanbul', country: 'Türkiye', flag: ['#E30A17', '#FFFFFF', '#E30A17'], lat: 41.01, lon: 28.98, when: 'Mar 2024', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Mar 2024', sort: 2024.2, title: 'Istanbul.', text: 'A cultural trip and spring fieldwork.', threads: [] }],
  },
];

export const ANCHORS = PLACES.filter((p) => p.tier === 'anchor');
export const ORBITS = PLACES.filter((p) => p.tier === 'orbit');
export const placeIndex = (id: string) => PLACES.findIndex((p) => p.id === id);

/** Primary route, in order, for arcs and cumulative distance. */
export const ROUTE_IDS = ['bhubaneswar', 'abu-dhabi', 'new-york', 'mumbai', 'frankfurt', 'new-york', 'frankfurt'] as const;

/** Where on the route each anchor sits when it is the active stop. Frankfurt is "2025 to now", so it includes the 2026 loop. */
export const ROUTE_STOP: Record<string, number> = { bhubaneswar: 0, 'abu-dhabi': 1, 'new-york': 2, mumbai: 3, frankfurt: 6 };

const EARTH_KM = 6371;
const toRad = (d: number) => (d * Math.PI) / 180;
export function greatCircleKm(a: Place, b: Place) {
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

const byId = (id: string) => PLACES[placeIndex(id)];
/** Cumulative kilometres at each route index. */
export const ROUTE_KM: number[] = ROUTE_IDS.reduce<number[]>((acc, id, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + greatCircleKm(byId(ROUTE_IDS[i - 1]), byId(id)));
  return acc;
}, []);

/** Threads a place carries: the union of its entries' threads. */
export const placeThreads = (p: Place): ThreadId[] => [...new Set(p.entries.flatMap((e) => e.threads))];

export interface LedgerRow extends Omit<PathEntry, 'kind'> { kind: EntryKind | null; place: Place }
export const LEDGER: LedgerRow[] = PLACES.flatMap((place): LedgerRow[] =>
  place.entries.length
    ? place.entries.map((e) => ({ ...e, place }))
    : [{ kind: null, when: place.when, sort: place.sort ?? 0, title: place.summary ?? '', text: '', threads: [], place }],
).sort((a, b) => a.sort - b.sort);

const fmt = (n: number) => n.toFixed(2);
export const coords = (p: Place) => `${fmt(Math.abs(p.lat))}° ${p.lat >= 0 ? 'N' : 'S'} ${fmt(Math.abs(p.lon))}° ${p.lon >= 0 ? 'E' : 'W'}`;
export const km = (n: number) => (Math.round(n / 10) * 10).toLocaleString('en-GB');
