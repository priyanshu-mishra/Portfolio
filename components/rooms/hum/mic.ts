/** The microphone, only while it is wanted. The sound stays in memory, is turned into notes and then dropped. */
import { down, FRAME, HOP, RATE, yin } from './pitch';

const TAP = `registerProcessor('hum-tap', class extends AudioWorkletProcessor { process(inputs) { const c = inputs[0][0]; if (c) this.port.postMessage(c.slice()); return true; } });`;

export const WHY = {
  insecure: 'This page is not on a secure connection, so the browser will not open a microphone here. You can type the tune on the keys instead.',
  denied: 'The microphone was not allowed. That is fine: you can allow it from the address bar and try again, or type the tune on the keys.',
  none: 'I could not find a microphone on this device. The keys below work just as well.',
  other: 'The microphone would not start. Another app may be using it. You can try again, or type the tune on the keys.',
  quiet: 'I did not catch a tune. Try a little closer to the microphone, on an open sound like “la”, one note at a time.',
};

export interface Heard { samples: Float32Array; sr: number }
/** `frame` gets the live pitch about thirty times a second; `over` is called once, with everything heard. */
export async function listen(frame: (midi: number | null, t: number) => void, over: (h: Heard) => void) {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error(WHY.insecure);
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
  catch (e) { const n = (e as Error).name; throw new Error(n === 'NotAllowedError' || n === 'SecurityError' ? WHY.denied : n === 'NotFoundError' || n === 'OverconstrainedError' ? WHY.none : WHY.other); }
  const ctx = new AudioContext(), url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
  const shut = () => { stream.getTracks().forEach((t) => t.stop()); if (ctx.state !== 'closed') void ctx.close(); };
  let node: AudioWorkletNode;
  try {
    await ctx.audioWorklet.addModule(url); await ctx.resume();
    node = new AudioWorkletNode(ctx, 'hum-tap', { numberOfOutputs: 0 });
    ctx.createMediaStreamSource(stream).connect(node);
  } catch { shut(); throw new Error(WHY.other); } finally { URL.revokeObjectURL(url); }

  const chunks: Float32Array[] = []; let have = 0, seen = 0, notes = 0, quiet = 0, done = false, peak = 0.02;
  const need = Math.ceil((FRAME + HOP) * (ctx.sampleRate / RATE));
  const finish = () => {
    if (done) return; done = true; node.port.onmessage = null; shut();
    const samples = new Float32Array(have); let at = 0; for (const c of chunks) { samples.set(c, at); at += c.length; }
    over({ samples, sr: ctx.sampleRate });
  };
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    chunks.push(e.data); have += e.data.length;
    if (have - seen < ctx.sampleRate / 30 || have < need) return;
    const dt = (have - seen) / ctx.sampleRate; seen = have;
    const tail = new Float32Array(need); let at = need; for (let i = chunks.length - 1; at > 0 && i >= 0; i--) { const c = chunks[i].subarray(Math.max(0, chunks[i].length - at)); at -= c.length; tail.set(c, at); }
    const f = yin(down(tail, ctx.sampleRate)); peak = Math.max(peak, f.rms);
    const sung = f.midi !== null && f.rms > peak * 0.12;
    frame(sung ? f.midi : null, have / ctx.sampleRate);
    notes += sung ? dt : 0; quiet = sung ? 0 : quiet + dt;
    if ((notes > 0.4 && quiet > 1.6) || have / ctx.sampleRate >= 20) finish();
  };
  return { stop: finish, cancel: () => { done = true; node.port.onmessage = null; shut(); } };
}
