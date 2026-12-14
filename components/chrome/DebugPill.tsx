'use client';

import { useEffect, useRef, useState } from 'react';
import { live } from '@/components/stage/bridge';
import { DEBUG_TOGGLE } from '@/lib/prefs';

const f = (n: number, d = 2) => n.toFixed(d);

/** Stage telemetry, toggled by typing "debug" or "shader" in the palette. Updated 4 times a second, outside React. */
export function DebugPill() {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLOutputElement>(null);

  useEffect(() => {
    const toggle = () => setOn((v) => !v);
    window.addEventListener(DEBUG_TOGGLE, toggle);
    return () => window.removeEventListener(DEBUG_TOGGLE, toggle);
  }, []);

  useEffect(() => {
    live.debug.on = on;
    if (!on) return;
    const write = () => {
      const el = ref.current;
      if (!el) return;
      const D = live.debug;
      el.textContent = live.running
        ? `${f(D.fps, 0)} fps · ${live.engine} · tier ${live.tier} · ${D.particles.toLocaleString('en-GB')} particles · uP ${f(live.p)} · focus ${f(D.focus)} · cam ${f(D.cx)} ${f(D.cy)} ${f(D.cz)}`
        : 'WebGL off · type and colour only';
    };
    write();
    const id = window.setInterval(write, 250);
    return () => { window.clearInterval(id); live.debug.on = false; };
  }, [on]);

  if (!on) return null;
  return <output ref={ref} className="debugpill mono" aria-label="Stage telemetry" />;
}
