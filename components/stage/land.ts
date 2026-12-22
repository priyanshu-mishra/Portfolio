import { LAND_MASK_B64 } from './land-mask';

/** One-degree land lookup. No three.js here: the forms worker imports it. */
let mask: Uint8Array | null = null;
export function isLand(lat: number, lon: number) {
  mask ??= Uint8Array.from(atob(LAND_MASK_B64), (c) => c.charCodeAt(0));
  const j = Math.min(179, Math.max(0, Math.floor(90 - lat)));
  const i = ((Math.floor(lon + 180) % 360) + 360) % 360;
  const k = j * 360 + i;
  return (mask[k >> 3] >> (k & 7)) & 1;
}
