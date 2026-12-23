'use client';

import { useState } from 'react';

export function CiteThis({ citation }: { citation: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <section className="cite-this" aria-labelledby="cite-h">
      <h2 id="cite-h">Cite this</h2>
      <p>{citation}</p>
      <button type="button" onClick={() => navigator.clipboard.writeText(citation).then(() => setState('copied'), () => setState('failed'))}>
        Copy citation
      </button>
      <span role="status">{state === 'copied' ? 'Copied.' : state === 'failed' ? 'Copying is blocked here; select the text above.' : ''}</span>
    </section>
  );
}
