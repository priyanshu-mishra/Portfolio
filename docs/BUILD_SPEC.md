# Build spec: priyanshumishra.com (production)

Locked 16 November 2026. Source of truth for look, copy and motion: `prototypes/prototype-v3.html` with review choices **camera=cinematic, globe=land, work=apex, type=mixed, particles=mixed**. This document says what changes on the way to production. Where this spec and the prototype disagree, this spec wins.

**Aesthetic rule:** keep the prototype's restraint. No cards with shadows, no glass panels, no skill bars, no logo walls, no gradients on text. Structure is hairlines, type and the particle body.

## 1. Stack

| Layer | Choice | Note |
|---|---|---|
| Framework | Next.js 16 App Router, fully static (`generateStaticParams`) | Turbopack default; no webpack loaders |
| React | 19.3.x, pinned `<19.4` | |
| Language | TypeScript strict | Use the newest major the toolchain accepts without errors |
| Styling | Tailwind v4 (`@theme`), CSS custom properties per world | |
| 3D | **Vanilla three.js** in one client component. No React Three Fiber | The prototype is vanilla; a port is lower risk and smaller than a rewrite |
| Motion | GSAP + ScrollTrigger (+ `@gsap/react` `useGSAP`) | Native scroll, no Lenis |
| Content | MDX with Zod-validated frontmatter via content-collections | If it fails under Turbopack, fall back to `next-mdx-remote` + a small Zod loader and say so |
| UI primitives | shadcn/ui `Command` (palette), `Dialog` | Restyled monochrome; no default shadows or radius |
| Fonts | `next/font/google`: Instrument Serif, Archivo (wdth axis), Geist, Geist Mono | |
| Package manager | npm | |

## 2. File tree

```text
app/
  layout.tsx                 server; fonts, <Stage/>, <Header/>, <Hud/>, <Palette/>, grain overlay
  page.tsx                   hub: About, Path, Work, Writing preview, Side quests, Contact
  work/[slug]/page.tsx       case-study room (Phase C)
  writing/page.tsx, writing/[slug]/page.tsx   (Phase C)
  side/page.tsx, colophon/page.tsx            (Phase C)
  globals.css                tokens per world, type roles, header mask, grain
components/
  stage/
    Stage.tsx                'use client'; mounts once in layout, owns the WebGL context
    organism.ts              particle geometry, six target shapes, shader material
    shaders/particles.vert.ts, particles.frag.ts, globe-lines.ts   GLSL as template strings
    camera.ts                keyframes, flight, inertia, dolly-zoom
    globe.ts                 pins, arcs, halo, terminator, drag, picking
    constellation.ts         About line segments and domain poles
    audio.ts                 AnalyserNode, placeholder synth, file loader
    bridge.ts                mutable `live` state + tiny typed event bus (no React state)
    land-mask.ts             the 1-bit Natural Earth raster (base64)
  hub/  About.tsx Path.tsx PathLedger.tsx Work.tsx ThreadBar.tsx WritingPreview.tsx Side.tsx Contact.tsx
  chrome/ Header.tsx Hud.tsx Palette.tsx DebugPill.tsx NowLine.tsx
  mdx/   Sidenote.tsx Figure.tsx (Phase C)
content/
  site.ts                    name, email, cvPath, now line, social links
  path.ts                    the 11 locations (section 6)
  projects/*.mdx             frontmatter drives the Work rows and the rooms
  writing/*.mdx  side/*.mdx
lib/  schema.ts (Zod)  content.ts  threads.ts
public/  cv.pdf (to be supplied)  audio/ (to be supplied)
scripts/check-glsl.mjs       fails the build on any smoothstep with edge0 >= edge1
prototypes/                  the three HTML prototypes, moved here untouched
docs/                        this spec, the earlier deck and briefs
```

## 3. Persistent canvas and routing

- `<Stage/>` is rendered once by `app/layout.tsx` as a fixed, full-viewport canvas behind `<main>`. It never unmounts on navigation, so there is no white flash and one WebGL context for the whole visit.
- Pages do not touch three.js. Each page (or section) writes **scene intents** to `bridge.ts`: `mode: 'hub' | 'room'`, `world`, `proj`, `city`, plus continuous values written by scroll and pointer handlers. The frame loop reads them. No React re-render is involved at 60 fps.
- `Stage` reads `usePathname()`. On an inner route it sets `mode: 'room'`: over about 0.9 s the rig eases to a **quiet horizon strip** in the top 28vh (body flattens toward the line shape or that project's terrain, alpha about 0.5, camera calm), and the page's world colours apply. Going back to `/` eases it out again.
- One clock: `gsap.ticker` drives rendering. Skip work when the tab is hidden. Clamp `dt` after idle.
- Load order: text is server HTML and paints first. The three.js chunk is imported after idle, and only if WebGL2 is available. Under `prefers-reduced-motion` (or the palette toggle) the body holds each world's final form, world changes are instant, and the camera uses the calm keyframes.
- Context loss: rebuild on restore; after a second loss show the static fallback (no canvas, colours and type only).

## 4. Shader and camera upgrades

### Guardrails
- **Every `smoothstep(a, b, x)` has `a < b`.** Reverse fades are written `1.0 - smoothstep(lo, hi, x)`. `scripts/check-glsl.mjs` enforces this for numeric literals and runs before `next build`.
- Never `normalize()` a vector that can be zero; add an epsilon.
- `antialias: true` on the renderer. Device pixel ratio capped at 2.

### Fixes carried from v3
| # | Fix |
|---|---|
| 1 | Shape crossfade: pass `w0..w3` to the fragment shader and `mix()` round, square and ring masks continuously. No snapping |
| 2 | Pointer repulsion multiplied by `(1.0 - w1)` so the globe never tears away from its pins |
| 3 | Pins, halo and arcs fade by a view-space hemisphere term instead of shining through the Earth |
| 4 | Work: rows sit in a readable column (max 56% width, left); the terrain is composed on the right; a soft radial scrim in `--bg` sits behind the rows. Body copy must stay at full contrast with any project selected |
| 5 | HUD moves to the bottom right. The review panel is removed |
| 6 | Header gets `linear-gradient(to bottom, var(--bg) 35%, transparent)` behind it |
| 7 | `#work .row h3` is not uppercase; `h2.d` in Work stays uppercase |
| 8 | CV and email are real actions from `content/site.ts` (download `/cv.pdf`; copy email with a confirmation). No `#` links |

### New, global
- **Depth of field:** `coc = abs(-mv.z - uFocus)`; point size grows and alpha falls with `coc`. `uFocus` eases to each world's subject distance and pulls on project hover.
- **Scroll inertia:** camera roll (`rotation.z`, at most about 2°) and a field-of-view breath proportional to smoothed scroll velocity; a small dolly-zoom through each world transition, settling as the next form locks.
- **Transition turbulence** uses curl-style noise, strongest mid-flight, zero at both ends.
- **Film grain:** fixed CSS noise overlay at `opacity: 0.025`, on the dark worlds only.

### Per world
| World | Upgrade |
|---|---|
| **About** | Constellation: 40 to 60 hairline `LineSegments` at low opacity linking nodes near the pointer, plus four labelled domain poles (Quant / Risk, AI / Systems, Infrastructure, Design). 3D pointer parallax |
| **Path** | Day/night terminator from real UTC sun position. Arcs draw progressively with the timeline and include the 2026 Frankfurt → New York → Frankfurt loop. Long-haul flights lift the camera into orbit with a bank, then push in low on arrival. Pointer-drag rotates the globe; pins are hoverable and clickable (screen-space picking, no raycaster needed) |
| **Work** | Elevation contour bands on the terrain. On hover or focus: camera orbit, elevation dip and focal pull. Idle sway halved |
| **Side quests** | `AnalyserNode` FFT: bass drives inner rings, mids and highs the outer rings. Plays `/public/audio/*` when present, otherwise the ambient placeholder synth |
| **Contact** | Level horizon; a ripple travels along the line from the pointer |

## 5. Hub page additions

- **Metric ribbon** (Geist Mono, one line) under each Work row, from project frontmatter.
- **Thread bar:** All / Risk & tail events / Networks & contagion / Real-time systems / Interfaces & craft. Selecting one dims everything not tagged with it across Path, Work and Side quests.
- **Writing preview:** three most recent notes, below Work.
- **Now line** beside the Frankfurt clock, from `content/site.ts`.

## 6. Path data: 5 anchors and 6 orbits

Path does **not** get eleven scroll stops. Five anchor stops scroll; six orbits appear as chips under their anchor and as hollow pins on the globe. A toggle under the heading switches **Journey (globe)** and **Full ledger (2019–2026)**, a compact table with Study / Work / Research / Field badges. Hovering or focusing any row, chip or pin flies the globe there and updates the HUD with coordinates, dates and cumulative kilometres.

| Tier | Place | Lat, Lon | When | Parent |
|---|---|---|---|---|
| Anchor | Bhubaneswar, India | 20.30, 85.82 | to 2019 | |
| Anchor | Abu Dhabi, UAE | 24.45, 54.38 | 2019–2024 | |
| Anchor | New York, USA | 40.71, −74.01 | Fall 2022; Jul 2026 | |
| Anchor | Mumbai, India | 19.08, 72.88 | Summer 2023; Jan–Aug 2025 | |
| Anchor | Frankfurt, Germany | 50.11, 8.68 | 2025 to now | |
| Orbit | London, UK | 51.51, −0.13 | Summer 2022 | Abu Dhabi |
| Orbit | Detroit / Flint, USA | 42.33, −83.05 | 2022 | New York |
| Orbit | Athens, Greece | 37.98, 23.73 | Jan 2023 | Abu Dhabi |
| Orbit | Tbilisi, Georgia | 41.72, 44.83 | Apr 2023 | Abu Dhabi |
| Orbit | Singapore | 1.35, 103.82 | Jul 2023 | Abu Dhabi |
| Orbit | Istanbul, Türkiye | 41.01, 28.98 | Mar 2024 | Abu Dhabi |

Primary route for cumulative distance: Bhubaneswar → Abu Dhabi → New York → Mumbai → Frankfurt → New York → Frankfurt. Entries under each place are exactly as given in the owner's brief of 16 November (roles, dates, figures); they live in `content/path.ts`.

## 7. Phases

| Phase | Delivers | Done when |
|---|---|---|
| **B** | Scaffold; tokens and type; persistent Stage with all section 4 work; hub page with all five sections, the 11-location Path with toggle and ledger, metric ribbons, thread bar, Now line; real CV and email actions; a basic palette (sections, cities, projects) | `npm run build` and typecheck pass; `check-glsl` passes; no console errors; renders at 1440 and 390 |
| **C** | `/work/[slug]`, `/writing`, `/side`, `/colophon`; room transition polish; Tufte layout and sidenotes; two proof widgets; full palette with actions and the debug pill; complete hover, keyboard, phone and reduced-motion QA | Same checks, plus the QA list |

## 8. Open inputs from the owner

| Needed | Used for | Until supplied |
|---|---|---|
| Public contact email | Copy-email action | Action is hidden, not faked |
| CV as PDF | Download action | Action is hidden, not faked |
| A short audio loop | Side-quest rings | Placeholder synth |
| Photographs | `/side` contact sheet | Section shows "coming" |
| Ruling on Aegis figures | Metric ribbon | See note below |

**Aegis figures.** The ribbon text supplied ("1,712 unseen days", "Sharpe 0.75 → 0.97") matches the 2 November repository snapshot. The live study had already moved to 1,722 days and 0.72 → 0.93 by 13 November and changes every weeknight. Phase B ships the supplied text from frontmatter; Phase C can read the live values from Aegis's published `metrics.json` at build time if the owner wants the ribbon to stay true automatically.
