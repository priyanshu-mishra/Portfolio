'use client';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/** The live site, in place. Nothing from it is requested until the button is pressed. */
export function TryIt({ url, title }: { url: string; title: string }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  const close = () => {
    flushSync(() => setOpen(false));
    opener.current?.focus();
  };

  return (
    <div className="tryit" data-open={open || undefined}>
      <button ref={opener} type="button" className="btn" hidden={open} onClick={() => setOpen(true)}>Try it here</button>
      {open && (
        <div className="tryit-frame">
          <div className="tryit-bar mono">
            <span>{url.replace(/^https:\/\//, '').replace(/\/$/, '')}</span>
            <a href={url} target="_blank" rel="noreferrer">Open in a new tab</a>
            <button type="button" className="linkish" onClick={close} autoFocus>Close</button>
          </div>
          <iframe src={url} title={`${title}, live site`} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups"
            ref={(el) => el?.parentElement?.scrollIntoView({ block: 'nearest' })} />
        </div>
      )}
    </div>
  );
}
