'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Native <dialog> player for the auto-generated 30 s site trailer (/trailer.mp4).
 * Zero video bytes are fetched until the visitor opens the modal.
 */
export function TrailerModal() {
  const ref = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);

  const show = useCallback(() => {
    const d = ref.current;
    if (!d || d.open) return;
    setOpen(true);
    d.showModal();
  }, []);

  const hide = useCallback(() => {
    videoRef.current?.pause();
    ref.current?.close();
  }, []);

  useEffect(() => {
    window.addEventListener('stage:trailer', show);
    return () => window.removeEventListener('stage:trailer', show);
  }, [show]);

  return (
    <dialog
      ref={ref}
      className="trailer-dialog"
      aria-label="30-second site film"
      onClose={() => {
        videoRef.current?.pause();
        setOpen(false);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) hide();
      }}
    >
      <div className="trailer-head mono">
        <span>A 30-second film of this site, no sound</span>
        <button type="button" className="linkish" onClick={hide} aria-label="Close site film">
          Close
        </button>
      </div>
      {open && (
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          poster="/trailer-poster.jpg"
          src="/trailer.mp4"
        />
      )}
      <div className="trailer-foot mono">
        <span>Auto-generated at build time with Playwright and ffmpeg · 1280 × 720</span>
        <a href={`${process.env.NEXT_PUBLIC_BASE}/trailer.mp4`} download>Download MP4</a>
      </div>
    </dialog>
  );
}
