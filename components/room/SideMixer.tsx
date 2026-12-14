'use client';

import { useEffect, useRef, useState } from 'react';
import { setSideFocus } from '@/components/stage/bridge';

type Player = {
  start(): Promise<void>;
  stop(): void;
  setBand(b: 'bass' | 'mid' | 'high', on: boolean): void;
  close(): void;
};

const FOCUSES = [
  { id: 'all', label: 'All sets' },
  { id: 'music', label: 'Music petals' },
  { id: 'bjj', label: 'Jiu-jitsu orbits' },
  { id: 'teaching', label: '30-node cohort' },
  { id: 'photography', label: 'Darkroom' },
] as const;

export function SideMixer({ src, compact = false }: { src: string; compact?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [focus, setFocus] = useState<'all' | 'music' | 'bjj' | 'teaching' | 'photography'>('all');
  const [bands, setBands] = useState({ bass: true, mid: true, high: true });
  const player = useRef<Player | null>(null);

  useEffect(() => () => { player.current?.close(); }, []);

  async function togglePlay() {
    if (playing) { player.current?.stop(); setPlaying(false); return; }
    if (!player.current) {
      const { createAudio } = await import('@/components/stage/audio');
      player.current = createAudio(src);
      player.current.setBand('bass', bands.bass);
      player.current.setBand('mid', bands.mid);
      player.current.setBand('high', bands.high);
    }
    try { await player.current.start(); setPlaying(true); }
    catch { player.current.stop(); setPlaying(false); }
  }

  function toggleBand(b: 'bass' | 'mid' | 'high') {
    const next = !bands[b];
    setBands((prev) => ({ ...prev, [b]: next }));
    player.current?.setBand(b, next);
  }

  function pickFocus(id: typeof focus) {
    setFocus(id);
    setSideFocus(id);
  }

  return (
    <div className="work-deck compact" aria-label="Side stage and synth mixer">
      <div className="wd-head">
        <span className="mono wd-title">{src ? 'Track mixer' : 'Placeholder 3-band synth · real stems pending'}</span>
      </div>
      <div className="wd-bar">
        <button type="button" className="btn wd-hold" aria-pressed={playing} onClick={togglePlay}>
          {playing ? 'Stop synth' : src ? 'Play track' : 'Play placeholder tone'}
        </button>
        {(['bass', 'mid', 'high'] as const).map((b) => (
          <button key={b} type="button" className="thread" aria-pressed={bands[b]} onClick={() => toggleBand(b)}>
            {b === 'bass' ? 'Bass' : b === 'mid' ? 'Mids' : 'Highs'} {bands[b] ? 'on' : 'muted'}
          </button>
        ))}
      </div>
      {!compact && (
        <div className="wd-bar" style={{ marginTop: 10 }} role="group" aria-label="3D Side focus">
          {FOCUSES.map((f) => (
            <button key={f.id} type="button" className="thread" aria-pressed={focus === f.id} onClick={() => pickFocus(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
