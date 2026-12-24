/**
 * The kit section. Devices: named by the owner on 24 December 2026; sizes and specifications from the makers' own pages
 * and DPReview, read the same day. Tools: only those found in a project's own dependency files or already on the CV,
 * each with the places it was used. The owner's memory, storage and colours are not known here, so they are not stated.
 */
export const USED = {
  aegis: ['Aegis: risk', '/work/aegis'], credit: ['Aegis: credit', '/work/aegis-credit'], apex: ['Apex Arena', '/work/apex-arena'], less: ['Better with Less', '/work/better-with-less'],
  kodu: ['Kodu', '/work/kodu'], naval: ['naval alerts', '/work/naval-telemetry'], site: ['this site', '/colophon'], blog: ['the blog', '/writing'], tata: ['reporting at Tata', '/cv'], nyu: ['research at NYU', '/cv'],
} as const;
export type Use = keyof typeof USED;
export interface Tool { name: string; for: string; at: Use[] }
export interface Row { title: string; color: string; tools: Tool[] }

/** Six rows of a shelf, top to bottom. */
export const SHELF: Row[] = [
  { title: 'Languages', color: '#E2D6C2', tools: [
    { name: 'Python', for: 'Models, data and most back ends', at: ['aegis', 'credit', 'apex', 'less', 'naval', 'nyu'] },
    { name: 'TypeScript', for: 'Everything with a screen', at: ['credit', 'apex', 'less', 'site', 'blog'] },
    { name: 'Rust', for: 'The market engine, where speed and repeatability matter', at: ['apex'] },
    { name: 'GLSL', for: 'The dots, the sky and most of the light here', at: ['site', 'blog'] },
    { name: 'SQL', for: 'Accounts, facts and transactions', at: ['credit', 'kodu'] },
  ] },
  { title: 'AI and machine learning', color: '#A4513C', tools: [
    { name: 'PyTorch', for: 'Small models trained from scratch', at: ['less', 'nyu'] },
    { name: 'scikit-learn', for: 'Baselines, and a check on anything fancier', at: ['aegis', 'less', 'naval'] },
    { name: 'LightGBM', for: 'Quantile forecasts of daily loss', at: ['aegis'] },
    { name: 'Transformers', for: 'Running and tuning open language models', at: ['less', 'aegis'] },
    { name: 'PEFT', for: 'Tuning a big model cheaply', at: ['less'] },
    { name: 'Ollama', for: 'A language model on my own machine', at: ['aegis'] },
    { name: 'LangGraph', for: 'Agents with fixed steps and a person at the end', at: ['credit'] },
    { name: 'Gemini API', for: 'The model that drafts the credit memo', at: ['credit'] },
    { name: 'MCP', for: 'Letting an AI trader plug into the market', at: ['apex'] },
  ] },
  { title: 'Data and risk', color: '#75836A', tools: [
    { name: 'NumPy', for: 'Arrays under everything', at: ['aegis', 'less'] },
    { name: 'pandas', for: 'Prices, receipts and results', at: ['aegis', 'less'] },
    { name: 'SciPy', for: 'Distributions and tests', at: ['aegis', 'naval'] },
    { name: 'arch', for: 'GARCH models of how rough a market is', at: ['aegis'] },
    { name: 'PyArrow', for: 'Fast tables on disk', at: ['aegis'] },
    { name: 'Matplotlib', for: 'The first look at any result', at: ['aegis'] },
    { name: 'Arelle', for: 'Reading company filings in XBRL', at: ['credit'] },
    { name: 'RapidFuzz', for: 'Matching messy names', at: ['less'] },
    { name: 'SAP BW/4HANA', for: 'Financial reporting', at: ['tata'] },
  ] },
  { title: 'Services', color: '#B98A49', tools: [
    { name: 'FastAPI', for: 'APIs in Python', at: ['credit', 'less'] },
    { name: 'Pydantic', for: 'Refusing bad data at the door', at: ['credit', 'aegis'] },
    { name: 'SQLAlchemy', for: 'Talking to a database', at: ['credit'] },
    { name: 'PostgreSQL', for: 'One place for every fact and its source', at: ['credit', 'kodu'] },
    { name: 'Supabase', for: 'Accounts, sign-in and storage', at: ['kodu'] },
    { name: 'asyncio', for: 'Many streams at once', at: ['naval'] },
    { name: 'MQTT', for: 'Messages from sensors', at: ['naval'] },
    { name: 'AWS', for: 'Data pipelines', at: ['tata'] },
    { name: 'ethers', for: 'Payments on a blockchain', at: ['kodu'] },
  ] },
  { title: 'Interfaces', color: '#4F5F78', tools: [
    { name: 'React', for: 'Interfaces that hold state', at: ['credit', 'apex', 'less', 'kodu', 'site', 'blog'] },
    { name: 'Next.js', for: 'Sites that load fast', at: ['credit', 'apex', 'site'] },
    { name: 'Vite', for: 'Small apps, quickly', at: ['less', 'kodu'] },
    { name: 'Tailwind', for: 'Styling', at: ['credit', 'apex', 'less', 'kodu', 'site'] },
    { name: 'Astro', for: 'Pages made of text', at: ['aegis', 'blog'] },
    { name: 'Svelte', for: 'Charts that respond', at: ['aegis'] },
    { name: 'D3', for: 'Charts drawn from scratch', at: ['aegis', 'less'] },
    { name: 'ECharts', for: 'Financial charts', at: ['credit'] },
    { name: 'GSAP', for: 'Movement tied to scrolling', at: ['apex', 'site'] },
  ] },
  { title: 'Graphics, sound and checking', color: '#6D4756', tools: [
    { name: 'three.js', for: '3D in the browser, this desk included', at: ['credit', 'apex', 'site'] },
    { name: 'WebGPU', for: 'Moving the dots on the graphics chip', at: ['site'] },
    { name: 'Web Audio', for: 'Instruments that make their own sound', at: ['site'] },
    { name: 'Playwright', for: 'A robot that clicks through everything', at: ['credit', 'apex', 'site'] },
    { name: 'pytest', for: 'Tests in Python', at: ['aegis', 'credit'] },
    { name: 'Hypothesis', for: 'Tests that look for their own bad cases', at: ['aegis'] },
    { name: 'Vitest', for: 'Tests in TypeScript', at: ['apex'] },
    { name: 'mypy', for: 'Types for Python', at: ['credit'] },
    { name: 'Ruff', for: 'Tidy Python', at: ['aegis', 'credit'] },
  ] },
];

export interface Thing { name: string; text: string }
export interface Panel { title: string; lede: string; things?: Thing[]; rows?: number[] }

export const PANELS: Panel[] = [
  { title: 'My desk.', lede: 'Everything I work with, at its real size. It’s late afternoon up here. Keep scrolling and the sun goes down.' },
  { title: 'Two screens', lede: 'The laptop sits in the middle and does the work. The wide one behind it holds everything I’d otherwise lose under other windows.', things: [
    { name: 'MacBook Pro 16-inch, M4 Pro', text: '14 processor cores, 20 graphics cores and a 3456 by 2234 screen at 120 Hz. Graphics cores like these move the dots you scrolled past.' },
    { name: 'Ultrawide monitor, 3440 by 1440', text: 'As tall as an ordinary 1440p screen and about a third wider: code, a preview and the notes, side by side.' },
  ] },
  { title: 'On the right', lede: 'The two things my hand goes to.', things: [
    { name: 'Logitech MX Master 3S', text: 'A steel wheel that spins freely through long files, a second one under the thumb, and a sensor that tracks on glass. 141 grams.' },
    { name: 'iPhone 17 Pro', text: '6.3-inch screen at 120 Hz, an A19 Pro chip and three 48-megapixel cameras at the back. 206 grams.' },
  ] },
  { title: 'On the left', lede: 'One for taking pictures, and one that takes pictures and also has a pen.', things: [
    { name: 'Lumix S5II', text: 'Full frame, 24.2 megapixels, with a sensor that moves to steady the picture by up to 6.5 stops. 740 grams with its battery.' },
    { name: 'Samsung Galaxy S23 Ultra', text: '6.8-inch screen, a 200-megapixel main camera and a pen in the corner. 233 grams.' },
  ] },
  { title: 'How I code', lede: 'I like having several things on the go at once, so keeping track of them has become part of the setup.', things: [
    { name: 'Claude Code', text: 'An agent that reads a project, edits it and runs the tests.' },
    { name: 'Windsurf, now Devin', text: 'An editor with an agent inside. It was renamed Devin Desktop in June 2026.' },
    { name: 'cmux', text: 'A Mac terminal built for agents, with their terminals and browser tabs in one window.' },
    { name: 'T3 Code', text: 'A free, open-source app for running coding agents side by side.' },
  ] },
  { title: 'The shelf', lede: 'Every tool here did a job in something I built. The wider the spine, the more places I used it. Pick one to see where.', rows: [0, 1] },
  { title: 'Numbers and plumbing', lede: 'What turns raw data into an answer, and gets the answer to someone.', rows: [2, 3] },
  { title: 'What you see, and what checks it', lede: 'Screens, light, sound, and the tests that catch me out.', rows: [4, 5] },
  { title: 'Always trying the next one.', lede: 'I’m always exploring the latest tools, so the shelf keeps moving. There’s still a bit of room on it.' },
];
