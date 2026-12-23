/**
 * Decides which form each section holds, and gets it built in a worker. The section keeps its current
 * shape until the new one is ready, so a slow network never leaves a hole.
 */
import type { Body, FormSlot } from './body';
import type { FormId } from './forms';

export function createFormLoader(body: Body) {
  const want = new Map<FormSlot, FormId | null>(), pending = new Set<FormId>(), waiting = new Map<FormId, (() => void)[]>();
  let worker: Worker | null = null, dead = false;
  const settle = (id: FormId) => { pending.delete(id); waiting.get(id)?.forEach((f) => f()); waiting.delete(id); };
  function got(id: FormId, data: Float32Array, out?: Float32Array) {
    if (dead) return;
    if (out) body.setOut?.(out);
    ready.set(id, data);
    want.forEach((w, slot) => { if (w === id) put(slot, id); });
    settle(id);
  }
  /** Built but not yet uploaded; the texture keeps its own copy once a section shows it. */
  const ready = new Map<FormId, Float32Array>();
  const local = (id: FormId) => { void import('./forms').then((m) => m.buildForm(id, body.capacity, body.perm!)).then((d) => got(id, d.data, d.out), () => settle(id)); };
  if (body.perm) {
    try {
      worker = new Worker(new URL('./forms.worker.ts', import.meta.url), { type: 'module' });
      worker.postMessage({ perm: body.perm });
      worker.onmessage = (e: MessageEvent<{ id: FormId; data?: Float32Array; out?: Float32Array }>) => { if (e.data.data) got(e.data.id, e.data.data, e.data.out); else settle(e.data.id); };
      worker.onerror = () => { worker?.terminate(); worker = null; [...pending].forEach(local); };
    } catch { worker = null; }
  }
  const instant = new Map<FormSlot, boolean>();
  const put = (slot: FormSlot, id: FormId | null) => { const ok = body.setForm!(slot, id, id ? ready.get(id) ?? null : null, instant.get(slot) ?? false); if (ok && id) ready.delete(id); return ok; };
  function load(id: FormId) {
    if (!body.setForm || pending.has(id)) return;
    pending.add(id);
    if (worker) worker.postMessage({ id }); else local(id);
  }
  return {
    /** Show `id` in a section, now or as soon as it is built. */
    show(slot: FormSlot, id: FormId | null, now = false) {
      if (!body.setForm || want.get(slot) === id) return;
      want.set(slot, id); instant.set(slot, now);
      if (!put(slot, id) && id) load(id);
    },
    /** Build ahead of time. */
    warm(id: FormId) { if (body.setForm && !ready.has(id)) load(id); },
    whenReady(id: FormId) { return new Promise<void>((res) => { if (!pending.has(id)) res(); else waiting.set(id, [...(waiting.get(id) ?? []), res]); }); },
    dispose() { dead = true; worker?.terminate(); },
  };
}
