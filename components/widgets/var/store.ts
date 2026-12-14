'use client';

/**
 * The reader's choices, shared by every VaR widget on the page: pick RiskMetrics in one and the next widget
 * already shows RiskMetrics. Per page view only; nothing is stored.
 */
import { useSyncExternalStore } from 'react';
import type { Level, Method } from './series';

export const WINDOWS = ['all', '2020', '2021', '2022', '2023', '2024', '2025', '2026'] as const;
export type VarWindow = (typeof WINDOWS)[number];

export interface VarChoice { method: Method; level: Level; window: VarWindow }

const INITIAL: VarChoice = { method: 'aci', level: 99, window: 'all' };
let choice: VarChoice = INITIAL;
const subs = new Set<() => void>();

const subscribe = (fn: () => void) => { subs.add(fn); return () => { subs.delete(fn); }; };

export function setChoice(patch: Partial<VarChoice>) {
  const next = { ...choice, ...patch };
  if (next.method === choice.method && next.level === choice.level && next.window === choice.window) return;
  choice = next;
  subs.forEach((f) => f());
}

export function useVarChoice(): VarChoice {
  return useSyncExternalStore(subscribe, () => choice, () => INITIAL);
}

export const windowLabel = (w: VarWindow) => (w === 'all' ? '2020–26' : w);
