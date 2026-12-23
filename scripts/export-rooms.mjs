// Turns each side quest into its own small Vite app, ready for its own repository.
//   node scripts/export-rooms.mjs <outDir> [slug ...]
// The code in components/rooms/<slug> is copied as it is; only the site's two shared imports are replaced.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { INFO } from './rooms-info.mjs';

const root = new URL('..', import.meta.url).pathname, [out, ...only] = process.argv.slice(2);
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

for (const r of ROOMS.filter((x) => !only.length || only.includes(x.slug))) {
  const info = INFO[r.slug]; if (!info) { console.log('skip (no text yet):', r.slug); continue; }
  const dir = join(out, info.repo), src = join(root, 'components/rooms', r.slug), w = (f, s) => { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), s); };
  mkdirSync(join(dir, 'src'), { recursive: true }); cpSync(src, join(dir, 'src/room'), { recursive: true });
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
  w('vite.config.ts', `import { fileURLToPath } from 'node:url';\nimport react from '@vitejs/plugin-react';\nimport { defineConfig } from 'vite';\n\nconst at = (p: string) => fileURLToPath(new URL(p, import.meta.url));\nexport default defineConfig({\n  plugins: [react()],\n  resolve: { alias: { '@/lib/prefs': at('./src/prefs.ts'), 'next/font/google': at('./src/fonts.ts') } },\n  worker: { format: 'es' },\n  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },\n});\n`);
  w('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2022', lib: ['ES2024', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, skipLibCheck: true, noEmit: true, types: ['node', 'vite/client'], paths: { '@/lib/prefs': ['./src/prefs.ts'], 'next/font/google': ['./src/fonts.ts'] } }, include: ['src'], exclude: ['src/room/check.mts'] }, null, 2) + '\n');
  w('index.html', `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>${r.title}</title>\n<meta name="description" content="${r.line}">\n<meta name="theme-color" content="${r.paper}">\n<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='${encodeURIComponent(r.paper)}'/><circle cx='16' cy='16' r='8' fill='${encodeURIComponent(r.acc)}'/></svg>">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="${f.url.replaceAll('&', '&amp;')}">\n</head>\n<body>\n<div id="root"></div>\n<script type="module" src="/src/main.tsx"></script>\n</body>\n</html>\n`);
  w('src/main.tsx', `import { createRoot } from 'react-dom/client';\nimport './base.css';\nimport Room from './room/Room';\n\ndocument.body.dataset.room = '${r.slug}';\ncreateRoot(document.getElementById('root')!).render(\n  <main className="side-quest" data-slug="${r.slug}">\n    <h1 className="sr-only">${r.title}</h1>\n    <Room />\n  </main>,\n);\n`);
  w('src/base.css', BASE(r)); w('src/prefs.ts', PREFS); w('src/fonts.ts', f.code); w('.gitignore', 'node_modules\ndist\n.check\n.DS_Store\n');
  w('README.md', `# ${r.title}\n\n${info.what}\n\n![${r.title}](docs/screenshot.jpg)\n\n## ${info.playTitle ?? 'How to use it'}\n\n${info.play.map((x) => `- ${x}`).join('\n')}\n\n## How it works\n\n${info.how}\n\n## Run it\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\n\`npm run build\` makes a static site in \`dist\`, and \`npm test\` runs the checks in \`src/room/check.mts\`.\n\n## Where things are\n\nEverything specific to it is in \`src/room\`. The page around it (\`src/main.tsx\`, \`src/base.css\`) is a thin frame.\n\n## Credits\n\n${[...(info.credits ?? []), `Set in ${new Intl.ListFormat('en-GB').format(f.names)}, loaded from Google Fonts.`, 'I built this with AI coding tools as a side quest for my portfolio, [priyanshu-mishra](https://github.com/priyanshu-mishra).'].map((x) => `- ${x}`).join('\n')}\n`);
  console.log('wrote', dir);
}
