'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { ALSO, BUILT, LENSES, STUDY, SUMMARY, TOOLS, WORK, type Item, type Lens, type Proof } from '@/content/cv';
import { hasCv, site } from '@/content/site';

const CHANGE = 'cv:lens';
const read = () => { const v = new URLSearchParams(location.search).get('for'); return LENSES.some((l) => l.id === v) ? (v as Lens) : 'all'; };
const watch = (f: () => void) => { window.addEventListener(CHANGE, f); window.addEventListener('popstate', f); return () => { window.removeEventListener(CHANGE, f); window.removeEventListener('popstate', f); }; };
/** The choice lives in the address, so a tailored version is a link you can send. */
const choose = (l: Lens | 'all') => { history.replaceState(history.state, '', l === 'all' ? location.pathname : `?for=${l}`); window.dispatchEvent(new Event(CHANGE)); };

const At = ({ p }: { p: Proof }) => (p.href?.startsWith('/') ? <Link href={p.href}>{p.label}</Link> : <a href={p.href}>{p.label}</a>);

function Rows({ items, lens }: { items: Item[]; lens: Lens | 'all' }) {
  return items.map((x) => {
    const fits = lens === 'all' || x.lens.includes(lens), lines = fits ? x.lines.filter((l) => lens === 'all' || !l.lens || l.lens.includes(lens)) : [];
    return (
      <li key={x.title + x.when} className="cv-row" data-quiet={fits ? undefined : ''}>
        <span className="cv-when">{x.when}</span>
        <div><h3>{x.title}<span>, {x.where}</span></h3>{lines.map((l) => <p key={l.text}>{l.text}</p>)}</div>
        <span className="cv-at">{fits && x.at.map((p) => <At key={p.label} p={p} />)}</span>
      </li>
    );
  });
}

export function Cv() {
  const lens = useSyncExternalStore<Lens | 'all'>(watch, read, () => 'all'), on = (l: Lens[]) => lens === 'all' || l.includes(lens);
  // in a tailored version the projects that fit come first and the rest are left out; jobs all stay, so there are no holes in the dates
  const built = lens === 'all' ? BUILT : BUILT.filter((b) => b.lens.includes(lens)).sort((a, b) => a.lens.indexOf(lens) - b.lens.indexOf(lens));
  return (
    <>
      <div className="cv-bar">
        <div role="group" aria-label="Read this CV for">
          <span>Read it for</span>
          {[{ id: 'all' as const, label: 'Everything' }, ...LENSES].map((l) => <button key={l.id} type="button" className="thread" aria-pressed={lens === l.id} onClick={() => choose(l.id)}>{l.label}</button>)}
        </div>
        {hasCv ? <a className="cv-save" href={site.cvPath} download>Download the PDF</a> : <button type="button" className="cv-save" onClick={() => window.print()}>Print or save as PDF</button>}
      </div>
      <article className="cv">
        <header>
          <h1>{site.name}</h1>
          <p className="cv-sum" aria-live="polite">{SUMMARY[lens]}</p>
          <p className="cv-reach">Frankfurt am Main {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>} <a href={site.github}>github.com/priyanshu-mishra</a> <a href={site.linkedin}>LinkedIn</a></p>
        </header>
        <section><h2>Work and research</h2><ol><Rows items={WORK} lens={lens} /></ol></section>
        <section><h2>Things I’ve built</h2><ol><Rows items={built} lens={lens} /></ol></section>
        <section><h2>Study</h2><ol>{STUDY.map((s) => <li key={s.title} className="cv-row"><span className="cv-when">{s.when}</span><div><h3>{s.title}</h3><p>{s.text}</p></div><span className="cv-at" /></li>)}</ol></section>
        <section><h2>Tools, and where I used them</h2><dl>{TOOLS.filter((t) => on(t.lens)).map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{t.used}</dd></div>)}</dl></section>
        <section><h2>Also</h2><ul>{ALSO.filter((a) => on(a.lens)).map((a) => <li key={a.text}>{a.text} {a.at && <At p={a.at} />}</li>)}</ul></section>
      </article>
    </>
  );
}
