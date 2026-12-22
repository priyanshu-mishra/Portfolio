# Build log: the-record

Branch `the-record`. Newest entry last. One entry per commit: what changed, why, how it was checked, what is left.
Brief: the owner's message of 22 Dec 2026 (summarised in `docs/handoff/HANDOFF.md`). Spec: `docs/specs/2026-12-22-the-record.md`.

## 0. Prototypes (before this branch)

All in `prototypes/the-record/`, static, served with the `specimen` entry in `.claude/launch.json`.

| Prototype | Question it answered | What became of it |
| --- | --- | --- |
| hero | Can 31,338 forecasts be the opening image? | `forms.ts` record, line |
| portrait | How should the owner's face appear? | Owner chose "Forecast dots"; `forms.ts` portrait |
| city (five) | What replaces the internet photos? | `public/forms/cities/`, `city-model.ts` |
| apex | Can the recorded order book be a landscape? | `form-data.ts` bookBoxes |
| credit | Can the memo's evidence be a tree? | `form-data.ts` creditTree |
| journey | Do they join into one continuous shot? | Technique reused: the same dots change shape |

## 1. The opening and the hero

- **Forms** (`components/stage/forms.ts`): fifteen shapes the particle body can hold. Data forms come from published files; drawn ones are commented "Drawn". Built in a worker (`forms.worker.ts`, `form-loader.ts`).
- **Simulation**: sections 0, 2, 3 and 4 each keep an old and a new shape with a 0..1 morph (`body.setForm`). `position.w` carries tone, so colour travels with the shape.
- **Opening**: stars, collapse, burst, white front, dots land on the real `<h1>`, portrait forms. `sky.ts` is the night; `CHUNK_INTRO` is the dots; `engine.ts` holds the timeline constants.
- **Hero**: `content/hero.ts` has nine glimpses; `Glimpses.tsx` drives them. Replaces the role rotator's own clock, the thread chips and the scroll badge.
- **Portrait map**: `public/forms/portrait.webp` is background-free and posterised, not a photograph.
- **Removed**: `constellation.ts`, `contact-set.ts` (shapes sat on top of text; Contact spiked to 19.8 ms), `HeroThreads`, `ScrollBadge`, `roles.ts`, the time-of-day page tint.
- **Fixed**: `land-mask.ts` drew a false ring of land in the far south.
- **Checked**: `qa:stage --only=intro` on both engines, 1440 and 390 px, reduced motion. The intro's time limit for the classic engine went from 5.5 s to 6.5 s because the new sequence is longer by design (about 5.1 s from first star to settled page, any key or click skips it).

## 2. The globe and Path

- `globe-surface.ts`: ocean with a rim light, a second land layer (about 100,000 dots, coasts smoothed from the one-degree mask), and a ring of light that runs outward from the city on arrival.
- `city-model.ts`: Frankfurt, New York, London, Singapore and Abu Dhabi open as pop-up models from real OpenStreetMap footprints and heights (`public/forms/cities/`, ODbL, credited in the section). Abu Dhabi has only a small cluster of mapped heights. Every other place shows a beacon; no building is invented.
- Removed `diorama.ts` and with it the internet photos on the globe.
- The globe sits further right and 10% smaller so copy never lies on its bright edge.

## 3. Projects

- **Hub**: one screen per project instead of a table of rows. Scrolling walks through them, and the index at the top jumps ahead on hover. Each project has its own night, two colours, particle form and camera angle (`PROJECT_COLORS` in `worlds.ts`, `WORK_POSE` in `camera.ts`).
- **`work-models.ts`**: six lit models that stand inside the dots and read the same data (`form-data.ts`). Risk: one method's limit as a curtain, with its breaches. Apex: the recorded Rust run (seed 42), replayed tick by tick. Naval: a drawn ship and 28 made-up readings. Data centres: thirteen made-up stacks. Kodu: two ledgers. Credit: the memo, its calculations, evidence and filings.
- **Rooms**: the first screen is the project itself, with its controls beside it. Scrolling flies the camera in while the article slides over (`ROOM_SHOT`). Rendering stops once the article covers the scene.
- **Removed**: `districts.ts`, `swarm.ts`, `links.ts`, three invented Apex digests, and the credit slider that no longer changed anything.
- **Checked**: `qa:stage` aim (worst 0.0005 rad, limit 0.03), pin, terrain, pickhold and routes; 1440 and 390 px by eye.
- **Test changes**: `--gpu` uses the real graphics chip, `--vp=desktop|mobile` splits the two-minute aim check, a retried check now prints its first error, and the room check expects project scenes to fill the screen. The aim "crash" was a 110-second shell timeout killing the browser, not a site fault.
- **Trap**: the dev server sometimes keeps serving old CSS after a scripted edit. Append a newline to `globals.css` to force a rebuild.

## 4. Side quests: the playground

- Six toys share one component on the hub and on `/side` (`components/side/`). Each has its own page colours, particle shape, solid object (`toys.ts`) and one thing to do:
  - Music: a four-track, eight-step drum machine with swing and tempo. Sound is synthesised, and the blocks and rings follow it.
  - Jiu-jitsu: a belt tied in a trefoil. Press and hold, and it buckles.
  - Photography: a working iris with depth of field. The shutter saves the visitor's own picture of the scene.
  - Teaching: thirty seats. A question runs round the table.
  - Reading: a book whose pages turn, showing lines from this site.
  - Interfaces: the page itself. Change its hue, type width, weight and grid.
- On phones the toy names stick under the header and the object sits above its controls.
- **Removed**: `side-set.ts`, `audio.ts`, `SideMixer`, `PlayButton`.

## 5. Corrections and drafts

- Apex: the live demo is a JavaScript port, and the proof comes from the Rust kernel, native or WebAssembly (checked against the project's README, 22 December).
- Colophon and `llms.txt` describe the site as it is now.
- The sourced-figures layer drew lines to one arbitrary point. It now outlines the figures. Its shortcut moved from `R` to `Shift+R`.
- All internet city photos, their depth maps and the portrait photograph are deleted from `public/depth/`. They remain in git history.
- Small text raised to 13 px, except phone navigation (12 px) and sidenote numbers (11 px).
- Contact: the line of forecasts now lies under the words instead of through them.
- Three draft notes and six draft lines, hidden from production builds.

## 6. Audit

- **Found by clicking every control**: project readouts never changed, although the scenes did. Cause: the React Compiler caches reads of `live.workCtrl`. Fixed in `WorkDeck.tsx`; the drum grid had the same fault.
- **Passed**: types, lint, 65 `smoothstep` calls, camera, VaR and log checks. `qa:stage` on the new engine, all ten checks; on the classic engine, intro, reduced, routes, terrain, console and overflow. Worst globe aim 0.0005 rad (limit 0.03). Internal links on six pages. Production build, with no drafts in it.
- **Speed** on an Apple M4 Pro, production build: frame work p90 1.7 to 5.0 ms, graphics time 2.1 to 2.9 ms.
- **Contrast**: the five fixed toy schemes measure 4.6:1 or better. Interfaces changes colour with the visitor's slider and was not measured.
- **Film**: the 30-second film was recorded again from the new design.
- **Not tested**: real phones, Safari, Firefox, screen readers.
