'use client';

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PLACES } from '@/content/path';
import { flyTo } from '@/components/stage/bridge';
import { applyStoredPrefs, reducedMotion } from '@/lib/prefs';
import { PALETTE_OPEN } from './palette-events';

export interface PaletteProject { title: string; slug: string; index: number; about: string }
export interface PaletteNote { title: string; slug: string; date: string }

const PaletteBody = lazy(() => import('./PaletteBody'));

const visible = (el: Element) => (el as HTMLElement).offsetParent !== null || el.getClientRects().length > 0;

/** Cmd/Ctrl+K: jump to a section, place, room, note or page, or run an action. */
export function Palette({ projects, notes }: { projects: PaletteProject[]; notes: PaletteNote[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // this session's motion and palette choices survive reloads
  useEffect(() => { applyStoredPrefs(); }, []);

  const show = useCallback(() => {
    const d = ref.current;
    if (!d || d.open) return;
    d.showModal();
    setOpen(true);
  }, []);
  const hide = useCallback(() => { ref.current?.close(); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (ref.current?.open) hide(); else show();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(PALETTE_OPEN, show);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(PALETTE_OPEN, show); };
  }, [show, hide]);

  /** On the hub, scroll to the first visible match; elsewhere, navigate to the hub at that anchor. */
  const go = (selector: string, hash: string, block: ScrollLogicalPosition, after?: (el: HTMLElement) => void) => {
    hide();
    if (pathname !== '/') { router.push(`/#${hash}`); return; }
    const el = [...document.querySelectorAll<HTMLElement>(selector)].find(visible);
    if (!el) return;
    // let the dialog close (and focus return) before moving
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block });
      after?.(el);
    });
  };

  const goSection = (id: string) => go(`#${id}`, id, 'start');
  const goPlace = (i: number) => {
    flyTo(i);
    go(`[data-place-target="${PLACES[i].id}"]`, `place-${PLACES[i].id}`, 'center', (el) => el.focus({ preventScroll: true }));
  };
  const goHref = (href: string) => { hide(); router.push(href); };

  return (
    <dialog
      ref={ref}
      className="pal"
      aria-label="Search"
      onClose={() => setOpen(false)}
      onClick={(e) => { if (e.target === e.currentTarget) hide(); }}
    >
      {open && (
        <Suspense fallback={null}>
          <PaletteBody projects={projects} notes={notes} goSection={goSection} goPlace={goPlace} goHref={goHref} close={hide} />
        </Suspense>
      )}
    </dialog>
  );
}
