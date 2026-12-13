'use client';

import { useState } from 'react';
import { THREADS, type ThreadFilter } from '@/lib/threads';
import { setThread } from '@/components/stage/bridge';

/** Selecting a thread dims everything not tagged with it across Path, Work and Side quests. */
export function ThreadBar() {
  const [active, setActive] = useState<ThreadFilter>('all');
  const select = (id: ThreadFilter) => {
    setActive(id);
    setThread(id);
  };
  return (
    <div className="threads rv" role="group" aria-label="Filter by thread">
      {THREADS.map((t) => (
        <button key={t.id} type="button" className="thread" aria-pressed={active === t.id} onClick={() => select(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
