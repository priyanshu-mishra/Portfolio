'use client';

import { useEffect, useRef, useState } from 'react';
import { live, setVerb, verb } from '@/components/stage/bridge';
import { vibrateTap } from '@/components/stage/soundscape';

function localTimeGrade(d: Date): 'dawn' | 'day' | 'dusk' | 'night' {
  const h = d.getHours();
  if (h >= 5 && h <= 7) return 'dawn';
  if (h >= 8 && h <= 16) return 'day';
  if (h >= 17 && h <= 20) return 'dusk';
  return 'night';
}

/**
 * Site-wide atmospheric controls (Phase 5 P1/P3):
 * - Local-time lighting grade (`<html data-time="dawn|day|dusk|night">`, client-only)
 * - 3D Stress-Test (`Shift+S` or `'stage:stress'` event)
 * - Receipts Layer (`Shift+R` or `'stage:receipts'` event) marking the figures that come from a source
 */
export function StageControls() {
  const [receipts, setReceipts] = useState(false);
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
      else if (e.key === 'R' && e.shiftKey) { e.preventDefault(); toggleReceipts(); }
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
  }, [receipts]);

  if (!receipts) return null;

  return (
    <div className="receipts-pill" role="status">
      The outlined figures come from published data, a repository or my own record. Press <kbd>Esc</kbd> to close.
    </div>
  );
}
