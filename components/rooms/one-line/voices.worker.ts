/** Renders notes away from the page, the most urgent first. A new list replaces the old one. */
import { render } from './voices';

const port = self as unknown as { postMessage(m: unknown, t: Transferable[]): void; onmessage: (e: MessageEvent<string[]>) => void };
let queue: string[] = [], busy = false;
const next = () => {
  const key = queue.shift();
  if (!key) { busy = false; return; }
  const { ch } = render(key);
  port.postMessage({ key, ch }, ch.map((c) => c.buffer as ArrayBuffer));
  setTimeout(next, 0);
};
port.onmessage = (e) => { queue = e.data; if (!busy) { busy = true; next(); } };
