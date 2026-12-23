import Link from 'next/link';
import { NODES } from '@/content/network';
import './network.css';

/** The names in the hero's network. Real links; the stage (components/stage/network.ts) keeps each beside its node. */
export function NetworkMap({ on, onUse }: { on: boolean; onUse: () => void }) {
  return (
    <nav className="net" aria-label="Map of the site" hidden={!on} onPointerOver={(e) => { if ((e.target as Element).closest('[data-node]')) onUse(); }} onFocus={onUse}>
      <ul>
        {NODES.map((n, i) => n.kind === 'me' ? null : (
          <li key={n.id}>
            {n.href
              ? <Link href={n.href} prefetch={false} data-node={i} data-kind={n.kind} tabIndex={n.kind === 'project' || n.kind === 'room' ? 0 : -1}>{n.label}</Link>
              : <span data-node={i} data-kind={n.kind}>{n.label}</span>}
          </li>
        ))}
      </ul>
    </nav>
  );
}
