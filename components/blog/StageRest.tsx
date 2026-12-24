'use client';
import { useEffect } from 'react';
import { live } from '@/components/stage/bridge';

/** The blog list hides the particle stage, so it should not keep drawing behind it. */
export function StageRest() {
  useEffect(() => { live.hold = true; return () => { live.hold = false; }; }, []);
  return null;
}
