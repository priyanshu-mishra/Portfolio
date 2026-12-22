# Handoff

Written 22 December 2026, on branch `the-record`. For any coding agent (Claude, Gemini or other) or a human. It replaces the 14 December handoff, kept in `archive/` for history.

## Where things stand

- All work is local on `the-record`. Nothing is pushed. `main` is also ahead of GitHub. The repo is public, so commit nothing private.
- The five sections and the six project rooms are rebuilt. `BUILD_LOG.md` has one entry per step: what changed, why, what was removed and how it was checked.
- The spec is `docs/specs/2026-12-22-the-record.md`. Static prototypes are in `prototypes/the-record/`.

## What the owner asked for (22 December 2026, summarised)

1. Open on a black universe, a science-fiction explosion, then pure white and a particle hero that shows who they are, with a few links.
2. Path: a dense point-cloud globe with places, routes and cinematic moves.
3. Projects: the colour-changing particles combined with the 3D scenes, changing on hover, and a full stylised look inside each project.
4. Side quests: a polymath's playground.
5. Polish and test every part. Placeholder writing is welcome where something is missing, and the owner will replace it.
6. A log, a handoff, reviews at each step and proper version control. Then more ideas.

City photos from the internet had to go. The owner's face appears only as dots.

## Rules that must hold

`GEMINI.md` has the full list and applies to every agent. The ones that bite most often:

- Every number has a source in the repo. No invented facts. Never write the "what I'm looking for next" line, and never fake a CV.
- GLSL `smoothstep(a, b, x)` has literal edges with `a < b` (`npm run check-glsl`). Never `normalize` a vector that may be zero.
- No `#` links, no generic cards, no skill bars, nothing from the old priyanshumishra.com.
- Do not push, install packages or launch the domain without the owner's yes.
- `?engine=classic`, `?camera=linear` and reduced motion must keep working.

## How the site works

One canvas stays mounted for the whole visit. Scroll position becomes `p` from 0 (About) to 4 (Contact), and `p` decides camera, colours and particle shape.

| To change | Go to |
| --- | --- |
| What the page and the canvas tell each other | `components/stage/bridge.ts` (`live`) |
| Frame loop and opening timeline | `components/stage/engine.ts` |
| Camera and object placement (`POSE`, `WORK_POSE`, `ROOM_SHOT`) | `components/stage/camera.ts` |
| Particle colours per section, project and toy | `components/stage/worlds.ts` |
| Particle shapes | `components/stage/forms.ts`, `form-data.ts` |
| Solid objects | `work-models.ts` (projects), `toys.ts` (playground), `city-model.ts` (cities) |
| Project controls | `components/stage/WorkDeck.tsx` |
| Playground controls and drum machine | `components/side/` |
| Page colours | `app/globals.css`: `data-proj` and `data-toy` blocks |
| Copy | `content/`, project rooms in `content/projects/*.mdx` |

### Traps

- **React Compiler.** It caches reads of module objects. A component that renders `live.something` directly never repaints. Copy the value into `useState` and update that. This broke every project readout until 22 December.
- **Stale CSS in development.** After a scripted edit to `globals.css`, append a newline to force a rebuild.
- **Colour specificity.** Page colours double an attribute selector (`body[data-proj][data-proj="1"]`) to beat the section colours.
- **One dev server per folder.** Stop it before `npm run build`.

## Drafts

Placeholder writing shows in development and is left out of production builds (`lib/drafts.ts`). Set `NEXT_PUBLIC_SHOW_DRAFTS=1` to include it.

- Three notes in `content/writing/` with `draft: true`. Their facts come from the project pages. The wording is not the owner's yet. Set `draft: false` to publish.
- One `draft` line per toy in `content/side.ts`, each naming what belongs there.

## Checks before a commit

```bash
npx tsc --noEmit && npx eslint . && npm run check-glsl
npm run check:camera && npm run check:var && npm run check:now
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

- Edit or replace the drafts.
- `public/cv.pdf`. The CV link appears on its own once the file exists.
- One or more tracks in `public/audio/`, and photographs in `public/photos/`. The contact sheet appears on its own; a track still needs a player.
- The "what next" sentence.
- A yes to push, and later to move the domain.

## Prompt to start another agent

```text
Read docs/handoff/HANDOFF.md, then GEMINI.md, then the last two entries in docs/handoff/BUILD_LOG.md.
You are on branch the-record. Do not push, install packages or switch branches.
Task: <one task>.
Before editing, tell me which files you will change. Afterwards run the checks in the handoff, click every
control you touched, add a BUILD_LOG entry and commit only your files. Say plainly what you did not verify.
```

## Coming back to Claude

Ask it to read this file and the newest `BUILD_LOG.md` entries, then compare `git log` with the log before starting. Anything committed without an entry gets reviewed first.
