'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { setMode } from './bridge';

type Status = 'idle' | 'ready' | 'fallback';

// Safari has no requestIdleCallback; fall back to a short timeout.
const hasIdle = () => typeof window.requestIdleCallback === 'function';
function whenIdle(cb: () => void): number {
  return hasIdle() ? window.requestIdleCallback(cb, { timeout: 2500 }) : (globalThis.setTimeout(cb, 300) as unknown as number);
}
function cancelIdle(handle: number) {
  if (hasIdle()) window.cancelIdleCallback(handle); else globalThis.clearTimeout(handle);
}

function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/**
 * The persistent canvas. Mounted once in app/layout.tsx and never unmounted on navigation.
 * Renders nothing on the server and on the first client render; the three.js chunk is imported
 * after idle, and only when WebGL2 is available.
 */
export function Stage() {
  const [status, setStatus] = useState<Status>('idle');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // after idle: check for WebGL2, then mount the canvas. The opening sequence is waiting on the
  // stage, so it starts right away then (and without WebGL2 the overlay falls back on its own timer).
  useEffect(() => {
    const check = () => { if (hasWebGL2()) setStatus('ready'); };
    if (document.querySelector('.intro[data-play]:not([data-done])')) {
      const t = globalThis.setTimeout(check, 0);
      return () => globalThis.clearTimeout(t);
    }
    const handle = whenIdle(check);
    return () => cancelIdle(handle);
  }, []);

  useEffect(() => {
    const mode = setMode(pathname);
    canvasRef.current?.classList.toggle('room', mode === 'room');
  }, [pathname, status]);

  useEffect(() => {
    if (status !== 'ready' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    let stop: (() => void) | undefined;
    let cancelled = false;
    import('./engine').then(({ startStage }) => {
      if (cancelled) return;
      try {
        stop = startStage(canvas, labelsRef.current, { onFallback: () => setStatus('fallback') });
        canvas.classList.add('on');
      } catch {
        setStatus('fallback');
      }
    }, () => setStatus('fallback'));
    return () => { cancelled = true; stop?.(); };
  }, [status]);

  if (status !== 'ready') return null;
  return (
    <>
      <canvas ref={canvasRef} className="stage" aria-hidden="true" />
      <div ref={labelsRef} className="poles" aria-hidden="true" />
    </>
  );
}
