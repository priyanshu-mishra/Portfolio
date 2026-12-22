> Closed on 22 December 2026. Newer work is in `BUILD_LOG.md`.

# Progress log

The running record of the work. **Read the latest entry at the start of every session; add an entry at the end of every session** (and before any long pause). Newest entry at the top. Keep each entry short and factual. Never delete old entries.

Entry template:

```
## YYYY-MM-DD HH:MM CET · <agent and model> · <phase / package>
Done: <what changed, with file paths and commit hashes, or "uncommitted">
Verified: <each check run, with its result and numbers>
Not verified: <plainly>
Open issues: <bugs, doubts, decisions needed>
Waiting on owner: <only items that block work>
Next step: <the exact next action, specific enough that a fresh session can start on it>
```

---

## 2026-12-14 17:45 CET · Antigravity (Gemini) · Globe micro-flag polish & Phase 6 auto-generated trailer complete (local)

Done:
- Kept all commits local on `main` (`HEAD = f091e66`, 21 commits ahead of `origin/main`); handoff pack (`.agent/`, `.agents/`, `GEMINI.md`, `docs/handoff/`) remains untracked.
- `5c063a4` (Globe micro-flag polish):
  - Created `components/stage/flags.ts` exporting `flagSvg(country)` (minimal 16×11 inline SVG flags for all 9 Path countries).
  - Removed the 3-sector `plinth` ring geometry/shaders from `components/stage/diorama.ts` and removed the dual concentric pulsing `halo`/`halo2` rings from `components/stage/globe.ts` (added `pinHemi(i)`).
  - Mounted `.pinflag` beside the active city pin in `components/stage/engine.ts` with smooth hemisphere/transit opacity fade, clamping, and hover avoidance (`app/globals.css` styling + reduced-motion transition rule).
- `f091e66` (Phase 6 trailer):
  - Created `docs/research/phase6-blueprint.md` and `scripts/record-trailer.mjs` (`"record:trailer"` script in `package.json`), capturing a choreographed 30 s Metal-GPU WebGL walkthrough via Playwright + `ffmpeg` into `public/trailer.mp4` (`1280×720`, 30 fps, `29.97 s`, `5.2 MB`) and `public/trailer-poster.jpg` (`112 KB`).
  - Built `components/chrome/TrailerModal.tsx` (native `<dialog>`, lazy video mount, poster, download link) and `components/chrome/TrailerButton.tsx`, wired `<TrailerModal />` + `openGraph.videos` into `app/layout.tsx`, reduced-motion prompt into `components/hub/About.tsx`, CTA into `components/hub/Contact.tsx`, action into `components/chrome/PaletteBody.tsx`, Colophon note (`app/colophon/page.tsx`), `public/llms.txt` line, and styles in `app/globals.css`.

Verified (all post-`f091e66` edits):
- Static & unit checks: `npx tsc --noEmit`, `npm run lint` (`0` errors/warnings), `npm run check-glsl` (`50` literal `smoothstep` calls / `43` files), `npm run check:camera` (`16/16`), `npm run check:var`, `npm run check:now` — all PASS.
- `qa:stage` **10/10 PASS on both engines**:
  - `classic`: `intro done@4565 ms`, `aim <= 0.0005` desktop / `0.0002` mobile rad, `reduced` `0 / 1.54e-6 / 2.31e-6` & verb diff `0`, `terrain` `0.1561–0.2883`, `0` errors, `0` overflow, fallback PASS.
  - `sim`: `intro done@4709 ms`, `aim <= 0.0005` desktop / `0.0002` mobile rad, `reduced` `0 / 0 / 0` & verb diff `0`, `terrain` `0.1564–0.2875`, `0` errors, `0` overflow, fallback PASS.
- Production build & greps: `npm run build` compiled `20/20` static pages cleanly; `grep -rl "director:shots" .next/static`, `href="#"`, and em-dashes in `content/` all clean; `public/trailer.mp4`, `public/trailer-poster.jpg`, and `public/llms.txt` verified.
- Visual audit (`scratch/audit-phase6.mjs` at 1440, 390, 320 px): `0` console errors, `0` overflow; inspected PNGs confirming crisp floating SVG flags beside pins without rings, reduced-motion About banner (`bannerVisible: true`), and 16:9 `TrailerModal` (`readyState: 4`, `29.97 s`) + extracted trailer frames.

Not verified:
- Physical Android hardware haptics (`navigator.vibrate`) and live physical phone Safari/Chrome framerate.
- Pushing `main` to `origin/main` or deploying to static hosting.

Open issues:
- None blocking; owner assets still intentionally absent (`public/cv.pdf`, real audio stems, photography contact sheet, "what I'm looking for next" line).

Waiting on owner:
- Approval to `git push` local commits (`21` commits on `main`) and/or supply optional assets (`cv.pdf`, audio stems, personal photos, "next" sentence).

Next step:
- Preview on `http://localhost:3000` (daemon running) or push `main` when ready.

---

## 2026-12-14 16:15 CET · Antigravity (Gemini) · Owner feedback polish, Phase 5 & Phase 6 (`/llms.txt`) complete (local)

Done:
- Kept all Phase 3–6 commits local (`main` at `59e15ea`), not pushed to `origin`. Handoff pack (`GEMINI.md`, `docs/handoff/`, `.agent/`, `.agents/`) remains untracked.
- `ce3a07c` (Owner feedback polish):
  - Added owner-supplied `site.email = 'priyanshu.mishra.info@gmail.com'` (`content/site.ts`), unlocking `EmailAction` on Contact and Copy Email in Command Palette.
  - Added `--skyline-boost` in `scripts/depth.py` to suppress the flat harbor water ramp and enhance tower contrast; regenerated `public/depth/city-new-york-depth.png` (10.3 KB) with crisp One WTC & Manhattan skyline relief.
  - Added `flag` triples on all 11 places in `content/path.ts`, national-colour concentric pulse halos & active pin tinting in `globe.ts`, country-to-country comet colour gradients in `trails.ts`, a 3-sector glowing Country Flag Plinth Ring + subtle tint in `diorama.ts`, and `.flagbar` stripes in `Path.tsx` & Path HUD in `HubController.tsx`.
  - Added `uniformForeground` portrait sampling (`depth.ts`, `intro.ts`) and `PORTRAIT_LINGER = 0.68 s` (`engine.ts`, `intro.css`), plus `IntersectionObserver` `body[data-hero="1"]` in `HubController.tsx` & `app/globals.css` so top-left `header.bar .who` hides while `#about .hero-name` is visible and reappears on scroll.
- `cea0595` (Blueprint): wrote `docs/research/phase5-blueprint.md`.
- `b04fb4b` (Phase 5 P0): built opt-in Web Audio `components/stage/soundscape.ts` + Android `vibrateTap`, `lib/prefs.ts` sound storage, `components/chrome/SoundToggle.tsx` in `Header.tsx`, and Palette action (`PaletteBody.tsx`).
- `c0aea91` (Phase 5 P1): built `components/chrome/StageControls.tsx` (`data-time` local-time grade, `Shift+S` 3D stress test + `camera.ts` tremor + aberration, `R` SVG provenance receipts overlay), mounted in `app/layout.tsx`, styled in `app/globals.css`, and added Palette triggers.
- `9b21c4a` (Phase 5 P2): built `side-set.ts` (36 audio petals, jiu-jitsu pressure orbits, 30-node AI safety cohort constellation), `contact-set.ts` (hub-only `room < 0.05` world constellations), 3-band placeholder synth mixer (`audio.ts`, `SideMixer.tsx`, `Side.tsx`), 11 Path city depth plates in `app/side/page.tsx`, and `<StressButton />` + email on `Contact.tsx`.
- `59e15ea` (Phase 6): published static `public/llms.txt` and documented instruments/sound/Android-only haptics on `app/colophon/page.tsx`.

Verified (all post-`59e15ea`):
- Static & unit checks: `tsc --noEmit`, `eslint` (`0` errors/warnings), `check-glsl` (`50` literal `smoothstep` calls / `42` files), `check:camera` (`16/16`), `check:var`, `check:now` — all PASS.
- `qa:stage` **10/10 PASS on both engines**:
  - `classic`: `intro done@4513 ms`, `aim <= 0.0005` desktop / `0.0002` mobile rad, `reduced` `0 / 1.5e-6 / 0` & verb diff `0`, `/colophon` strip `control 0.00%`, `terrain` `0.1562–0.2881`, `0` console errors, `0` overflow (`320–1440 px`), fallback PASS.
  - `sim`: `intro done@4717 ms`, `aim <= 0.0005` desktop / `0.0002` mobile rad, `reduced` `0 / 0 / 7.7e-7` & verb diff `0`, `/colophon` strip `control 0.00%`, `terrain` `0.1564–0.2874`, `0` console errors, `0` overflow (`320–1440 px`), fallback PASS.
- Metal GPU `perf:stage` (`Apple M4 Pro`): desktop `sim T2 dt p90` `3.7` ms (vs `classic` `3.0` ms, `1.23× <= 1.3×`), `gpu p50` `1.00` ms, `sim pass` `0.214` ms; phone-sim (`390×844 dpr 3`) `sim T2 dt p90` `1.8` ms (vs `classic` `2.5` ms), `gpu p50` `0.86` ms, `sim pass` `0.208` ms.
- Visual audit (`audit-phase5.mjs` across desktop `1440` & mobile `390/320`): `0` console errors, `0` overflow; screenshots inspected via `read_file` confirming crisp portrait silhouette, single hero name on `/`, boosted NYC 3D skyline + country flag plinths/halos, Side petals & city plates, Contact constellation & Email link, Stress-test & Receipts overlay.
- `npm run build`: `20/20` static pages built cleanly; greps clean (`director:shots` absent in `.next/static`, no `href="#"`, no `—` in `content/`, `site.email` set, `public/llms.txt` 5.4 KB).

Not verified: Safari, Firefox, physical iPhone, physical Android (Vibration API), screen readers, audio hardware playback verification.

Open issues: None (`npm run dev` running on http://localhost:3000).

Waiting on owner: review of the live site (`http://localhost:3000`) and permission to `git push` when ready; optional Phase 5 audio track stems (`public/audio/`), `public/cv.pdf`, or "what I'm looking for next" copy if desired later.

Next step: Await owner feedback or push approval, or prototype Phase 6 trailer/WASM if requested.

---

## 2026-12-14 15:15 CET · Antigravity (Gemini) · Part A (12 real depth maps) & Phase 4 complete (local)

Done:
- Kept all Phase 3 & Phase 4 commits local (`main` at `ed1d258`), not pushed to `origin`. Handoff pack (`GEMINI.md`, `docs/handoff/`, `.agent/`, `.agents/`) remains untracked.
- `a5b82fe` (Phase 3 photo upgrade): ran `scripts/depth.py` (`depth-anything/Depth-Anything-V2-Small-hf`, `HF_HUB_DISABLE_XET=1`) on the owner's portrait and 11 city photos (`public/depth/{portrait,city-bhubaneswar,city-abu-dhabi,city-new-york,city-mumbai,city-frankfurt,city-london,city-detroit-flint,city-athens,city-tbilisi,city-singapore,city-istanbul}-{depth.png,color.webp}`, 6.0–70.7 KB each, all <= 150 KB). Registered all 12 slugs in `AVAILABLE_DEPTH_ASSETS`, added `prefetchDepthAsset` / `peekDepthAsset` / `maxGrid` capping / edge-weighted `sampleDepth()` (`components/stage/depth.ts`, `sets.ts`), wired async portrait relief into `intro.ts`, upgraded `diorama.ts` to 4,500 RGB-tinted particles (`aColor`), fixed same-tick `gather -> hold -> fly` transition in `engine.ts`, and closed `r.page` before launching `r2` in `scripts/qa-stage.mjs` `checkIntro()`.
- `1fab8c0` (Blueprint): wrote `docs/research/phase4-blueprint.md`.
- `bfb30d0` (Phase 4 P0–P1): added `live.workCtrl` & `setWorkCtrl` and removed the `swarm`/`links` unimplemented warning in `components/stage/bridge.ts`; implemented real boids `swarm.ts` (320 points: Credit 3-issuer lanes, Apex canyon bursts, Kodu cross-rail packets, orbital swarm) and animated `links.ts` (up to 360 `LineSegments`).
- `07dadf4` (Phase 4 P2): built all 6 architecturally distinct 3D Work districts (`components/stage/districts.ts`: Aegis: risk VaR ridge + real breach pillars + Basel bands; Apex Arena order-book canyon + order/crash/replay; Naval telemetry sonar sweep + 28 spikes + threshold disc; Data-centre finance 13 three-stratum towers + 1.20x covenant plane; Kodu twin rails + parabolic liquidity bridge; Aegis: credit Verification Chamber with 8 archive slabs, sliding as-of wall, 3 kernel nodes, 9 verifier rings + repair loop, and approval gate) and mounted into `components/stage/engine.ts`.
- `522ee98` (Phase 4 P3): added `components/stage/WorkDeck.tsx` (editorial hairline controls, explicit simulation/illustrative disclosures, `aria-live` DOM readouts) + `setProj` in `bridge.ts`, mounted on `app/work/[slug]/page.tsx` and compactly in `components/hub/Work.tsx`, synced `VarWidget.tsx` & `DscrWidget.tsx`, and styled `.work-deck` in `app/globals.css`.
- `ed1d258` (Phase 4 polish): switched canyon/tower/archive boxes to `NormalBlending` with tuned opacity (`0.24`–`0.58`) to eliminate additive blowout, increased city silhouette edge weighting in `depth.ts`, and replaced `renderHud()` with `emit('hud')` in `HubController.tsx` `setProj`.

Verified:
- Static checks after `ed1d258`: `tsc --noEmit`, `eslint` (0 warnings/errors), `check-glsl` (49 smoothstep calls with literal edges in 39 files), `check:camera` (16/16), `check:var`, `check:now` all passed.
- Full 10-check `qa:stage` at `522ee98` (prior to `ed1d258` polish): `classic` 10/10 PASS (`done@4475 ms`, aim max `0.0006/0.0002 rad`, terrain diffs `0.1562–0.2882`, 0 errors/overflow); `sim` 10/10 PASS (`done@4553 ms`, aim max `0.0005/0.0002 rad`, terrain diffs `0.1563–0.2873`, 0 errors/overflow).
- Post-polish `qa:stage --only=intro,reduced,routes,terrain,console` after `ed1d258`: `classic` 5/5 PASS (`done@4426 ms`, reduced diff `~0`/verb `0`, routes PASS, terrain `0.1562–0.2880`, console 0 errors) and `sim` 5/5 PASS (`done@4546 ms`, reduced diff `0`/verb `0`, routes PASS, terrain `0.1566–0.2875`, console 0 errors).
- Metal GPU `perf:stage` (`Apple M4 Pro`, at `522ee98`): desktop `sim T2 dt p90` `2.5` ms vs `classic` `2.8` ms, `gpu p50` `0.88` ms, `sim pass` `0.200` ms; phone-sim (`390×844 dpr 3`) `dt p90` `2.4` ms vs `2.2` ms, `gpu p50` `1.03` ms, `sim pass` `0.210` ms.
- Visual audit (`audit-phase4.mjs` at `1440`, `390`, `320` px across portrait, city dioramas, all 6 Work districts, Work rooms, and `?shots=legacy`): 0 console errors, 0 horizontal overflow; screenshots inspected via `read_file`.
- `npm run build` after `ed1d258`: 20/20 static pages built cleanly; greps clean (`director:shots` absent in `.next/static`, no `href="#"`, no `—` in `content/`, `site.email` undefined).

Not verified: Safari, Firefox, physical iPhone, physical Android, screen readers; full 10-check `aim`/`pin`/`pickhold`/`overflow`/`fallback` subset re-run after `ed1d258` (they passed 10/10 at `522ee98`, and `ed1d258` did not touch camera/aim/pin/CSS rules).

Open issues: None blocking Phase 5 (`npm run dev` running on http://localhost:3000).

Waiting on owner: review of the live site (`http://localhost:3000`), permission before any `git push`, plus Phase 5/personal inputs when ready (side-room audio track with stems, public email, CV, "what I'm looking for next" sentence).

Next step: Start Phase 5 (`docs/handoff/HANDOFF.md` §8): plan Side rooms (darkroom, mixing desk, jiu-jitsu swarms, teaching constellation, reading list snapshot), Web Audio verb soundscape, 3D stress test & receipts layer, and Contact reveal.

---

## 2026-12-14 05:27 CET · Antigravity (Gemini) · Phase 3 complete (local)

Done:
- Pushed Phase 2 (`fe070ef..fbb5d12 main -> main`). Kept all Phase 3 commits local (`d572433`..`a3602b1`), not pushed.
- `d572433` (Blueprint): wrote `docs/research/phase3-blueprint.md`.
- `1b0fed6` (P0): snapshotted 1,250 Natural Earth 1:50m cities (`content/data/cities.json`, `scripts/snapshot-cities.mjs`), set up `.venv` + `requirements.txt` (`torch` 2.15.0, `transformers` 5.27.1, `pillow` 13.0.0) + `scripts/depth.py` (`Depth-Anything-V2-Small-hf`), ignored `.venv/` in `.gitignore` & `eslint.config.mjs`, added `components/stage/sets.ts`, `Detour` validation in `shots.ts`, `cityFrom`/`camSpeed`/`shotsMode` (`?shots=legacy`) in `bridge.ts`, and `?camera=linear` integer-knot filter + `setDetour` in `camera.ts`.
- `57119fd` (P1): built `components/stage/depth.ts` (`sampleDepth`, `proceduralRelief`, `loadDepthAsset` manifest), `components/stage/diorama.ts` (Shot 4 tangent city reliefs), Shot 0 relief scatter into `aFrom` (`intro.ts`), mounted diorama in `globe.ts`.
- `4c231d3` (P2): built `components/stage/atmosphere.ts` (Rayleigh rim shell) and `components/stage/city-lights.ts` (1,250 Natural Earth night-side lights), added bounded (<= 0.016 rad) Shot 5 Frankfurt orbit in `camera.ts`.
- `35a8b85` (P3): built `components/stage/trails.ts` (Shot 3 great-circle flight comets + real `trails` verb), wired into `globe.ts` and `engine.ts`.
- `c9db471` (P4): added role-change `verb('splash')` in `RoleRotator.tsx`, `p=0.55` crane & `p=1.55` dive knots in `shots.json`, updated `scripts/check-camera.mjs`, added Shot 6 `diveMelt` in `sim/index.ts`.
- `a3602b1` (P5): added `uCamVel` motion-blur stretch & event-only (`scan`/`splash`) bloom in `sim/shaders/render.*` + `--grain-boost` in `engine.ts`/`app/globals.css`, plus `<a className="skip" href="#main-content">Skip to text</a>` in `app/layout.tsx` targeting `#main-content` across all `<main>` pages.

Verified:
- Static checks: `tsc --noEmit`, `eslint` (0 warnings/errors), `check-glsl` (42 smoothsteps in 35 files), `check:camera` (16/16; segment speed uniformity worst 0.25% cam / 0.74% look), `check:var`, `check:now` all passed.
- `qa:stage` 10/10 PASS on both engines: `classic` (`done@4358 ms`, desktop aim max `0.0005` rad / mobile `0.0002` rad, reduced diffs `~0`, terrain 0–5 diffs `0.1359–0.1605`) and `sim` (`done@4487 ms`, desktop aim max `0.0005` rad / mobile `0.0002` rad, reduced diffs `0 / 0 / 7.7e-7`, terrain 0–5 diffs `0.1360–0.1603`).
- Metal GPU perf (`Apple M4 Pro`): `sim T2` desktop `dt p90` `2.2` ms vs `classic` `2.1` ms, `gpu p50` `0.82` ms, `sim pass` `0.191` ms; phone-sim (390×844 dpr 3) `dt p90` `4.6` ms vs `4.6` ms, `gpu p50` `0.98` ms, `sim pass` `0.205` ms.
- Phase 3 visual audit & checks (Metal): 24/24 views OK (`1440/390/320` × `sim/classic` × `/, /work/aegis-credit, /colophon, /now`), Frankfurt globe diorama + Rayleigh rim + night-side city lights + great-circle comet trail inspected via screenshots, `Skip to text` visible with `2px solid` outline on Tab and moves focus to `#main-content`, `?shots=legacy` verified (`0` errors).
- `npm run build` (20/20 static pages); greps clean (`director:shots` absent in `.next/static`, no `href="#"`, no `—` in `content/`, `site.email` undefined).

Not verified: Safari, Firefox, real iPhone, mid-range Android, screen readers; real photo inference run of `scripts/depth.py` (uses procedural heightmap placeholders until owner portrait & city photos are supplied).

Open issues: None blocking Phase 4 (`next dev` was stopped cleanly before `npm run build`).

Waiting on owner: portrait photo and city photos (run `.venv/bin/python scripts/depth.py --input ... --name portrait` / `city-<id>` and register slugs in `AVAILABLE_DEPTH_ASSETS`), email, CV, "what I'm looking for next" sentence, AI-agents line in `content/projects/aegis-credit.mdx`, a track with stems (Phase 5), Phase 6 choice, and approval to push Phase 3 when ready.

Next step: Start Phase 4 (Work districts with real data, `docs/handoff/HANDOFF.md` §8): check whether the Apex Arena JS order-book port exists in its repo, then write `docs/research/phase4-blueprint.md`.

---

## 2026-12-14 04:54 CET · Antigravity (Gemini) · Phase 2 finish

Done:
- `81b3025` (P4): updated `scripts/qa/lib.mjs`, `scripts/qa-stage.mjs` (0 lint warnings, added 320 px overflow check), `scripts/perf-stage.mjs` (added `simMsP50 <= 1` ms budget), and recorded `docs/research/phase2-baseline.json`.
- `7235fdc` (P1): reviewed, verified, and committed `components/stage/sim/**`. Kept `introPending -> 256` cap in `components/stage/sim/tiers.ts` (`384²` setup at 6× CPU throttle measured 437.9 ms > 80 ms budget).
- `476a1c0` (P3): isolated director panel CSS classes (`.d-row`, `.d-grid`, `.d-knots`, `.d-err`, `.d-hint`) in `components/stage/director/panel.ts`.
- `fbb5d12` (Stage C): flipped `DEFAULT_ENGINE = 'sim'` in `components/stage/body.ts` and added `overflow-wrap: anywhere` to `.tufte code` in `app/globals.css` (fixing 320 px overflow on `/work/aegis-credit`).
- All commits kept local; not pushed; handoff pack (`GEMINI.md`, `docs/handoff/`, `.agents/`, `.agent/`) left untracked.

Verified:
- Static checks: `tsc --noEmit`, `eslint` (0 warnings), `check-glsl` (30 smoothsteps), `check:camera` (15/15), `check:var`, `check:now` all passed.
- Default selection: Metal `/` -> `sim` (T2, 65,536, 0 errors); SwiftShader `/` -> `classic` auto-fallback (26,000, 0 errors).
- `qa:stage` 10/10 PASS on both engines after Stage C flip: `classic` (`done@4374 ms`, warm baseline `[4374, 4378, 4381]` ms, IoU `0.910`, aim max `0.0005`/`0.0002` rad) and `sim` (`done@4503 ms`, IoU `0.911`, aim max `0.0005`/`0.0002` rad, reduced-motion diffs `0`). Post-`globals.css` `qa:stage --engine=both --only=overflow,console` passed all checks.
- Metal perf (`Apple M4 Pro`): `sim T2` desktop dt p90 `3.8` ms vs classic `3.5` ms, gpu p50 `0.61` ms, sim pass `0.205` ms; phone-sim dt p90 `3.8` ms vs `3.8` ms, gpu `0.88` ms, sim pass `0.212` ms.
- P1 acceptance: luminance delta −5.27%..+3.63% (`inkRatio` 0.996–1.111) and `0.0` px globe disc delta across T1–T3; `melt`, `scan`, `gather`, runtime `3 -> 1` tier drop, and double `WEBGL_lose_context` passed.
- Director smoke-test (`/?qa&director`): scrub, `K`, `[` `]`, handle drag, Shift-drag, `Copy JSON`, `Delete`, `Reset`, and non-director isolation all passed.
- Visual audit: 24/24 views OK (`/`, `/work/aegis-credit`, `/colophon`, `/now` × `1440/390/320` × `sim/classic`).
- `npm run build` (20/20 static pages); greps clean (`director:shots` absent in `.next/static`, no `href="#"`, no `—` in `content/`, `site.email` undefined).

Not verified: Safari, Firefox, real iPhone, mid-range Android, screen readers.

Open issues: None blocking Phase 3 (`next dev` was stopped cleanly before the final `npm run build`; start `npm run dev` once at the start of the next session).

Waiting on owner: portrait photo and city photos (Phase 3 depth pipeline), email, CV, "what I'm looking for next" sentence, AI-agents line in `content/projects/aegis-credit.mdx`, a track with stems (Phase 5), Phase 6 choice, and approval to push `main`.

Next step: Start Phase 3 by writing `docs/research/phase3-blueprint.md` per `docs/handoff/HANDOFF.md` §7–8 and `docs/REVAMP_PROPOSALS_V2.md` §2.2, §3.1, §3.2.

---

## 2026-12-14 03:59 CET · Claude Code (Opus 5.5 orchestrator, Sonnet workers) · handoff to Gemini

Done:
- Phase 1 shipped and pushed (`bd40513`, `fe070ef`).
- Phase 2: P0 seams (`d98be78`) and P2 camera spline and P3 director mode (`8e97276`), both committed locally, not pushed.
- P1 (GPU sim) and P4 (QA harness) were partly written and then stopped on purpose; their files are uncommitted drafts.
- This handoff pack (`docs/handoff/`, `GEMINI.md`, `.agents/skills/`, `.agent/workflows/`) is uncommitted. The owner asked to keep everything local for now.

Verified: P0, P2 and P3 checks as recorded in `docs/handoff/HANDOFF.md` §6. City aim error 0.0000 rad on 16 picks at 1440 and 10 at 390. `check:camera` 15/15.

Not verified: P1 and P4 at all; director handle drag, Delete, `[` `]`, Copy JSON; pick-hold after the camera change; anything on real devices, Safari or Firefox.

Open issues: the P1 edit to `components/stage/sim/index.ts` may affect startup on the default (classic) engine; confirm `/` loads before anything else.

Waiting on owner: email, CV, the "what I'm looking for next" sentence, the AI-agents line in the credit case study, portrait, city photos, a track with stems, Phase 6 choice. None of these block Phase 2.

Next step: Phase 2 finish, step 0 in `docs/handoff/HANDOFF.md` §8: confirm the site still runs, then review and finish P4, then P1.
