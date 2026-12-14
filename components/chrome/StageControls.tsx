'use client';

import { useEffect, useRef, useState } from 'react';
import { live, setVerb, verb } from '@/components/stage/bridge';
import { vibrateTap } from '@/components/stage/soundscape';

interface ReceiptLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
}

function localTimeGrade(d: Date): 'dawn' | 'day' | 'dusk' | 'night' {
  const h = d.getHours();
  if (h >= 5 && h <= 7) return 'dawn';
  if (h >= 8 && h <= 16) return 'day';
  if (h >= 17 && h <= 20) return 'dusk';
  return 'night';
}

function measureReceipts(): ReceiptLine[] {
  const els = document.querySelectorAll<HTMLElement>('.ribbon, .readout, .wd-readout, .leg .mono, [data-receipt]');
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  const targetX = vw >= 860 ? vw * 0.68 : vw * 0.5;
  const targetY = document.querySelector('main.room') ? vh * 0.14 : vh * 0.42;
  const out: ReceiptLine[] = [];
  els.forEach((el) => {
    if (out.length >= 14) return;
    const r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 4 || r.bottom < 48 || r.top > vh - 24) return;
    const x1 = Math.min(vw - 12, Math.max(12, r.right - Math.min(18, r.width * 0.1)));
    const y1 = Math.min(vh - 12, Math.max(48, r.top + r.height * 0.5));
    const txt = (el.textContent ?? '').trim().slice(0, 26);
    out.push({ x1, y1, x2: targetX, y2: targetY, label: txt });
  });
  return out;
}

/**
 * Site-wide atmospheric controls (Phase 5 P1/P3):
 * - Local-time lighting grade (`<html data-time="dawn|day|dusk|night">`, client-only)
 * - 3D Stress-Test (`Shift+S` or `'stage:stress'` event)
 * - Receipts Layer (`R` or `'stage:receipts'` event) drawing links from sourced claims to stage
 */
export function StageControls() {
  const [receipts, setReceipts] = useState(false);
  const [lines, setLines] = useState<ReceiptLine[]>([]);
  const stressTimer = useRef<number[]>([]);

  // Local-time grade (client-only so SSR/CSR match cleanly)
  useEffect(() => {
    const syncTime = () => {
      document.documentElement.dataset.time = localTimeGrade(new Date());
    };
    syncTime();
    const id = window.setInterval(syncTime, 300000);
    return () => window.clearInterval(id);
  }, []);

  // Stress-test & Receipts events + keyboard shortcuts
  useEffect(() => {
    const clearStressTimers = () => {
      stressTimer.current.forEach((t) => window.clearTimeout(t));
      stressTimer.current.length = 0;
    };

    const runStress = () => {
      clearStressTimers();
      document.body.dataset.stress = '1';
      vibrateTap(25);
      if (!live.reduced && live.running) {
        live.stress = 1;
        setVerb('melt', 0.92);
        verb('splash', { x01: 0.5, strength: 1 });
      }
      stressTimer.current.push(window.setTimeout(() => {
        live.stress = 0;
        if (!live.reduced && live.running) {
          setVerb('melt', 0);
          verb('gather', { strength: 1 });
        }
      }, 1750));
      stressTimer.current.push(window.setTimeout(() => {
        delete document.body.dataset.stress;
      }, 2600));
    };

    const toggleReceipts = () => setReceipts((v) => !v);

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'S' && e.shiftKey) { e.preventDefault(); runStress(); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); toggleReceipts(); }
      else if (e.key === 'Escape') { setReceipts(false); }
    };

    window.addEventListener('stage:stress', runStress);
    window.addEventListener('stage:receipts', toggleReceipts);
    window.addEventListener('keydown', onKey);
    return () => {
      clearStressTimers();
      live.stress = 0;
      delete document.body.dataset.stress;
      delete document.body.dataset.receipts;
      window.removeEventListener('stage:stress', runStress);
      window.removeEventListener('stage:receipts', toggleReceipts);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!receipts) {
      delete document.body.dataset.receipts;
      return;
    }
    document.body.dataset.receipts = '1';
    const update = () => setLines(measureReceipts());
    const raf = requestAnimationFrame(update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [receipts]);

  if (!receipts) return null;

  return (
    <>
      <svg className="receipts-svg" aria-hidden="true">
        {lines.map((l, i) => (
          <g key={`${l.label}-${i}`}>
            <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
            <circle cx={l.x1} cy={l.y1} r={2.5} />
          </g>
        ))}
        {lines[0] && <circle cx={lines[0].x2} cy={lines[0].y2} r={4} className="anchor" />}
      </svg>
      <div className="receipts-pill mono" role="status" aria-live="polite">
        Receipts active · {lines.length} sourced figures linked · press <kbd>R</kbd> or <kbd>Esc</kbd> to close
      </div>
    </>
  );
}
