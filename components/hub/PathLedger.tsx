'use client';

import { LEDGER, placeIndex } from '@/content/path';
import { threadAttr } from '@/lib/threads';
import { flyTo } from '@/components/stage/bridge';

/** Every entry, 2019 to 2026, as one compact table. Hovering or focusing a row flies the globe there. */
export function PathLedger() {
  return (
    <table className="ledger">
      <caption className="sr-only">Full ledger, 2019 to 2026: when, type, where and what.</caption>
      <thead>
        <tr><th scope="col">When</th><th scope="col">Type</th><th scope="col">Where</th><th scope="col">What</th></tr>
      </thead>
      <tbody>
        {LEDGER.map((r) => {
          const fly = () => flyTo(placeIndex(r.place.id));
          return (
            <tr key={`${r.place.id}-${r.title}`} data-threads={threadAttr(r.threads)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') fly(); }}>
              <td className="mono">{r.when}</td>
              <td><span className="badge">{r.kind ?? 'Origin'}</span></td>
              <td>
                <button type="button" className="placebtn" data-place-target={r.place.id} onFocus={fly} onClick={fly}>
                  {r.place.name}
                </button>
              </td>
              <td>{r.place.tier === 'orbit' ? r.text : <><b>{r.title}</b>{r.text ? ` ${r.text}` : ''}</>}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
