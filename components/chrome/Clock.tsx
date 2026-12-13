'use client';

import { useEffect, useRef } from 'react';

const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });

/** Frankfurt time. Empty in server HTML (the build has no "now"); filled after hydration. */
export function Clock() {
  const ref = useRef<HTMLTimeElement>(null);
  useEffect(() => {
    const tick = () => { if (ref.current) ref.current.textContent = fmt.format(new Date()); };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);
  return <time ref={ref} suppressHydrationWarning />;
}
