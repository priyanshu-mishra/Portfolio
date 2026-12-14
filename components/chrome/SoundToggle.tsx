'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { SOUND_CHANGE, soundEnabled, toggleSound } from '@/lib/prefs';
import { mountSoundscape } from '@/components/stage/soundscape';

const subscribe = (cb: () => void) => {
  window.addEventListener(SOUND_CHANGE, cb);
  return () => window.removeEventListener(SOUND_CHANGE, cb);
};

export function SoundToggle() {
  const on = useSyncExternalStore(subscribe, soundEnabled, () => false);

  useEffect(() => mountSoundscape(), []);

  return (
    <button
      type="button"
      className="kbd sound-toggle"
      aria-pressed={on}
      aria-label={on ? 'Mute stage soundscape' : 'Enable stage soundscape'}
      onClick={() => { toggleSound(); }}
    >
      Sound {on ? 'on' : 'off'}
    </button>
  );
}
