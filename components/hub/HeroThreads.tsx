'use client';

import { THREADS, type ThreadFilter } from '@/lib/threads';
import { setThread } from '@/components/stage/bridge';
import { reducedMotion } from '@/lib/prefs';

/**
 * The four threads as jump links: pick one, the page dims everything else and travels to the Path.
 * Goes through the Path's own thread bar when it is mounted, so its pressed state stays in step.
 */
export function HeroThreads() {
  const pick = (id: ThreadFilter) => {
    const bar = document.querySelectorAll<HTMLButtonElement>('#path .threads .thread');
    const label = THREADS.find((t) => t.id === id)?.label;
    const own = [...bar].find((b) => b.textContent === label);
    if (own) own.click(); else setThread(id);
    document.getElementById('path')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };
  return (
    <ul className="hthreads" aria-label="Threads">
      {THREADS.filter((t) => t.id !== 'all').map((t) => (
        <li key={t.id}>
          <button type="button" className="hthread mono" onClick={() => pick(t.id)} aria-label={`${t.label}: show on the path`}>
            {t.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
