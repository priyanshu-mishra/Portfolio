// Turns each side quest into its own small Vite app, ready for its own repository.
//   node scripts/export-rooms.mjs <outDir> [slug ...] [--force]
// A repository marked `own` in rooms-info.mjs has moved on by itself and is skipped unless --force is given.
// The code in components/rooms/<slug> is copied as it is; only the site's two shared imports are replaced.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { INFO } from './rooms-info.mjs';

const root = new URL('..', import.meta.url).pathname, args = process.argv.slice(2), force = args.includes('--force'), [out, ...only] = args.filter((a) => a !== '--force');
const OWNER = 'https://github.com/priyanshu-mishra', PAGES = 'https://priyanshu-mishra.github.io', today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
if (!out) { console.error('usage: node scripts/export-rooms.mjs <outDir> [slug ...]'); process.exit(1); }
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')), ver = (n) => pkg.dependencies[n] ?? pkg.devDependencies[n];
const ROOMS = [...readFileSync(join(root, 'content/rooms.ts'), 'utf8').matchAll(/\{ slug: '([^']+)', title: '([^']+)', kind: '([^']+)', line: '([^']+)', paper: '([^']+)', ink: '([^']+)', acc: '([^']+)'/g)]
  .map(([, slug, title, kind, line, paper, ink, acc]) => ({ slug, title, kind, line, paper, ink, acc }));

const PREFS = `/** Reduced motion and sound, remembered for the visit. */
export const MOTION_CHANGE = 'motion:change', SOUND_CHANGE = 'sound:change';
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => window.dispatchEvent(new Event(MOTION_CHANGE)));
let sound = false;
export const soundEnabled = () => sound;
export const toggleSound = () => { sound = !sound; window.dispatchEvent(new Event(SOUND_CHANGE)); return sound; };
`;
const BASE = (r) => `*, *::before, *::after { box-sizing: border-box; }
:root { --paper: ${r.paper}; --ink: ${r.ink}; --room-acc: ${r.acc}; --bg: var(--paper); --fg: var(--ink); --dim: color-mix(in srgb, var(--ink) 70%, transparent); --line: color-mix(in srgb, var(--ink) 24%, transparent); --acc: var(--room-acc);
  --ease: cubic-bezier(.22, 1, .36, 1); --sans: system-ui, sans-serif; --serif: Georgia, serif; --mono: ui-monospace, monospace; --wide: var(--sans); }
body { margin: 0; background: var(--paper); color: var(--ink); font: 400 17px/1.55 var(--sans); -webkit-font-smoothing: antialiased; }
button, input, select, textarea { font: inherit; } h1, h2, h3 { margin: 0; font-weight: 400; } a { color: inherit; }
:focus-visible { outline: 2px solid var(--room-acc); outline-offset: 3px; }
.room-nav { position: fixed; z-index: 40; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: baseline; padding: 14px clamp(16px, 2.4vw, 32px); font: 400 15px/1.4 var(--room-font, var(--sans)); pointer-events: none; }
.room-nav a { pointer-events: auto; color: var(--nav-ink, var(--ink)); text-decoration: none; padding: 6px 0; border-bottom: 1px solid transparent; }
.room-nav a:hover, .room-nav a:focus-visible { border-color: currentColor; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.side-quest { min-height: 100dvh; background: var(--paper); color: var(--ink); position: relative; }
`;

/** next/font calls become a stylesheet link plus the same { className, variable, style } object. */
function fonts(src) {
  const names = src.match(/import \{ ([^}]+) \} from 'next\/font\/google'/)?.[1].split(', ') ?? [];
  const url = names.map((n) => {
    const o = src.match(new RegExp(`= ${n}\\((\\{.*?\\})\\);`))?.[1] ?? '{}', opt = Function(`return ${o}`)();
    const ital = [opt.style ?? []].flat().includes('italic'), axes = {};
    for (const a of opt.axes ?? []) axes[a] = AXES[n]?.[a];
    const w = opt.weight ? [opt.weight].flat() : [AXES[n]?.wght ?? '400'];
    const tags = [...(ital ? ['ital'] : []), ...Object.keys(axes).concat('wght')].sort((a, b) => (a.toLowerCase() === a) === (b.toLowerCase() === b) ? (a < b ? -1 : 1) : a.toLowerCase() === a ? -1 : 1);
    const tuples = (ital ? ['0', '1'] : ['']).flatMap((i) => w.map((x) => tags.map((t) => t === 'ital' ? i : t === 'wght' ? x : axes[t]).join(',')));
    return `family=${n.replaceAll('_', '+')}:${tags.join(',')}@${tuples.join(';')}`;
  }).join('&');
  const code = `/** The same shape next/font returns, backed by the stylesheet linked in index.html. */
type Options = { variable?: string; [k: string]: unknown };
const face = (name: string) => (o: Options) => {
  const id = name.replaceAll(' ', '-').toLowerCase(), css = \`"\${name}", system-ui, sans-serif\`, el = document.createElement('style');
  el.textContent = \`.f-\${id}{font-family:\${css}}\${o.variable ? \`.v-\${id}{\${o.variable}:\${css}}\` : ''}\`; document.head.append(el);
  return { className: \`f-\${id}\`, variable: \`v-\${id}\`, style: { fontFamily: css } };
};
${names.map((n) => `export const ${n} = face('${n.replaceAll('_', ' ')}');`).join('\n')}
`;
  return { url: `https://fonts.googleapis.com/css2?${url}&display=swap`, code, names: names.map((n) => n.replaceAll('_', ' ')) };
}
// variable axes and weight ranges, as Google Fonts serves them
const AXES = {
  Bricolage_Grotesque: { wght: '200..800', wdth: '75..100', opsz: '12..96' }, Fredoka: { wght: '300..700' }, Spline_Sans_Mono: { wght: '300..700' }, Anybody: { wght: '100..900', wdth: '50..150' },
  Fraunces: { wght: '100..900', SOFT: '0..100', opsz: '9..144' }, Recursive: { wght: '300..1000', CASL: '0..1' }, Climate_Crisis: { YEAR: '1979..2050' }, Roboto_Flex: { wght: '100..1000', wdth: '25..151', opsz: '8..144' },
  Hanken_Grotesk: { wght: '100..900' }, Figtree: { wght: '300..900' }, STIX_Two_Text: { wght: '400..700' }, Sofia_Sans_Extra_Condensed: { wght: '1..1000' }, Azeret_Mono: { wght: '100..900' }, Overpass: { wght: '100..900' }, Archivo: { wght: '100..900', wdth: '62..125' },
};

const PAGES_YML = `name: Publish
on:
  push: { branches: [main] }
  workflow_dispatch:
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  publish:
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: '\${{ steps.deploy.outputs.page_url }}' }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm test
      - run: npm run build
      - run: cp docs/screenshot.jpg dist/share.jpg
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
      - id: deploy
        uses: actions/deploy-pages@v4
`;
const LOG_HEAD = `# Log

What changed, why, and how it was checked. Newest first. Add an entry at every stage of work, before you commit.

Copy this for a new entry:

    ## <date>: <what changed, in a few words>

    What: the change, and the files it touched.
    Why: the reason, or the request it answers.
    Checked: what you ran and what you looked at. Say what you did not check.
    Next: anything left open.
`;
/** What a file is for, taken from the comment at its top, so the map never drifts from the code. */
const purpose = (text) => { const m = text.match(/^\s*(?:\/\/[^\n]*\n\s*)?\/\*\*([\s\S]*?)\*\//); if (!m) return ''; const t = m[1].replace(/\s*\n\s*\*?\s*/g, ' ').trim(); return (t.match(/^.*?\.(?=\s|$)/)?.[0] ?? t).replaceAll('|', '/'); };
function agents(r, info, dir) {
  const at = join(dir, 'src/room'), known = { 'Room.tsx': 'The page: React state, controls and text.', 'check.mts': 'The checks behind `npm test`.' };
  const files = readdirSync(at).filter((f) => /\.(tsx?|mts|css)$/.test(f)).map((f) => `| \`src/room/${f}\` | ${known[f] ?? (f.endsWith('.css') ? 'The look.' : purpose(readFileSync(join(at, f), 'utf8')) || 'See the code.')} |`);
  return `# Instructions for coding agents

${r.title}: ${r.line} For any agent (Claude, Gemini, Codex or other) or person picking this up.

- Live: ${PAGES}/${info.repo}/
- Start by reading this file, then the newest entries in \`LOG.md\`.
- At every stage of work, add an entry to \`LOG.md\` before you commit. That file is how the next agent knows where things stand.

## Which copy is the real one

${info.own ? `This repository. ${r.title} is being developed here as a project of its own. The portfolio holds an earlier copy in \`components/rooms/${r.slug}\`, and its export script skips this repository, so nothing here gets overwritten. To bring a new version into the portfolio, copy \`src/room\` over that folder, but keep the portfolio's own \`check.mts\`.` : `The portfolio. The code in \`src/room\` is written in \`components/rooms/${r.slug}\` of the portfolio repository and copied here by its \`scripts/export-rooms.mjs\`. If you change \`src/room\` here, make the same change there, or the next export will undo it. If that folder is not on GitHub yet, ask the owner for it. To develop this on its own instead, set \`own: true\` for it in the portfolio's \`scripts/rooms-info.mjs\` and say so in \`LOG.md\`.`}

## Commands

\`\`\`bash
npm install
npm run dev      # local server
npm test         # the checks in src/room/check.mts
npm run build    # types, then a static site in dist/
\`\`\`

Pushing to \`main\` runs the checks, builds and publishes (\`.github/workflows/pages.yml\`). If the checks fail, nothing is published.

## Where things are

| File | What it does |
| --- | --- |
${files.join('\n')}
| \`src/main.tsx\`, \`src/base.css\` | The thin frame around the room. |
| \`src/prefs.ts\` | Reduced motion and sound settings. Stands in for the portfolio's \`@/lib/prefs\`. |
| \`src/fonts.ts\` | Loads the Google Fonts linked in \`index.html\`. Stands in for \`next/font/google\`. |

## How it works

${info.how}

## Rules

- Sound stays off until the visitor turns it on or presses play. Nothing leaves the browser.
- Reduced motion must keep working: a still or much calmer picture, with every control usable.
- Everything must work by touch and by keyboard as well as by mouse, and fit a 390 px wide phone.
- The site is served from \`/${info.repo}/\`, so fetch files in \`public\` through \`import.meta.env.BASE_URL\`, never from \`/\`.
- In GLSL, write \`smoothstep(a, b, x)\` with \`a < b\`, and never \`normalize\` a vector that may be zero.
- Plain British English on screen. No invented numbers, and no claims the code does not back up.
- Keep dependencies few. Ask the owner before adding one, or before adding a licence.
${(info.notes ?? []).map((n) => `- ${n}\n`).join('')}
## Not checked so far

${(info.unchecked ?? []).concat('Real phones, Safari, Firefox and screen readers. Tested in Chromium at desktop and phone sizes only.').map((n) => `- ${n}`).join('\n')}
`;
}

for (const r of ROOMS.filter((x) => !only.length || only.includes(x.slug))) {
  const info = INFO[r.slug]; if (!info) { console.log('skip (no text yet):', r.slug); continue; }
  if (info.own && !force) { console.log('skip (its own repository leads):', r.slug); continue; }
  const dir = join(out, info.repo), src = join(root, 'components/rooms', r.slug), w = (f, s) => { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), s); };
  mkdirSync(join(dir, 'src'), { recursive: true }); cpSync(src, join(dir, 'src/room'), { recursive: true });
  for (const [from, to] of Object.entries(info.borrow ?? {})) cpSync(join(root, 'components/rooms', from), join(dir, 'src/room', to));
  // files in public/ are fetched relative to the page, because GitHub Pages serves the site from /<repo>/
  for (const f of readdirSync(join(dir, 'src/room')).filter((f) => /\.tsx?$/.test(f))) {
    const at = join(dir, 'src/room', f), was = readFileSync(at, 'utf8');
    let now = was.replace(/fetch\(`\/(audio-kits)\//g, 'fetch(`${import.meta.env.BASE_URL}$1/').replace(/fetch\('\/(data\/[^']+)'/g, 'fetch(`${import.meta.env.BASE_URL}$1`');
    for (const [from, to] of Object.entries(info.borrow ?? {})) now = now.replaceAll(`'../${from.replace(/\.ts$/, '')}'`, `'./${to.replace(/\.ts$/, '')}'`);
    if (now !== was) writeFileSync(at, now);
  }
  const all = readdirSync(src).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(join(src, f), 'utf8'));
  const f = fonts(all.find((s) => s.includes('next/font/google')) ?? ''), text = all.join('\n');
  for (const d of info.public ?? []) cpSync(join(root, 'public', d), join(dir, 'public', d), { recursive: true });
  // the checks run in the bundle Vite makes, so they can use plain imports and read from the repository root
  const check = join(dir, 'src/room/check.mts');
  if (existsSync(check)) writeFileSync(check, readFileSync(check, 'utf8').replace(/import\(String\(new URL\('(\.\/[\w-]+)\.ts', import\.meta\.url\)\)\)/g, "import('$1')").replace(/import\('(\.\/[\w-]+)\.ts' as string\)/g, "import('$1')").replace(/new URL\('(?:\.\.\/)+public\//g, "new URL('../public/"));
  const deps = { react: ver('react'), 'react-dom': ver('react-dom'), ...(/from 'three'/.test(text) && { three: ver('three') }), ...(/import\('vgpu'\)/.test(text) && { vgpu: ver('vgpu') }) };
  w('package.json', JSON.stringify({ name: info.repo, version: '1.0.0', private: true, type: 'module', description: r.line, author: 'Priyanshu Mishra',
    scripts: { dev: 'vite', build: 'tsc --noEmit && vite build', preview: 'vite preview', test: 'vite build --ssr src/room/check.mts --outDir .check --logLevel warn && node .check/check.js' },
    dependencies: deps, devDependencies: { '@types/node': '^20', '@types/react': ver('@types/react'), '@types/react-dom': ver('@types/react-dom'), ...(deps.three && { '@types/three': ver('@types/three') }), '@vitejs/plugin-react': '^5', typescript: '^5.9', vite: '^7' } }, null, 2) + '\n');
  w('vite.config.ts', `import { fileURLToPath } from 'node:url';\nimport react from '@vitejs/plugin-react';\nimport { defineConfig } from 'vite';\n\nconst at = (p: string) => fileURLToPath(new URL(p, import.meta.url));\nexport default defineConfig({\n  base: './', // works at a domain root and under /${info.repo}/\n  plugins: [react()],\n  resolve: { alias: { '@/lib/prefs': at('./src/prefs.ts'), 'next/font/google': at('./src/fonts.ts') } },\n  worker: { format: 'es' },\n  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },\n});\n`);
  w('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2022', lib: ['ES2024', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, skipLibCheck: true, noEmit: true, types: ['node', 'vite/client'], paths: { '@/lib/prefs': ['./src/prefs.ts'], 'next/font/google': ['./src/fonts.ts'] } }, include: ['src'], exclude: ['src/room/check.mts'] }, null, 2) + '\n');
  w('index.html', `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>${r.title}</title>\n<meta name="description" content="${r.line}">\n<meta name="theme-color" content="${r.paper}">\n<link rel="canonical" href="${PAGES}/${info.repo}/">\n<meta property="og:type" content="website">\n<meta property="og:title" content="${r.title}">\n<meta property="og:description" content="${r.line}">\n<meta property="og:url" content="${PAGES}/${info.repo}/">\n<meta property="og:image" content="${PAGES}/${info.repo}/share.jpg">\n<meta name="twitter:card" content="summary_large_image">\n<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='${encodeURIComponent(r.paper)}'/><circle cx='16' cy='16' r='8' fill='${encodeURIComponent(r.acc)}'/></svg>">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="${f.url.replaceAll('&', '&amp;')}">\n</head>\n<body>\n<div id="root"></div>\n<noscript><p style="padding:30vh 24px">${r.title} needs JavaScript to run. ${r.line}</p></noscript>\n<script type="module" src="/src/main.tsx"></script>\n</body>\n</html>\n`);
  w('src/main.tsx', `import { createRoot } from 'react-dom/client';\nimport './base.css';\nimport Room from './room/Room';\n\ndocument.body.dataset.room = '${r.slug}';\ncreateRoot(document.getElementById('root')!).render(\n  <main className="side-quest" data-slug="${r.slug}">\n    <h1 className="sr-only">${r.title}: ${r.line}</h1>\n    <nav className="room-nav" aria-label="About this page"><a href="${OWNER}">By Priyanshu Mishra</a><a href="${OWNER}/${info.repo}">Code</a></nav>\n    <Room />\n  </main>,\n);\n`);
  w('src/base.css', BASE(r)); w('src/prefs.ts', PREFS); w('src/fonts.ts', f.code); w('.gitignore', 'node_modules\ndist\n.check\n.DS_Store\n');
  w('README.md', `# ${r.title}\n\n${info.what}\n\n**[Open it in your browser](${PAGES}/${info.repo}/)**\n\n![${r.title}](docs/screenshot.jpg)\n\n## ${info.playTitle ?? 'How to use it'}\n\n${info.play.map((x) => `- ${x}`).join('\n')}\n\n## How it works\n\n${info.how}\n\n## Run it\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\n\`npm run build\` makes a static site in \`dist\`, and \`npm test\` runs the checks in \`src/room/check.mts\`.\n\n## Where things are\n\nEverything specific to it is in \`src/room\`. The page around it (\`src/main.tsx\`, \`src/base.css\`) is a thin frame. [AGENTS.md](AGENTS.md) maps the files and gives the rules for changing them, and [LOG.md](LOG.md) records what changed and when.\n\nEvery push to \`main\` runs the checks, builds the site and publishes it to GitHub Pages.\n\n## Credits\n\n${[...(info.credits ?? []), `Set in ${new Intl.ListFormat('en-GB').format(f.names)}, loaded from Google Fonts.`, 'I built this with AI coding tools as a side quest for my portfolio, [priyanshu-mishra](https://github.com/priyanshu-mishra).'].map((x) => `- ${x}`).join('\n')}\n`);
  w('.github/workflows/pages.yml', PAGES_YML);
  w('AGENTS.md', agents(r, info, dir)); w('CLAUDE.md', '@AGENTS.md\n'); w('GEMINI.md', '@./AGENTS.md\n');
  if (!existsSync(join(dir, 'LOG.md'))) w('LOG.md', `${LOG_HEAD}\n## ${today}: first version\n\nMoved out of the portfolio into its own repository.\n`); // a log is only ever added to
  console.log('wrote', dir);
}
