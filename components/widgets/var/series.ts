'use client';

/**
 * Loader for Aegis's published VaR series (public/data/aegis-var.json, written by scripts/snapshot-var.mjs).
 * Fetched once per page load, and only when a widget that needs it mounts: the file is never imported statically,
 * because mdxComponents puts these widgets into every MDX route's client graph.
 */
import { useSyncExternalStore } from 'react';
import { splashAt } from '@/components/stage/bridge';
import { reducedMotion } from '@/lib/prefs';

export const METHODS = ['split', 'rolling', 'aci', 'dtaci', 'gaussian', 'hist', 'garch', 'gjr', 'fhs'] as const;
export type Method = (typeof METHODS)[number];
export type Level = 99 | 95;

export const METHOD_LABEL: Record<Method, string> = {
  split: 'Split conformal',
  rolling: 'Rolling conformal',
  aci: 'Adaptive conformal (ACI)',
  dtaci: 'DtACI',
  gaussian: 'RiskMetrics',
  hist: 'Historical simulation',
  garch: 'GARCH(1,1)-t',
  gjr: 'GJR-GARCH-t',
  fhs: 'Filtered historical simulation',
};

export interface VarSeries {
  source: string;
  license: string;
  /** ISO timestamp of the Aegis export. */
  exported: string;
  gitSha: string;
  /** Forecast dates; row i's return is realised on the next trading day. */
  dates: string[];
  /** Next-day portfolio return, as a fraction. */
  r: Float64Array;
  levels: Record<Level, { var: Record<Method, Float64Array>; breach: Record<Method, Uint8Array> }>;
}

interface Raw {
  source: string; license: string; exported: string; git_sha: string; scale: number; dates: string[]; r: number[];
  levels: Record<'99' | '95', { var: Record<Method, number[]>; breach: Record<Method, string> }>;
}

function decode(j: Raw): VarSeries {
  const s = j.scale;
  const lv = (k: '99' | '95') => ({
    var: Object.fromEntries(METHODS.map((m) => [m, Float64Array.from(j.levels[k].var[m], (v) => v / s)])) as Record<Method, Float64Array>,
    breach: Object.fromEntries(METHODS.map((m) => [m, Uint8Array.from(j.levels[k].breach[m], (c) => (c === '1' ? 1 : 0))])) as Record<Method, Uint8Array>,
  });
  return {
    source: j.source, license: j.license, exported: j.exported, gitSha: j.git_sha, dates: j.dates,
    r: Float64Array.from(j.r, (v) => v / s), levels: { 99: lv('99'), 95: lv('95') },
  };
}

export type SeriesState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: VarSeries };

const LOADING: SeriesState = { status: 'loading' };
let state: SeriesState = LOADING;
let promise: Promise<void> | null = null;
const subs = new Set<() => void>();

function load() {
  promise ??= fetch('/data/aegis-var.json')
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Raw>; })
    .then((j) => { state = { status: 'ready', data: decode(j) }; })
    .catch(() => { state = { status: 'error' }; promise = null; })
    .finally(() => { subs.forEach((f) => f()); });
}

function subscribe(fn: () => void) {
  subs.add(fn);
  load();
  return () => { subs.delete(fn); };
}

/** The series, or a loading/error state. Server render and first paint are 'loading'. */
export function useVarSeries(): SeriesState {
  return useSyncExternalStore(subscribe, () => state, () => LOADING);
}

/** Row range [start, end) for a window choice. */
export function windowRange(dates: string[], w: string): [number, number] {
  if (w === 'all') return [0, dates.length];
  let s = 0;
  while (s < dates.length && !dates[s].startsWith(w)) s++;
  let e = s;
  while (e < dates.length && dates[e].startsWith(w)) e++;
  return s < dates.length ? [s, e] : [0, dates.length];
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const DAY_SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const fmtDay = (d: string) => DAY.format(new Date(`${d}T00:00:00Z`));
export const fmtDayShort = (d: string) => DAY_SHORT.format(new Date(`${d}T00:00:00Z`));
/** Signed percentage with a true minus. */
export const pct = (v: number, d = 2) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(d)}%`;
/** A p-value as people read it. */
export const fmtP = (p: number) => (p < 0.0001 ? '< 0.0001' : p.toFixed(4));
/** Integers with thousands separators. */
export const fmtInt = (v: number) => v.toLocaleString('en-GB');
/** Plain number with a true minus. */
export const num = (v: number, d: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;

/**
 * Splash on the stage strip at each x (0..1) in turn, at least 600 ms apart (one ripple runs at a time).
 * A newer call replaces whatever is still queued. Nothing under reduced motion.
 */
let lastSplash = -Infinity;
let queue: number[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
function drain() {
  timer = null;
  if (!queue.length) return;
  const wait = lastSplash + 600 - performance.now();
  if (wait > 0) { timer = setTimeout(drain, wait); return; }
  const x = queue.shift()!;
  if (reducedMotion()) { queue = []; return; }
  lastSplash = performance.now();
  splashAt(x);
  if (queue.length) timer = setTimeout(drain, 600);
}
export function splash(...xs: number[]) {
  if (reducedMotion()) return;
  queue = xs;
  if (timer) clearTimeout(timer);
  drain();
}
