// Finishes a static export (`out/`) for an address with a folder in it, such as https://priyanshu-mishra.github.io/Portfolio.
// Next adds the folder to its own links and files. This adds it to paths written by hand: models, fonts, recordings, data.
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
if (!process.env.SITE_URL || !existsSync('out')) { console.error('Set SITE_URL and build first: SITE_URL=https://… npm run build:pages'); process.exit(1); }
const base = new URL(process.env.SITE_URL).pathname.replace(/\/$/, '');
const names = [...readdirSync('public'), 'llms.txt', 'icon.svg', 'apple-icon.png'].map((n) => n.replace(/\./g, '\\.')).join('|');
// (?<!children…) leaves a path alone where it is text on the page, not an address
const path = new RegExp(`(?<!children\\\\*":\\\\*)(["'\`(])/(${names})(?=[/"'\`)?#\\\\])`, 'g');
let changed = 0;
for (const f of readdirSync('out', { recursive: true })) {
  // share pictures are written without an extension, and a static host would send them as unknown data
  if (/(^|\/)opengraph-image[^/.]*$/.test(f)) { renameSync(join('out', f), join('out', `${f}.png`)); continue; }
  if (!/\.(html|js|css|txt|webmanifest)$/.test(f)) continue;
  const was = readFileSync(join('out', f), 'utf8');
  let now = was.replace(/(\/opengraph-image(?:-[a-z0-9]+)?)(?=[?"\\])/g, '$1.png');
  if (base) now = now.replace(path, `$1${base}/$2`);
  if (base && f.endsWith('.webmanifest')) now = now.replace('"start_url":"/"', `"start_url":"${base}/"`);
  if (now !== was) { writeFileSync(join('out', f), now); changed++; }
}
writeFileSync('out/.nojekyll', ''); // GitHub Pages would otherwise skip _next
console.log(`${changed} files point at ${base || '/'}`);
