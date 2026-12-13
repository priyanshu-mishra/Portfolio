import type { ReactNode } from 'react';

/** A figure in the main column; its caption sits in the margin on desktop and below on phones. */
export function Figure({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="fig">
      <div className="fig-body">{children}</div>
      <figcaption className="mono">{caption}</figcaption>
    </figure>
  );
}
