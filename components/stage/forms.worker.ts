/** Builds particle forms off the main thread. */
import { buildForm, type FormId } from './forms';

let perm: Uint32Array | null = null;
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);
self.onmessage = async (e: MessageEvent<{ perm?: Uint32Array; id?: FormId }>) => {
  if (e.data.perm) perm = e.data.perm;
  const { id } = e.data;
  if (!id || !perm) return;
  try { const { data, out } = await buildForm(id, perm.length, perm); post({ id, data, out }, out ? [data.buffer, out.buffer] : [data.buffer]); } catch (err) { post({ id, error: String(err) }); }
};
