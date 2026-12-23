'use client';

import { useState } from 'react';

/** Copies the address and says so. Rendered only when content/site.ts has an email. */
export function EmailAction({ email, label = 'Email' }: { email: string; label?: string }) {
  const [msg, setMsg] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(email); setMsg(`Copied ${email}`); }
    catch { setMsg(email); }
  };
  return (
    <>
      <button type="button" className="linkish" onClick={copy}>{label}</button>
      <span className="mono" role="status" aria-live="polite">{msg}</span>
    </>
  );
}
