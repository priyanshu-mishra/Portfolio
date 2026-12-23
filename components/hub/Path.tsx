'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { ANCHORS, ORBITS, ROUTE_IDS, ROUTE_KM, ROUTE_STOP, km, placeIndex, placeThreads, type Place } from '@/content/path';
import { threadAttr } from '@/lib/threads';
import { flyTo } from '@/components/stage/bridge';
import { ThreadBar } from './ThreadBar';
import { PathLedger } from './PathLedger';
import './path.css';

type View = 'journey' | 'ledger';

function OrbitChips({ parent }: { parent: Place }) {
  const orbits = ORBITS.filter((o) => o.parent === parent.id);
  const [active, setActive] = useState<string | null>(null);
  const noteId = useId();
  if (!orbits.length) return null;
  const cur = orbits.find((o) => o.id === active);
  const pick = (o: Place) => { setActive(o.id); flyTo(placeIndex(o.id)); };
  return (
    <div className="orbits">
      <ul className="chips" aria-label={`Field trips from ${parent.name}`}>
        {orbits.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              id={`place-${o.id}`}
              className="chip"
              data-place-target={o.id}
              data-threads={threadAttr(placeThreads(o))}
              aria-current={active === o.id}
              aria-describedby={noteId}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') pick(o); }}
              onFocus={() => pick(o)}
              onClick={() => pick(o)}
            >
              {o.name} <span>{o.when}</span>
            </button>
          </li>
        ))}
      </ul>
      <p id={noteId} className="chipnote mono" aria-live="polite">
        {cur ? <><b>Field</b> · {cur.name}, {cur.when}. {cur.entries[0]?.text}</> : null}
      </p>
    </div>
  );
}

/** Kilometres flown from the previous anchor to this one, and the running total, on the primary route. */
function legOf(place: Place, prev: Place | undefined) {
  if (!prev) return null;
  const at = ROUTE_IDS.indexOf(place.id as (typeof ROUTE_IDS)[number]);
  const from = ROUTE_IDS.indexOf(prev.id as (typeof ROUTE_IDS)[number]);
  if (at < 0 || from < 0 || at <= from) return null;
  // the HUD counts Frankfurt as "2025 to now", which includes the 2026 New York loop; say the same here
  const end = ROUTE_STOP[place.id] ?? at;
  return { step: ROUTE_KM[at] - ROUTE_KM[from], total: ROUTE_KM[end], loop: end > at };
}

function Stop({ place, prev }: { place: Place; prev?: Place }) {
  const compact = place.entries.length === 0;
  const leg = legOf(place, prev);
  return (
    <div id={`place-${place.id}`} className={compact ? 'stop compact' : 'stop'} data-place={place.id} data-place-target={place.id} tabIndex={-1}>
      {leg && prev && (
        <div className="leg">
          <p className="mono"><b>{km(leg.step)} km</b> from {prev.name} · {km(leg.total)} km on the route{leg.loop ? ', with the 2026 New York loop' : ''}</p>
        </div>
      )}
      <p className="mono stop-meta">
        <span>{place.when} · {place.country}</span>
        <span className="flagbar" aria-hidden="true">
          <i style={{ backgroundColor: place.flag[0] }} />
          <i style={{ backgroundColor: place.flag[1] }} />
          <i style={{ backgroundColor: place.flag[2] }} />
        </span>
      </p>
      <h3>{place.name}</h3>
      {compact ? (
        <p className="summary">{place.summary}</p>
      ) : (
        <ul className="entries">
          {place.entries.map((e) => (
            <li key={e.title} data-threads={threadAttr(e.threads)}>
              <span className="mono">{e.when}<br />{e.kind}</span>
              <span><b>{e.title}</b> {e.text}</span>
            </li>
          ))}
        </ul>
      )}
      <OrbitChips parent={place} />
    </div>
  );
}

export function Path() {
  const [view, setView] = useState<View>('journey');
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const VIEWS: { id: View; label: string }[] = [
    { id: 'journey', label: 'Journey' },
    { id: 'ledger', label: 'Full ledger (2019–2026)' },
  ];
  const choose = (v: View) => {
    setView(v);
    // stop positions move when the panel changes; let the scroll wiring re-measure
    requestAnimationFrame(() => window.dispatchEvent(new Event('hub:layout')));
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? VIEWS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + VIEWS.length) % VIEWS.length;
    choose(VIEWS[n].id);
    tabs.current[n]?.focus();
  };

  return (
    <section id="path" data-world="path" data-stage>
      <div className="col">
        <p className="mono rv">Work and study</p>
        <h2 className="d rv">Eleven places,<br />one direction.</h2>
        <p className="lede rv">Each move was toward a harder version of the same question: how do systems behave under stress, and who can read the answer in time?</p>
        <ThreadBar />
        <div className="toggle rv" role="tablist" aria-label="Path view">
          {VIEWS.map((v, i) => (
            <button
              key={v.id}
              ref={(el) => { tabs.current[i] = el; }}
              type="button"
              role="tab"
              className="tab"
              id={`${base}-tab-${v.id}`}
              aria-selected={view === v.id}
              aria-controls={`${base}-panel-${v.id}`}
              tabIndex={view === v.id ? 0 : -1}
              onClick={() => choose(v.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`${base}-panel-journey`} aria-labelledby={`${base}-tab-journey`} hidden={view !== 'journey'}>
          {ANCHORS.map((p, i) => <Stop key={p.id} place={p} prev={ANCHORS[i - 1]} />)}
          <p className="credit">City models: real footprints and heights, © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, ODbL. Places without open building data show a beacon.</p>
        </div>
        <div role="tabpanel" id={`${base}-panel-ledger`} aria-labelledby={`${base}-tab-ledger`} hidden={view !== 'ledger'}>
          <PathLedger />
        </div>
      </div>
    </section>
  );
}
