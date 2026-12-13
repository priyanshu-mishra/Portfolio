export const THREADS = [
  { id: 'all', label: 'All' },
  { id: 'risk', label: 'Risk & tail events' },
  { id: 'networks', label: 'Networks & contagion' },
  { id: 'realtime', label: 'Real-time systems' },
  { id: 'interfaces', label: 'Interfaces & craft' },
] as const;

export type ThreadFilter = (typeof THREADS)[number]['id'];
export type ThreadId = Exclude<ThreadFilter, 'all'>;
export const THREAD_IDS = ['risk', 'networks', 'realtime', 'interfaces'] as const satisfies readonly ThreadId[];

/** Space-separated list for `data-threads`, matched in CSS with `~=`. */
export const threadAttr = (threads: readonly ThreadId[]) => threads.join(' ');
