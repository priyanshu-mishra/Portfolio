import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Images dropped into public/photos, read at build time, sorted by file name. */
export function listPhotos(): string[] {
  const dir = join(process.cwd(), 'public', 'photos');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort().map((f) => `/photos/${f}`);
}
