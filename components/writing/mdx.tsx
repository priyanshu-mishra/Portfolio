import { isValidElement, type ReactNode } from 'react';
import { mdxComponents } from '@/components/mdx/components';
import { BaselZones, HiddenLoss, PromptRates, SwingMs, TailMeasures } from './figures/figures';
import { RsiGap } from './figures/RsiGap';
import { slugify } from './text';

const textOf = (n: ReactNode): string =>
  typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textOf).join('') : isValidElement<{ children?: ReactNode }>(n) ? textOf(n.props.children) : '';

function H2({ children }: { children?: ReactNode }) {
  const id = slugify(textOf(children));
  return <h2 id={id}>{children}<a className="anchor" href={`#${id}`} aria-label={`Link to the section ${textOf(children)}`}>#</a></h2>;
}

/** The note body’s components: the site’s own, plus headings with ids, numbered citations and the essay figures. */
export function noteComponents(sources: readonly { id: string }[]) {
  function Cite({ id, k }: { id: string; k: string }) {
    const n = sources.findIndex((s) => s.id === id) + 1;
    return <sup className="cite"><a id={`cite-${id}-${k}`} href={`#src-${id}`} aria-label={`Source ${n}`}>{n}</a></sup>;
  }
  return { ...mdxComponents, h2: H2, Cite, BaselZones, TailMeasures, PromptRates, HiddenLoss, SwingMs, RsiGap };
}
