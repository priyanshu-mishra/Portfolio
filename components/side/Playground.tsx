'use client';

import { useEffect, useRef, useState } from 'react';
import { TOYS, type ToyId } from '@/content/side';
import { live, verb } from '@/components/stage/bridge';
import { SHOW_DRAFTS } from '@/lib/drafts';
import { Toy } from './Toy';

/** Reshape the particles and recolour the page for a toy. */
export function useToy(id: ToyId) {
  useEffect(() => {
    const was = live.sideForm; live.sideForm = TOYS.find((t) => t.id === id)!.form; document.body.dataset.toy = id;
    if (was !== live.sideForm && live.world === 'side') verb('splash', { strength: 0.35, duration: 0.8 });
  }, [id]);
  useEffect(() => () => { delete document.body.dataset.toy; }, []);
}

/** The hub's version: six words, one toy at a time. */
export function Playground() {
  const [id, setId] = useState<ToyId>('music'), t = TOYS.find((x) => x.id === id)!;
  const panel = useRef<HTMLDivElement>(null);
  useToy(id);
  // on a phone the object stands above its controls, so bring that view up
  const pick = (x: ToyId) => { setId(x); if (!live.wide) panel.current?.scrollIntoView({ behavior: live.reduced ? 'auto' : 'smooth', block: 'start' }); };
  return (
    <div className="playground" ref={panel}>
      <ul className="toy-names" aria-label="Side quests">
        {TOYS.map((x) => <li key={x.id}><button type="button" aria-pressed={x.id === id} onClick={() => pick(x.id)}>{x.title}</button></li>)}
      </ul>
      <div key={id} className="toy-panel"><p className="toy-line">{t.line}</p><p className="toy-how">{t.how}</p><Toy id={id} /></div>
    </div>
  );
}

/** /side: one screen per toy. Only the one on screen is live. */
export function SideRooms({ sheet }: { sheet?: React.ReactNode }) {
  const [id, setId] = useState<ToyId>('music');
  useToy(id);
  useEffect(() => {
    const io = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) setId(e.target.id as ToyId); }), { rootMargin: '-48% 0px -48% 0px' });
    document.querySelectorAll('.side-screen').forEach((el) => io.observe(el)); return () => io.disconnect();
  }, []);
  return TOYS.map((t) => (
    <section key={t.id} id={t.id} className="side-screen" aria-labelledby={`h-${t.id}`} data-on={t.id === id || undefined}>
      <div className="side-copy"><h2 id={`h-${t.id}`}>{t.title}</h2><p className="toy-line">{t.line}</p><p className="toy-how">{t.how}</p>
        <div className="toy-slot">{t.id === id && <Toy id={t.id} />}</div>
        {SHOW_DRAFTS && <p className="draft"><b>Draft</b> {t.draft}</p>}{t.id === 'photography' && sheet}</div>
    </section>
  ));
}
