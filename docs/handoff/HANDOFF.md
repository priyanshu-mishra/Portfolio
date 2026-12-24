# Handoff

Written 22 December 2026, updated 24 December, on branch `the-record`. For any coding agent (Claude, Gemini or other) or a human. It replaces the 14 December handoff, kept in `archive/` for history.

## Where things stand

- Work happens on `the-record`; `main` is what is published. The site is live at https://priyanshu-mishra.github.io/Portfolio/ through `.github/workflows/pages.yml`, which also rebuilds every morning so the list of blog posts stays current. The repo is public, so commit nothing private.
- The published site is a static export (`npm run build:pages` with `SITE_URL` set). The folder in the address comes from `SITE_URL`. A path written by hand in code (`/data/…`, `/forms/…`) gets the folder from `scripts/pages.mjs`; a link inside the site uses `next/link`. For priyanshumishra.com: change `SITE_URL` in the workflow, add `public/CNAME`, set the domain in the repository's Pages settings.
- The five sections and the eight project rooms are rebuilt. `LOG.md` has one entry per step: what changed, why, what was removed and how it was checked.
- 23 December: a new opening, a network hero, a globe that answers the pointer, project previews, eight side-quest rooms and a blog (log entries 7 to 10). Direction: `docs/CREATIVE_DIRECTION.md`.
- Later on 23 December: living forms, horizons between sections, Work on one dated thread, Better with Less, and nine new side-quest rooms in place of one (log entry 11). Spec: `docs/specs/2026-12-23-living-forms.md`.
- 24 December: plain-language copy, AI and AI safety in the hero, Veritas, a public repository per side quest, publishing files (log entry 12). Fonts in a room need `preload: false`, or every room page fetches them.
- Later on 24 December: Hum it, new hero scenes, a CV page (log entry 13), then a live site for every side quest, a shorter opening, and a log and agent instructions in every related repository (entry 14).
- The spec for the 22 December build is `docs/specs/2026-12-22-the-record.md`. Static prototypes are in `prototypes/the-record/`.

## What the owner asked for (22 December 2026, summarised)

1. Open on a black universe, a science-fiction explosion, then pure white and a particle hero that shows who they are, with a few links.
2. Path: a dense point-cloud globe with places, routes and cinematic moves.
3. Projects: the colour-changing particles combined with the 3D scenes, changing on hover, and a full stylised look inside each project.
4. Side quests: a polymath's playground.
5. Polish and test every part. Placeholder writing is welcome where something is missing, and the owner will replace it.
6. A log, a handoff, reviews at each step and proper version control. Then more ideas.

City photos from the internet had to go. The owner's face appears only as dots.

## Rules that must hold

`AGENTS.md` has the full list and applies to every agent. The ones that bite most often:

- Every number has a source in the repo. No invented facts. Never write the "what I'm looking for next" line, and never fake a CV.
- GLSL `smoothstep(a, b, x)` has literal edges with `a < b` (`npm run check-glsl`). Never `normalize` a vector that may be zero.
- No `#` links, no generic cards, no skill bars, nothing from the old priyanshumishra.com.
- Do not push, install packages or launch the domain without the owner's yes.
- Last on 24 December: solid scenes for three projects, the blog moved to its own repository and site (Loose threads), and a kit section seen through a real lens (entry 16).
- Afternoon of 24 December: the kit became a photographic desk that gathers from the site’s dots, and the blog was redesigned around one thread, with four new posts (entry 17). This replaced the lens effect of entry 16.
- `?engine=classic`, `?camera=linear` and reduced motion must keep working.

## How the site works

One canvas stays mounted for the whole visit. Scroll position becomes `p` from 0 (About) to 4 (Contact), and `p` decides camera, colours and particle shape.

| To change | Go to |
| --- | --- |
| What the page and the canvas tell each other | `components/stage/bridge.ts` (`live`) |
| Frame loop and opening timeline | `components/stage/engine.ts` |
| Camera and object placement (`POSE`, `WORK_POSE`, `ROOM_SHOT`) | `components/stage/camera.ts` |
| Particle colours per section, project and toy | `components/stage/worlds.ts` |
| Particle shapes that hold still | `components/stage/forms.ts`, `form-data.ts` |
| Particle shapes that move | seeds in `components/stage/living.ts`, motion in `sim/shaders/motion.ts` (one function per form), inputs in `living-drive.ts` |
| The horizon between sections | `components/stage/horizon.ts` |
| Work: pinned list and what opens when | `components/hub/Work.tsx`, `turn()` in `HubController.tsx`, the line in `ribbon.ts` |
| The hero's graph | `content/network.ts` (data), `components/stage/network.ts` (drawing), `components/hub/NetworkMap.tsx` (links) |
| Globe surface and how it answers the hand | `components/stage/globe-surface.ts`, `globe.ts` |
| Side-quest rooms | `content/rooms.ts` (list), `components/rooms/<slug>/`, `components/side/Shelf.tsx` (the way in) |
| Project previews | `components/hub/preview/`, recorded by `scripts/record-previews.mjs` |
| Articles | Not here: the `loose-threads` repository. This site lists them through `lib/articles.ts`, which asks the blog for `articles.json` once an hour and falls back to `content/articles.json` (`npm run snapshot:articles` refreshes that copy). Pictures: `public/blog/`, made by `scripts/blog-prints.mjs`; a post newer than the saved list uses the blog’s own copy |
| The kit section | `content/kit.ts` (words, tools, where each was used), `components/kit/`: `models.ts` (devices), `sample.ts`, `scene.ts` (light, averaging, dots into desk), `Kit.tsx`. Textures, lamp and plants are CC0 files from Poly Haven, listed in `public/desk/README.md`. It has its own canvas and is not one of the stage’s worlds; `live.hold` rests the stage while it covers the screen |
| Solid objects | `work-models.ts` (projects), `toys.ts` (playground), `city-model.ts` (cities) |
| Project controls | `components/stage/WorkDeck.tsx` |
| Playground controls and drum machine | `components/side/` |
| Page colours | `app/globals.css`: `data-proj` and `data-toy` blocks. Every hub section also carries its own colours through `data-world` |
| Copy | `content/`, project rooms in `content/projects/*.mdx` |

### Traps

- **React Compiler.** It caches reads of module objects. A component that renders `live.something` directly never repaints. Copy the value into `useState` and update that. This broke every project readout until 22 December.
- **Stale CSS in development.** After a scripted edit to `globals.css`, append a newline to force a rebuild.
- **Colour specificity.** Page colours double an attribute selector (`body[data-proj][data-proj="1"]`) to beat the section colours.
- **Two copies of the project list.** `content/network.ts` repeats titles and threads because client code cannot import `lib/content`. `npm run check:network` fails if they drift.
- **A new side quest** needs a row in `content/rooms.ts`, a loader in `RoomShell.tsx`, a drawing in `components/side/spines/`, an entry in `Shelf.tsx`, a check in `check.mts` and a cut title font in `public/fonts/spines/`.
- **A new project** has an index (`terrainIndex`) that must exist in `WORK_FORMS` (engine), `ON_THREAD` (living-drive), `WORK_POSE` and `ROOM_SHOT` (camera), `PROJECT_COLORS` (worlds), `NAMES` (WorkDeck), `make` (work-models), the size of `uProj` and the `data-proj` colours. A missing `ROOM_SHOT` throws every frame.
- **One dev server per folder.** Stop it before `npm run build`.

## Drafts

Drafts live in the blog’s repository (`draft: true`). Nineteen posts, all published. The owner should still read the nine newest, because they are in his voice.

## Checks before a commit

```bash
npx tsc --noEmit && npx eslint . && npm run check-glsl
npm run check:camera && npm run check:var && npm run check:now && npm run check:network
npm run qa:stage -- --gpu --engine=sim --only=routes,terrain,console
npm run qa:stage -- --gpu --engine=sim --only=overflow,reduced,fallback,pin,pickhold
npm run qa:stage -- --gpu --engine=sim --only=aim --vp=desktop   # about 110 s, allow 200
npm run qa:stage -- --gpu --engine=sim --only=aim --vp=mobile
npm run qa:stage -- --gpu --only=intro                            # run alone, it measures time
npm run qa:stage -- --gpu --engine=classic --only=routes,terrain,console,overflow,reduced
```

Then click every control you touched and confirm that both the scene and the text change. The harness does not do that. Look at 1440 px and 390 px. At the end of a step, stop the dev server, run `npm run build`, start `production` from `.claude/launch.json` and run `npm run perf:stage`.

Not tested so far: real phones, Safari, Firefox and screen readers.

## Waiting on the owner

- Read the seven published posts.
- A licence for the seventeen side-quest repositories; they have none.
- Listen to every room that makes sound. Levels were measured, but nobody has heard them.
- `public/cv.pdf`. The CV link appears on its own once the file exists.
- One or more tracks in `public/audio/`, and photographs in `public/photos/`. The contact sheet appears on its own; a track still needs a player.
- The "what next" sentence.
- A yes to connect priyanshumishra.com.

## Prompt to start another agent

```text
Read docs/handoff/HANDOFF.md, then AGENTS.md, then the last two entries in LOG.md.
You are on branch the-record. Do not push, install packages or switch branches.
Task: <one task>.
Before editing, tell me which files you will change. Afterwards run the checks in the handoff, click every
control you touched, add a LOG.md entry and commit only your files. Say plainly what you did not verify.
```

## Coming back to Claude

Ask it to read this file and the newest `LOG.md` entries, then compare `git log` with the log before starting. Anything committed without an entry gets reviewed first.
