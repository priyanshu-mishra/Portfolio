/**
 * Session preferences set from the palette. Client only.
 * Reduced motion: the palette can override the OS setting for the session, in both directions.
 * The override lives on <html data-motion="reduce|full"> so CSS can follow it too.
 */
import { live, type WorkPaletteId } from '@/components/stage/bridge';

export const MOTION_CHANGE = 'motion:change';
export const DEBUG_TOGGLE = 'debug:toggle';
export const SOUND_CHANGE = 'sound:change';
const MQ = '(prefers-reduced-motion: reduce)';

const store = {
  get(k: string) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
};

export function reducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const o = document.documentElement.dataset.motion;
  if (o === 'reduce') return true;
  if (o === 'full') return false;
  return window.matchMedia(MQ).matches;
}

export function soundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return live.soundEnabled || store.get('sound') === 'on';
}

export function toggleSound(): boolean {
  const next = !soundEnabled();
  live.soundEnabled = next;
  store.set('sound', next ? 'on' : 'off');
  window.dispatchEvent(new Event(SOUND_CHANGE));
  return next;
}

export function toggleReducedMotion() {
  const next = reducedMotion() ? 'full' : 'reduce';
  document.documentElement.dataset.motion = next;
  store.set('motion', next);
  live.reduced = next === 'reduce';
  window.dispatchEvent(new Event(MOTION_CHANGE));
  return next === 'reduce';
}

export function setWorkPalette(p: WorkPaletteId) {
  live.palette = p;
  if (p === 'apex') delete document.body.dataset.palette; else document.body.dataset.palette = p;
  store.set('palette', p);
}

export const toggleDebug = () => window.dispatchEvent(new Event(DEBUG_TOGGLE));

/** Re-applies this session's choices after a reload. */
export function applyStoredPrefs() {
  const m = store.get('motion');
  if (m === 'reduce' || m === 'full') document.documentElement.dataset.motion = m;
  live.reduced = reducedMotion();
  const p = store.get('palette');
  if (p === 'ember') setWorkPalette('ember');
  const s = store.get('sound');
  live.soundEnabled = s === 'on';
}
