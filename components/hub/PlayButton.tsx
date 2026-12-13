'use client';

import { useEffect, useRef, useState } from 'react';

type Player = { start(): Promise<void>; stop(): void; close(): void };

/** Plays /public/audio when a file was present at build time, otherwise the generated placeholder. */
export function PlayButton({ src }: { src: string }) {
  const [on, setOn] = useState(false);
  const player = useRef<Player | null>(null);
  useEffect(() => () => player.current?.close(), []);

  const toggle = async () => {
    if (on) { player.current?.stop(); setOn(false); return; }
    if (!player.current) {
      const { createAudio } = await import('@/components/stage/audio');
      player.current = createAudio(src);
    }
    try { await player.current.start(); setOn(true); } catch { player.current.stop(); setOn(false); }
  };

  const idle = src ? 'Play' : 'Play a tone';
  return (
    <button type="button" className="btn" aria-pressed={on} onClick={toggle}>
      {on ? 'Stop' : idle}
    </button>
  );
}
