import type { ReactNode } from 'react';

/**
 * A numbered Tufte sidenote. In the margin column on desktop, inline (indented, small) on phones.
 * Spans only, so it can sit inside a paragraph.
 */
export function Sidenote({ children }: { children: ReactNode }) {
  return (
    <span className="sn">
      <sup className="sn-ref" aria-hidden="true" />
      <span className="sidenote" role="note">{children}</span>
    </span>
  );
}
