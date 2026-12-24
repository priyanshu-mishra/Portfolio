'use client';

import { useEffect, useState } from 'react';

/** Copies the address and says so in place, so nothing around it moves. Rendered only when content/site.ts has an email. */
export function EmailAction({ email, label = 'Email' }: { email: string; label?: string }) {
  const [state, setState] = useState<'' | 'copied' | 'refused'>('');
  useEffect(() => { if (state !== 'copied') return; const t = setTimeout(() => setState(''), 2500); return () => clearTimeout(t); }, [state]);
  const copy = () => navigator.clipboard?.writeText(email).then(() => setState('copied'), () => setState('refused')) ?? setState('refused');
  const copied = state === 'copied';
  return (
    <>
      <button type="button" className="linkish email-action" onClick={() => void copy()}><span data-off={copied || undefined}>{label}</span><span aria-hidden="true" data-off={!copied || undefined}>Copied</span></button>
      <span className={state === 'refused' ? 'mono' : 'sr-only'} role="status" aria-live="polite">{copied ? `Copied ${email}` : state === 'refused' ? email : ''}</span>
    </>
  );
}
