export const THREADS = [
  { id: 'all', label: 'All' },
  { id: 'risk', label: 'Risk' },
  { id: 'networks', label: 'Networks' },
  { id: 'realtime', label: 'Real-time' },
  { id: 'interfaces', label: 'Interfaces' },
] as const;

export type ThreadFilter = (typeof THREADS)[number]['id'];
export type ThreadId = Exclude<ThreadFilter, 'all'>;
export const THREAD_IDS = ['risk', 'networks', 'realtime', 'interfaces'] as const satisfies readonly ThreadId[];

/** Space-separated list for `data-threads`, matched in CSS with `~=`. */
export const threadAttr = (threads: readonly ThreadId[]) => threads.join(' ');
