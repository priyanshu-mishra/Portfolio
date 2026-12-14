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
    summary: 'Origins and foundations.', sort: 2018, entries: [],
  },
  {
    id: 'abu-dhabi', name: 'Abu Dhabi', country: 'UAE', flag: ['#009E49', '#FFFFFF', '#EF3340'], lat: 24.45, lon: 54.38, when: '2019–2024', tier: 'anchor',
    entries: [
      { kind: 'Study', when: '2019–24', sort: 2019.7, title: 'NYU Abu Dhabi, BSc Computer Engineering.', text: 'Full-ride merit scholarship; graduated 2024.', threads: [] },
      { kind: 'Research', when: 'Feb–Oct 2024', sort: 2024.1, title: 'CITIES Research Center.', text: 'Simulated financial network contagion in Python using centrality measures; analysed sustainable-infrastructure capital allocation.', threads: ['networks', 'risk'] },
      { kind: 'Work', when: '2020–21', sort: 2020.5, title: 'StartAD, research analyst intern (VC).', text: 'Valued 24 venture-backed startups via DCF and comparables.', threads: [] },
    ],
  },
  {
    id: 'new-york', name: 'New York', country: 'USA', flag: ['#3B6EFF', '#FFFFFF', '#E63946'], lat: 40.71, lon: -74.01, when: 'Fall/Winter 2022; returned Jul 2026', tier: 'anchor',
    entries: [
      { kind: 'Study', when: 'Fall 2022', sort: 2022.7, title: 'NYU Stern and Tandon.', text: 'Study-away across engineering and finance.', threads: [] },
      { kind: 'Research', when: '2022–23', sort: 2022.75, title: 'NYU Center for AI & Robotics.', text: 'Trained synthetic-data GANs in PyTorch with custom losses; convergence improved 25%.', threads: [] },
      { kind: 'Study', when: '2023', sort: 2023.1, title: 'Robotics capstone.', text: 'RLHF-based autonomous navigation in ROS2 simulation.', threads: [] },
      { kind: 'Study', when: 'Jul 2026', sort: 2026.5, title: 'ARPM Quant Bootcamp.', text: '40 hours of applied quantitative finance, probabilistic ML, enterprise risk and portfolio management.', threads: ['risk'] },
    ],
  },
  {
    id: 'mumbai', name: 'Mumbai', country: 'India', flag: ['#FF9933', '#FFFFFF', '#138808'], lat: 19.08, lon: 72.88, when: 'Summer 2023; Jan–Aug 2025', tier: 'anchor',
    entries: [
      { kind: 'Work', when: 'Summer 2023', sort: 2023.45, title: 'Tata Consultancy Services, global engineering intern.', text: 'SAP BW/4HANA and AWS financial-data pipelines; risk-reporting latency down 40%.', threads: ['realtime'] },
      { kind: 'Work', when: 'Jan–Aug 2025', sort: 2025.0, title: 'Edge 2 Systems, client Indian Navy, software engineer.', text: 'Async Python/MQTT telemetry (~200k events/day, 15+ naval systems); real-time anomaly detection at 92% precision (false alarms −25%, alert latency −30%); designed and launched the company website.', threads: ['realtime', 'interfaces'] },
    ],
  },
  {
    id: 'frankfurt', name: 'Frankfurt', country: 'Germany', flag: ['#E63946', '#FFCE00', '#FFFFFF'], lat: 50.11, lon: 8.68, when: '2025 to now', tier: 'anchor',
    entries: [
      { kind: 'Study', when: '2025–27', sort: 2025.7, title: 'Frankfurt School of Finance & Management, MSc Financial Technology (Risk Management).', text: 'FIRM Scholarship; class representative and ambassador.', threads: ['risk'] },
      { kind: 'Research', when: '2026', sort: 2026.0, title: 'Quantitative research assistant, energy and infrastructure finance.', text: 'Panel econometrics linking European electricity prices, ECB credit and FLAP-D data-centre capacity; standardised 13 data-centre financings across 5 capital stacks, stress-tested at +100 to +200bp; Klima Tag 2026 (88+ slides) and a whitepaper with University of Stuttgart.', threads: ['risk', 'networks'] },
    ],
  },
  {
    id: 'london', name: 'London', country: 'UK', flag: ['#E63946', '#FFFFFF', '#3B6EFF'], lat: 51.51, lon: -0.13, when: 'Summer 2022', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Summer 2022', sort: 2022.5, title: 'London.', text: 'Financial engineering and immersive realities (VR/AR/MR).', threads: [] }],
  },
  {
    id: 'detroit-flint', name: 'Detroit / Flint', country: 'USA', flag: ['#3B6EFF', '#FFFFFF', '#E63946'], lat: 42.33, lon: -83.05, when: '2022', tier: 'orbit', parent: 'new-york',
    entries: [{ kind: 'Field', when: '2022', sort: 2022.72, title: 'Detroit / Flint.', text: 'Engineering case project.', threads: [] }],
  },
  {
    id: 'athens', name: 'Athens', country: 'Greece', flag: ['#2E9BFF', '#FFFFFF', '#2E9BFF'], lat: 37.98, lon: 23.73, when: 'Jan 2023', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Jan 2023', sort: 2023.0, title: 'Athens.', text: 'Sustainable transportation and urban policy planning.', threads: [] }],
  },
  {
    id: 'tbilisi', name: 'Tbilisi', country: 'Georgia', flag: ['#E63946', '#FFFFFF', '#E63946'], lat: 41.72, lon: 44.83, when: 'Apr 2023', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Apr 2023', sort: 2023.3, title: 'Tbilisi.', text: 'Solo travel and photography field notes.', threads: ['interfaces'] }],
  },
  {
    id: 'singapore', name: 'Singapore', country: 'Singapore', flag: ['#EF3340', '#FFFFFF', '#EF3340'], lat: 1.35, lon: 103.82, when: 'Jul 2023', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Jul 2023', sort: 2023.55, title: 'Singapore.', text: 'NUS visiting young research fellow; IvyCamps lead.', threads: [] }],
  },
  {
    id: 'istanbul', name: 'Istanbul', country: 'Türkiye', flag: ['#E30A17', '#FFFFFF', '#E30A17'], lat: 41.01, lon: 28.98, when: 'Mar 2024', tier: 'orbit', parent: 'abu-dhabi',
    entries: [{ kind: 'Field', when: 'Mar 2024', sort: 2024.2, title: 'Istanbul.', text: 'Cultural offsite and spring fieldwork.', threads: [] }],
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
