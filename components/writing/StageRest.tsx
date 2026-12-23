'use client';
import { useEffect } from 'react';
import { live } from '@/components/stage/bridge';

/** The writing pages hide the particle stage, so it should not keep drawing behind them. */
export function StageRest() {
  useEffect(() => { live.hold = true; return () => { live.hold = false; }; }, []);
  return null;
}
