# Phase 6 Blueprint — Static Showcase & Auto-Generated Trailer

Status: Approved via owner `/grill-me` alignment (static posture, local commits).

## Scope

1. **Agent-readable summary (`public/llms.txt` — already shipped at `59e15ea`)**
   - Static Markdown at `/llms.txt` containing only facts and caveats already sourced in `content/`, `docs/research/credit-and-aegis-facts.md`, `public/data/aegis-var.json`, and `public/data/apex-replay.json`.
   - Excludes un-supplied personal items (`cv.pdf`, unverified job preferences).

2. **Auto-generated 30 s site trailer (`scripts/record-trailer.mjs`)**
   - Captures a real 30 s choreographed walkthrough of the live WebGL stage (`/?qa` under Metal GPU via Playwright `recordVideo` at `1280 × 720`, falling back to SwiftShader with `--soft`) and transcodes via local `ffmpeg`:
     - `public/trailer.mp4` (`H.264 Main / yuv420p`, `30 fps`, `+faststart`, silent)
     - `public/trailer-poster.jpg` (`1280 × 720` frame extract at `t = 10 s`)
   - Choreographed camera & stage tour (~30 s):
     1. Cold open portrait relief -> name gather -> `<h1>` hero settle (`0.0–5.2 s`)
     2. Smooth scroll to `#path` + globe flight to Abu Dhabi (`1`), New York (`2`), and Frankfurt (`4`) with depth dioramas and subtle `16 × 11 px` SVG country flags (`5.2–15.0 s`)
     3. Smooth scroll to `#work` -> Aegis: risk VaR ridge (`0`), Apex Arena order-book canyon (`2`), Aegis: credit Verification Chamber (`1`) (`15.0–21.4 s`)
     4. Smooth scroll to `#side` audio rings & cohort constellation (`21.4–24.8 s`)
     5. Smooth scroll to `#contact` world constellations + brief 3D stress melt/gather recovery (`24.8–30.0 s`)
   - UI surfaces (`TrailerModal.tsx`, `TrailerButton.tsx`, `app/layout.tsx`, `About.tsx`, `Contact.tsx`, `PaletteBody.tsx`, `colophon/page.tsx`):
     - Under `prefers-reduced-motion: reduce` (or session reduced-motion override), the About hero reveals a concise prompt: `Reduced motion is on: watch the 30 s film instead ->`.
     - Contact (`30 s film`), Command Palette (`Watch 30 s film`), Colophon, and OpenGraph metadata (`videos`) all reference `/trailer.mp4` without preloading video bytes until opened.

3. **Deferred (Static Hosting Choice)**
   - Live MCP server endpoint and ambient visitor presence require a server/realtime service and are intentionally omitted to keep the site 100% statically exported (`next build`).
