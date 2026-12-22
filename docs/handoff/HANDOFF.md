# Handoff: Portfolio revamp, from Claude Code to Gemini 4 Neon in Antigravity

Written 14 December 2026, at commit `8e97276` on `main`. Read this file once in full before doing anything. It is the single source of truth for finishing the work: what exists, what is half-done, what is left, how to build it, and how to prove it works.

Companion files (all in the repo):

| File | What it is | Loaded how |
|---|---|---|
| `docs/handoff/PROGRESS.md` | The session log: read the newest entry first, add one at the end of every session | Read and written every session |
| `docs/handoff/PROMPTS.md` | The prompts to start and resume work | Pasted by the owner |
| `GEMINI.md` (repo root) | The hard rules, short form | Antigravity loads it as a workspace rule automatically |
| `AGENTS.md` (repo root) | Next.js 16 warning, maintained by `next dev` | Loaded automatically; do not edit its block |
| `.agents/skills/portfolio-voice/SKILL.md` | How to write copy for this site | Antigravity skill |
| `.agents/skills/stage-engine/SKILL.md` | How to change the particle stage and camera safely | Antigravity skill |
| `.agents/skills/verify-site/SKILL.md` | The full verification gate | Antigravity skill |
| `.agent/workflows/verify.md` | `/verify`: run every check | Antigravity workflow |
| `.agent/workflows/build-package.md` | `/build-package`: build one work package end to end | Antigravity workflow |
| `docs/REVAMP_PROPOSALS_V2.md` | The creative vision (shots, sets, grammar) | Read on demand |
| `docs/research/phase2-blueprint.md` | The engine and camera design, with contracts | Read on demand |
| `docs/research/phase1-blueprint.md` | Phase 1 design, voice rules (section C) | Read on demand |
| `docs/research/credit-and-aegis-facts.md` | Verified facts for the two Aegis case studies | Source for any copy |
| `docs/research/check-var-output.txt` | The only allowed source of VaR numbers | Source for any copy |

Antigravity's folder names have changed over versions (`.agent/` and `.agents/` both appear in its docs). If a skill or workflow does not show up, check https://antigravity.google/docs/rules-workflows and https://antigravity.google/docs/ide/skills and move the files to the folder your version expects. `GEMINI.md` at the root works in every version.

---

## 1. Setting up Antigravity

1. Install Antigravity and sign in with the Google account that has AI Pro or Ultra (Gemini 4 Neon needs it).
2. Open the folder `/Users/priyanshum/Developer/Portfolio/Portfolio` as the workspace. Not a parent folder: rules are found from the workspace root.
3. Model choice, mirroring how Claude split the work:
   - **Planning, design reviews, hard debugging** (Claude used Opus): Gemini 4 Carbon if you have it, else Neon.
   - **Building work packages, writing copy, fact checks** (Claude used Sonnet): Gemini 4 Neon.
   - **Visual audits, screenshot inspection** (Claude used Haiku): Gemini 4 Hydrogen.
4. Set the agent to **plan first, then act** (Antigravity's planning mode), and require approval for terminal commands that install packages, push to git, or delete files.
5. MCP servers worth enabling in Antigravity's MCP settings:
   - **Playwright MCP** (`@playwright/mcp`): drives a browser for visual checks.
   - **Chrome DevTools MCP** (`chrome-devtools-mcp`): performance traces, console, Lighthouse.
   - **GitHub MCP** or the `gh` CLI: the repo is `priyanshu-mishra/Portfolio`.
6. Upload nothing private. Never paste the owner's email, tokens or `.env` contents into a prompt.

If you use the Gemini app (not Antigravity) for planning, upload these files: this `HANDOFF.md`, `GEMINI.md`, `docs/REVAMP_PROPOSALS_V2.md`, `docs/research/phase2-blueprint.md`, `docs/research/phase1-blueprint.md`, `components/stage/bridge.ts`, `components/stage/camera.ts`, `components/stage/engine.ts`. Then bring its plan back into Antigravity to execute.

## 2. Toolchain

Already installed in the repo (`npm ci` restores them):

| Package | Version | Use |
|---|---|---|
| next | 16.4.6 | App Router, fully static export. **Read `node_modules/next/dist/docs/` before writing Next code**: this version differs from older training data. |
| react / react-dom | ~19.3.1 | With the React Compiler (`babel-plugin-react-compiler` 1.0.0) |
| three | ^0.187.0 | Vanilla three.js, no react-three-fiber |
| gsap, @gsap/react | ^3.15 | DOM motion only |
| cmdk | ^1.1 | Command palette |
| zod | ^4.6 | Content schemas (not in the engine chunk) |
| @content-collections/* | 0.15 / 0.2 | MDX content in `content/` |
| tailwindcss, @tailwindcss/turbopack | 4.3.3 | Styling |
| typescript | ^6.0.3 | |
| playwright | 1.66.0-alpha-2026-12-10 (pinned) | Headless QA |

Machine tools:

- **Node 22** (`node -v` shows v22.20.0). `--experimental-strip-types` is used by `check:camera`.
- **Playwright browser.** The pinned Playwright expects Chromium revision 1259, which is not downloaded. The scripts point at the cached `~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell` (override with the `PW_CHROMIUM` env var). Either keep that, or run `npx playwright install chromium` once.
- **gh** (GitHub CLI), already authenticated on this Mac.
- **graphify** (optional): `graphify update .` refreshes a local code graph in `graphify-out/` (gitignored). Useful but not required.

Install only when the phase that needs it starts:

| Phase | Install | Why |
|---|---|---|
| 3 | `python3 -m pip install torch transformers pillow` (or `npm i -D @huggingface/transformers sharp`) | Build-time depth maps with Depth Anything V2 Small (Apache-2.0). Runs on the owner's machine only; outputs small PNGs committed to `public/`. No model ever ships to visitors. |
| 3 | `npm i -D sharp` | Resize and quantise photos and depth PNGs (budget: 150 KB each) |
| 5 | nothing new | Web Audio and Vibration APIs are built in |
| 6 | `brew install ffmpeg` | The auto-generated trailer (record with Playwright video, encode with ffmpeg) |
| 6 | `onnxruntime-web` (only if the "drop a place you've been" visitor-depth feature is built) | On-device depth for visitor photos; lazy-loaded, never in the main chunk |

Do not add react-three-fiber, drei, postprocessing frameworks, UI kits or animation libraries. The engine is deliberately hand-written; adding a framework breaks the contracts below.

## 3. Hard rules (never break these)

1. **GLSL:** every `smoothstep(a, b, x)` must have literal edges with `a < b`. `scripts/check-glsl.mjs` enforces it and runs before every build. Never use a variable edge when the order is not guaranteed. Never call `normalize` on something that can be zero.
2. **Truth:** do not invent metrics, testimonials, job titles, anecdotes, dates, feelings or audiences. Every number needs a source in the repo or the owner's public repos, with unit and date.
3. **Owner-only text:** do not write the "what I'm looking for next" line. Do not guess the email or the CV: `site.email` stays `undefined` and the CV link stays hidden until the owner supplies them.
4. **No dead links:** never `href="#"`.
5. **Look:** no generic SaaS cards, glassmorphism boxes, skill bars or logo walls. Do not reuse anything from the deprecated priyanshumishra.com.
6. **Secrets:** never open any `.env` file (including the Kodu repo's committed `.env`). Never send the owner's email or tokens to external services.
7. **Dev server:** only one `next dev` per folder, on port 3000. If it is running, reuse it. Do not run `next build` while you need the dev server's `.next` to stay stable; build at the end of a phase.
8. **Next 16:** folders starting with `_` are private and do not route. `lib/content` must not be imported into client components; server components pass props down. React Compiler lint rejects `setState` inside effects; use `useSyncExternalStore` with a null server snapshot for browser-only state.
9. **Static site:** no network fetches at build time from the app. Data snapshots (`npm run snapshot`) are separate scripts whose output is committed.
10. **Typography in `content/`:** British spelling, curly quotes, true minus (−), en dash for ranges, **no em dashes**.
11. **Stage invariants** (section 5): never break the intro landing, the globe aim, reduced motion, or the classic fallback.
12. **Git:** commit only when a package passes its gate. Push only when the owner says so. Branch off `main` for risky work.

## 4. Architecture map

```
app/                  routes: / (hub), /work/[slug], /writing/[slug], /side, /now, /colophon, sitemap, robots, OG image
components/
  stage/              the persistent WebGL stage (one canvas behind all pages)
    Stage.tsx         mounts the engine after idle
    engine.ts         render loop, scene build, intro, context-loss handling, director mount (dev only)
    bridge.ts         shared state `live`, event bus, flyTo, holdWhileScrolling, splashAt, verb/setVerb, grammar
    body.ts           Body interface, chooseEngine() ('classic' | 'sim'), createClassicBody(), DEFAULT_ENGINE
    organism.ts       buildTargets(n) → shapes p0..p4 (About shell, globe, Work terrain, Side rings, Contact line)
    shaders/          classic vertex/fragment shaders (particles.vert.ts holds the intro block)
    sim/              GPU simulation body (Phase 2 P1, in progress, see section 6)
    camera.ts         camera rig: spline path from shots.json, rigAt(p), exact city aim, spring, lens, ?camera=linear
    spline.ts         Catmull-Rom with arc-length tables, trackAt, springV3 (pure functions)
    shots.ts / shots.json   camera keyframes (data), parseShots validator
    director/         ?director panel (dev only): scrub, edit knots, export shots.json
    globe.ts          globe lines, pins, pinWorld(i)
    intro.ts          name sampling for the intro (count-aware)
    qa.ts             window.__stage (dev or ?qa): engine, tier, events, flyTo, aimError, pinScreen, perf
    constellation.ts, worlds.ts, audio.ts, land-mask.ts
  hub/                the home page sections (About, Path, Work, Side, Contact) and HubController (scroll → p)
  chrome/             header, intro overlay, cursor, palette, Now line, since-last-visit, debug pill
  now/                /now page: NowLog, Seismograph
  widgets/var/        VaR essay widgets: stats.ts (Kupiec, Christoffersen, Basel), store, four widgets
  mdx/                Figure, Sidenote, MarginStacker, MDX component registry
content/              projects/*.mdx (6), writing/*.mdx, now.ts, path.ts, side.ts, site.ts, data/activity.json
public/data/          aegis-var.json (VaR series snapshot)
scripts/              check-glsl, check-now, check-var, check-camera, snapshot-*, qa-stage, perf-stage, qa/lib
docs/                 proposals (v1, v2), research blueprints, this handoff
```

Key concepts:

- **p (0..4)** is the scroll position in "worlds": 0 About, 1 Path (globe), 2 Work, 3 Side, 4 Contact. `HubController` sums section progress into `goalP`; `live.p` eases toward it; the camera keys off `p`.
- **`uProj[6]`** picks one of six Work terrains on hover: aegis, apex, navy, dc, kodu, credit (index 5).
- **Inner routes** (`/work/*`, `/writing/*`, `/colophon`, `/now`) show the stage as a thin "room strip". `splashAt(x01)` ripples it.
- **Particle grammar:** `verb('gather'|'splash'|'scan', opts)` fires events; `setVerb('drift'|'melt'|..., level)` sets levels. Under reduced motion both are no-ops. Meanings: gather = verified, drift = idle, swarm = agents working, melt = stress, splash = an event, trails = time, links = lineage, scan = audit.

## 5. Stage invariants and how to test them

Every engine or camera change must keep all of these. `npm run qa:stage` checks them automatically once the harness lands (section 6).

| Invariant | How to check |
|---|---|
| Intro: particles form the name, then hand off to the `<h1>`; never two names visible at once | Poll `#about .hero-name` opacity and the overlay SVG name; both > 0.1 only during `land`/`settle` |
| Intro finishes ≤ 5.5 s on software GL (classic engine) | `__stage.events`, phase `done` |
| Globe aim: a picked city faces the camera exactly | `__stage.flyTo(i)`, wait for `live.transit < 0.005`, `__stage.aimError() ≤ 0.03` rad (currently 0.0000) |
| Pin hover and click | Hover `pinScreen(i)` → `body.pin-hover`; click → `live.city === i` |
| Pick-hold: clicking a ledger row holds that city during the smooth scroll | Poll `live.city` every 50 ms during the scroll |
| Reduced motion: stills only | Emulate `reducedMotion: 'reduce'`; two canvas captures 1 s apart are identical |
| Room strip and splash on inner routes | `/colophon`: canvas not empty; `splashAt(0.3)` changes the left half within 300 ms |
| Work terrain hover for all six rows, including index 5 | Hover `.row[data-proj]`, canvas differs |
| No hydration errors, no console errors | Console on `/`, `/now`, `/colophon`, `/work/aegis-credit`, `/writing/*` |
| No horizontal overflow at 320, 390, 768, 1440 | `scrollWidth ≤ clientWidth` |
| Classic fallback | `?engine=classic` honoured; a missing `EXT_color_buffer_float` forces classic |
| Camera fallback | `?camera=linear` reproduces the old camera exactly |

QA URLs: add `?qa` to expose `window.__stage` in production builds. `?engine=classic|sim`, `?tier=1..4`, `?camera=linear`, `?director` (dev only).

## 6. Where things stand

### Done and committed

| Commit | What |
|---|---|
| `bc70186` | Base site: stage, intro, hub, case studies, SEO |
| `2db421c` | `docs/REVAMP_PROPOSALS_V2.md` |
| `f5a3ea1`, `727c21c` | "Aegis: risk" / "Aegis: credit" naming, credit case study, sixth terrain, `splashAt` |
| `bd40513`, `fe070ef` | Phase 1: `/now` lab notebook, activity seismograph, since-last-visit, VaR essay with four widgets, audit fixes (pushed to origin) |
| `d98be78` | Phase 2 P0: engine seams, classic/sim flag, grammar API, `window.__stage`, Playwright pinned |
| `8e97276` | Phase 2 P2 + P3: spline camera, `shots.json`, lens keyframes, spring; dev-only director mode |

`d98be78` and `8e97276` are **local only, not pushed**.

### Stopped mid-way when Claude handed off (uncommitted)

The two Claude workers building P1 and P4 were stopped on purpose at about 03:56 CET on 14 December 2026, before they reported. Their files are on disk and uncommitted. `git status` showed exactly this at handoff:

```
 M components/stage/sim/index.ts
?? components/stage/sim/compute.ts
?? components/stage/sim/shaders/
?? components/stage/sim/targets.ts
?? components/stage/sim/tiers.ts
?? scripts/perf-stage.mjs
?? scripts/qa-stage.mjs
?? scripts/qa/
```

(Also uncommitted, and meant to stay: this handoff pack, `GEMINI.md`, `.agents/`, `.agent/`. The owner chose to keep everything local for now.)

- **P1, GPU simulation** (`components/stage/sim/**`): WebGL2 MRT ping-pong, tiers, targets, sim and render shaders. Never tested end to end. It may not compile. Treat every line as a draft.
- **P4, QA and perf harness** (`scripts/qa-stage.mjs`, `scripts/perf-stage.mjs`, `scripts/qa/`): its last note said the globe-aim check was passing on the classic engine (about 3.6 minutes on software GL). The other nine checks had not finished. `docs/research/phase2-baseline.json` was not written.
- Because `sim/index.ts` is modified, the classic engine could be affected if `createSimBody` throws in a way `engine.ts` does not catch. Confirm `/` still loads with the default engine before anything else.

If these files exist, review them against `docs/research/phase2-blueprint.md` (sections P1 and P4) before running anything. If they are broken beyond a quick fix, `git stash` them and rebuild from the blueprint.

### Known gaps from the verified work

- Director mode: handle dragging, Shift-drag, Delete, `[` `]` keys and Copy JSON were not tested. Panel spacing is loose (site CSS leaks into it). The production check (`grep -rl "director:shots" .next/static` must find nothing) has not been run.
- Camera: pick-hold was not re-tested after the spline change; place 6 was not aim-tested at 390 px.
- Nothing has been tested on Safari, Firefox, a real iPhone or a mid-range Android. Software-GL headless QA is not enough for later phases.

### Waiting on the owner (do not invent)

- Public email and `public/cv.pdf`
- The "what I'm looking for next" sentence
- Confirm or delete the line in `content/projects/aegis-credit.mdx` that says parts were written with AI coding agents
- A portrait photo (Phase 3 intro), city photos (Phase 3 dioramas), one track with stems (Phase 5 mixing desk)
- Phase 6 choice of wild-tier item (proposal: `llms.txt` first)

## 7. How to work (the method that produced the work so far)

This is the loop Claude used. Follow it for every phase.

1. **Plan before code.** For each phase, write a blueprint in `docs/research/phaseN-blueprint.md`: what the code allows (read it first), decisions with reasons, exact contracts (TypeScript signatures) between packages, work packages with the exact files each one creates or edits, merge order, acceptance tests. Use a planning-tier model and do not edit code in this step.
2. **Read the real code first.** Never assume an API. Check `node_modules/next/dist/docs/` for Next, `node_modules/three/` for three.js. Quote the actual line you depend on.
3. **Pin contracts first.** A serial package (P0) lands the shared types and seams, with the old behaviour unchanged. Commit it.
4. **Parallel packages own disjoint files.** No two agents ever edit the same file. Shared files (`package.json`, `bridge.ts`) are edited only by the orchestrator or the P0 package. In Antigravity, run parallel agents from the Agent Manager, each in its own git worktree or on its own file set.
5. **Every package ships behind a flag** with an instant fallback (`?engine=classic`, `?camera=linear`). The default flips only after QA passes on both paths.
6. **Each package verifies itself** before reporting: `npx tsc --noEmit`, `npm run lint`, `npm run check-glsl`, the relevant `check:*` script, and a headless browser check of its own acceptance tests. Reports list what was **not** verified, plainly.
7. **Orchestrator verifies again**, then commits only that package's files (`git add <paths>`, never `git add -A` while other agents are writing).
8. **Visual audit** with a cheap model: screenshots at 1440, 390 and 320 of every changed page; overflow, overlap, contrast (≥ 4.5:1), focus rings, console errors. Fix with minimal edits.
9. **Final gate** (section 9), then one commit per phase, then push when the owner agrees.
10. **Report honestly:** what changed, what passed with numbers, what was not tested.

Prompts that worked well for builders (adapt the paths):

> Implement package **P1** of `docs/research/phase2-blueprint.md`. Read the whole blueprint first, then AGENTS.md and GEMINI.md. Edit or create ONLY these files: … Do not touch: … Implement the contracts exactly. Hard rules: … Verify with: … Do not commit. Final message: terse list of changes, results with numbers, anything not verified.

## 8. The plan from here

### Phase 2 finish (engine and camera)

0. **Confirm the site still runs.** With the dev server up, load `/` and `/colophon` with the default engine and with `?engine=classic`: the intro plays to the end, no console errors, `__stage.engine === 'classic'` (use `?qa`). If the uncommitted `sim/index.ts` breaks startup, make `createSimBody` return `null` again until P1 is finished.
1. **Review P4 (harness).** It must: launch Chromium via `scripts/qa/lib.mjs` (cached browser path above), accept `--engine=classic|sim`, `--only=<check>`, `--out=<dir>`, run the ten checks in blueprint P4, exit non-zero on failure, and skip sim checks cleanly when sim is unavailable. Run `npm run qa:stage -- --engine=classic` three times warm; record intro `done` ms and the 28 aim errors in `docs/research/phase2-baseline.json`. Commit `scripts/qa*`, `scripts/perf-stage.mjs` and the baseline.
2. **Review P1 (sim).** Check against the blueprint: capability checks return `null` (classic) on failure; intro block copied verbatim from `shaders/particles.vert.ts` with a source-lines comment; same uniform names; MRT RGBA32F ping-pong with scissor rows; snap pass under reduced motion; `dispose()` frees all targets; ripple `uRipX`/`uRipAge` kept for splash; gather, drift, splash, melt, scan real; swarm, trails, links no-ops; density compensation (`uDensity = 26000/n`). Then run `npm run qa:stage -- --engine=sim` with `?tier=1`, and `npm run perf:stage` on the real GPU. Budgets: sim T2 dt p90 ≤ 1.3 × classic p90; GPU ≤ 6 ms; sim pass ≤ 1 ms at T2. Commit `components/stage/sim/**`.
3. **Director production check:** `npm run build`, then `grep -rl "director:shots" .next/static` must print nothing.
4. **Stage C:** set `DEFAULT_ENGINE = 'sim'` in `components/stage/body.ts` (one line). Re-run QA on both engines, then the full gate. If anything regresses, leave it `'classic'` and record why.
5. **Visual audit** at 1440, 390, 320 on `/`, `/work/aegis-credit`, `/colophon`, `/now`, with `?engine=sim` and `?engine=classic`.
6. Commit: `Phase 2: GPU sim engine on by default, QA harness, baseline`. Ask the owner before `git push`.

### Phase 3: the first 30 seconds (shots 0 to 6, v2 §2.2, §3.1, §3.2)

Write `docs/research/phase3-blueprint.md` first. Expected packages:

- **P0 seams:** a `SetId` and per-set target loading in `organism.ts`/`sim/targets.ts`; shots for 0 to 6 added to `shots.json` as non-integer knots (director mode is the editor); a `detours` schema (reserved in `shots.ts`).
- **Depth pipeline (needs the owner's portrait and city photos):** `scripts/depth.py` or `scripts/depth.mjs` runs Depth Anything V2 Small at build time on the owner's machine → `public/depth/<name>.png` (16-bit or 8-bit, ≤ 150 KB) plus a resized colour image. A `sampleDepth(img, depth, n)` target builder turns them into particle targets. If photos are not supplied, ship nothing for this package and say so; do not use stock or generated faces.
- **Shot 0 cold open:** drift in darkness → gather into the portrait relief → collapse into the name → existing `<h1>` hand-off (keep the intro invariants; the name stage stays verbatim).
- **Shot 1 hero:** slow push-in; each rotating role (`components/hub/roles.ts`) fires a small `verb('splash')`.
- **Shot 2 crane:** knots that crane up and tilt ~90° so the globe rises from below.
- **Shot 3 travelling:** great-circle comets with *trails* between cities (trails become real here: a short history buffer or ribbon geometry), whip pans with sprite stretch along screen velocity (motion blur).
- **Shot 4 arrival:** dolly zoom already exists in `camera.ts`; add the city diorama rising from the globe (needs city photos).
- **Shot 5 Frankfurt now:** slow orbit; live day/night terminator from the client clock (sun position computed locally).
- **Globe atmosphere:** Rayleigh rim shell and population-weighted city-light particles on the night side (data: a small static list of cities with populations, sourced and committed).
- **Shot 6 dive:** fall through the globe into Work; globe *melts* into the terrain.
- **Optics (v2 §1.4):** circle-of-confusion sprite sizing (uses `uDof`, `uFocus` already plumbed), motion blur stretch, grain tied to camera speed. Bloom only on meaningful events.
- **Accessibility:** every shot has a reduced-motion still; a "skip to text" route; focus order follows the camera order.
- Acceptance: all stage invariants; intro ≤ 5.5 s software GL and ≤ 4.5 s mid-range Android (owner tests on device); no new layout shift.

### Phase 4: Work districts with real data (v2 §3.3, §4.3)

One landscape with six districts; the camera flies between them. Data must come from the owner's repos or committed snapshots, with sources:

- **Aegis: risk:** the real VaR ridge from `public/data/aegis-var.json`, confidence drag, breach *splash*, Basel zone bands. Reuse `components/widgets/var/stats.ts` (verified by `check:var`).
- **Apex Arena:** order-book canyon from the JS port in a Web Worker; order fill *splash*; "crash on cue" and "replay" printing the same hash. Confirm the JS port exists in the Apex repo before planning; if not, scope down.
- **Naval telemetry:** synthetic sensor field, **labelled synthetic**, with a threshold control.
- **Data-centre finance:** towers from real capital stacks (reuse `DscrWidget` maths); rate-shock slider melts DSCR breaches.
- **Kodu:** two rails and a bridge; balanced debits and credits as *links*. Never open Kodu's `.env`.
- **Aegis: credit, the Verification Chamber (v2 §4.3):** pipeline as a tracking shot, the repair loop, verifier rings that *scan*. Facts from `docs/research/credit-and-aegis-facts.md` only.
- Swarm (boids) becomes real here for "agents at work".
- Acceptance: each district has a DOM text equivalent; numbers match their source scripts; perf within budget at T1.

### Phase 5: completes the film (v2 §3.4 to §3.6, §5)

- Side rooms: darkroom (owner photos), mixing desk (owner's stems via Web Audio), jiu-jitsu swarms, teaching constellation, reading room (book list from a committed snapshot, not a live Notion call).
- Sound as physics: one sound per verb; off until the visitor turns it on; remembered.
- Contact reveal: pull back to show every set as constellations; the contact line, CV and "next" sentence at the centre **only once the owner supplies them**.
- "Stress-test this page" in 3D (melt everything, chromatic aberration, verified content stays lit, recover with gather).
- Receipts layer: `R` draws *links* from numbers to their sources.
- Lighting by visitor local time; Android haptics (say iOS has none).

### Phase 6: one wild-tier item (v2 §6)

Prototype as a throwaway first, then ask the owner. Recommended order: `/llms.txt` (static, easy, sourced answers) → trailer (Playwright video + ffmpeg at build time) → the rest. A live MCP endpoint needs a server; this site is static, so that needs an owner decision on hosting before any code.

## 9. Verification gate (run before every commit)

```bash
npx tsc --noEmit
npm run lint
npm run check-glsl
npm run check:camera
npm run check:var
npm run check:now
npm run qa:stage -- --engine=classic
npm run qa:stage -- --engine=sim
npm run build
```

Plus, by grep: no `href="#"` anywhere; no `—` (em dash) in `content/`; `site.email` still undefined unless the owner supplied it; `grep -rl "director:shots" .next/static` prints nothing.

Plus a visual audit (screenshots at 1440, 390, 320) of every page the phase changed, and a real-GPU perf run for engine changes.

## 10. Commits and pushing

- Small, package-sized commits with plain messages: `Phase 3 P2: shot 2 crane and globe rise`.
- Claude's commits carry a `Co-Authored-By: Claude …` line. For Gemini's commits, use whatever attribution the owner prefers; do not copy Claude's line.
- `main` tracks `origin/main` on https://github.com/priyanshu-mishra/Portfolio. Push only with the owner's yes.
- After code changes, `graphify update .` if graphify is installed.

## 11. Pitfalls already hit (save yourself the time)

- `next dev` caches CSS edits under Turbopack; hard-refresh if a `globals.css` change does not appear.
- The Next dev badge ("N", bottom-left) overlaps content in screenshots. It is dev-only; do not "fix" it.
- Breach dates in the VaR data: a row's date is the forecast date; the breach happens on the next trading day. Use the stored breach flags, never recompute from rounded numbers.
- Software GL (SwiftShader) is slow: the intro takes about 5–6 s there. Run heavy browser checks one at a time; several parallel SwiftShader browsers starve each other and cause false failures.
- `organism.ts` geometry was built for exactly 26,000 particles; `buildTargets(n)` now scales the terrain grid and globe sampling. Any new shape must also scale with `n` and reduce exactly to the old output at 26,000.
- The intro chunk in `sim/shaders/chunks.ts` is a copy of the classic one. Any intro change must be made in both, and both files say so.
- Camera rig pose must stay piecewise-linear through `rigAt(p)`; only camera position and look-at follow the spline. Breaking this breaks city aim.
