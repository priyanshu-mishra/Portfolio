# Build log: the-record

The one log for this repository. Newest entry last. Add an entry at every stage of work: what changed, why, how it was checked, what was not checked, what is left.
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

## 7. The cosmos, the network and the living globe (23 December 2026)

Direction: `docs/CREATIVE_DIRECTION.md`. Built by one lead and five Sonnet agents, each owning separate folders.

- **Opening**: a flight, not an explosion. Stars hold real positions in a tunnel and pass the camera; a spiral galaxy grows ahead; its dots gather, link into a network, and light opens from the centre node to the white page. About 7.5 s, and any click, key or scroll skips it. The first stars are drawn by a small inline canvas before the main code loads. The old opening multiplied each star's position by its own depth, so nothing ever moved on screen.
- **Hero**: the first glimpse is a graph of everything on the site (`content/network.ts`): threads, projects, places, toys and rooms. Every named node is a link. Pointing at one lights its links. Names are placed by rank and never overlap. The portrait is a faint ghost far behind it, and the last glimpse.
- **Globe**: land under the pointer rises and warms, the map grid shows around the hand, dragging has momentum (touch too: sideways turns, upright scrolls), a click sends a ring across the land, and pointing at a pin draws the flight there with its distance. City models are 30% smaller.
- **Classic engine**: could not hold any form, so the network drew over a sphere. It now carries the network positions as an attribute.
- **Fixed on the way**: network names stayed on screen over the globe with reduced motion; the pin label ran off the right edge; the cursor's ripple could get a negative radius.
- **Test change**: the intro limit went from 6.5 s to 8 s on purpose, with the longer sequence.

## 8. Eight side quests

One folder each in `components/rooms/`, listed in `content/rooms.ts`, served at `/side/<slug>`. Every room is its own chunk; the shared stage sleeps while one is open (`live.hold`). `check.mts` in a folder tests that room's logic.

| Room | What it is |
| --- | --- |
| Sympathetic | Seven played strings and thirteen that answer, by exact ratio. Physical modelling in an AudioWorklet. |
| Offbeat | A sixteen-step groovebox where timing is drawn in milliseconds. WAV export. |
| The record | Aegis's 1,741 days as a groove. The wiggle is the return, the spacing is the limit, a nick is a breach. |
| Darkroom | Compose, expose, develop, dodge and burn. |
| Position | Jiu-jitsu as a graph of 17 positions and 61 moves, with drawn figures and seeded rounds. |
| Careful what you ask for | Five grid worlds with real Q-learning. The obvious reward trains the loophole. |
| Small rules | Particle life, on WebGPU where the browser has it. |
| Every book | A library of every possible page, by exact arithmetic. |

- **The shelf** (`components/side/Shelf.tsx`): eight spines, each in its room's paper and type. Title fonts are cut to the letters of the title (`public/fonts/spines/`).

## 9. Writing

- Posts have sources, two-way citations, a contents list, computed figures and thread filters. `/feed.xml` carries published posts.
- Three drafts, visible in development only. `docs/writing/`: the decision to keep the site as home and use Substack for excerpts, the prompt for new posts, topic ideas and a claim ledger per draft.
- `what-a-99-var-promises` now says its capital multipliers are the 1996 ones and gives the current range.

## 10. Projects, final checks (23 December 2026)

- **See-through rooms**: the opaque sheet over a project's scene is gone. Text sits in one column on a soft shade that hugs each run (`Shade.tsx`, `room.css`). Worst text contrast measured over the moving scenes: 5.18:1 (six scroll depths per room, so a sample).
- **Previews**: pointing at a project with a live demo shows a recording of the real site; touch screens get a poster that plays on tap; "Try it here" opens the live demo inside the room. Nothing loads from github.io before that press. Recorded by `scripts/record-previews.mjs`. Naval telemetry, data-centre finance and Kodu have no live demo, so they show their scene and no card.
- **Writing pages** hide the stage and now also put it to sleep (`StageRest.tsx`). `qa:stage` routes asserts that; before, it expected particles there.
- **Speed**: the shelf's drawings are about half the page's elements and were restyled on every colour change. `content-visibility: auto` skips them off screen. Frame work at 1440 px, tier 2, went from p50 4.1 / p90 9.3 ms to 2.0 / 7.1 ms. That is still above the 22 December figures (p90 up to 5.0 ms). Graphics time 1.7 to 2.9 ms. Apple M4 Pro, other programs running.
- **Film**: recorded again, and it now shows the new opening and the shelf.
- **Passed**: types, lint, 74 `smoothstep` calls, camera, VaR, log, network and writing checks, all eight rooms' own checks, `qa:stage` on both engines (new: all ten checks; classic: all but fallback and pickhold), production build with no drafts in it. All eight rooms can be tabbed through with no trap, no unnamed control and no console error.
- **Known**: `small-rules/gpu.ts` imports `@vgpu/wgsl`, which comes in through `vgpu` and is not listed in `package.json`.
- **Not tested**: real phones, Safari, Firefox, screen readers, sound by ear, saved PNG and WAV files.

## 11. Living forms, one thread, sixteen side quests (23 December 2026, later)

Spec: `docs/specs/2026-12-23-living-forms.md`. One lead; the new rooms and Better with Less were built by Sonnet agents, one folder each.

- **Hero aspects**: the still shapes became small simulations. Form textures now hold seeds, and `sim/shaders/motion.ts` turns them into positions every frame. Risk is 1,741 real trading days as sand against a limit you can move; Markets is a flock that panics; Sea is a woodcut wave; Sound a Chladni plate; Mat a throw in stages that you scrub; Light a camera obscura with Frankfurt upside down.
- **Path**: no globe outline before you reach it. The network's dots wind into the ball, and night rises as a curved horizon tied to the scroll. Every section boundary has its own hour (`horizon.ts`).
- **Work**: one run-through instead of two. A pinned list, oldest first, on a lit line; the open project follows the scroll, hover shows a scene without opening it. New scenes for Aegis: risk (a vessel whose wall is the limit, thorns where it broke), Apex Arena (the order book as a stadium), Naval telemetry (signal ridges) and the resting state of Aegis: credit.
- **Better with Less**: new project, room, preview, chart and facts file.
- **Side quests**: Position (jiu-jitsu) removed. Nine new rooms: Tells, One line, Loud letters, Bank run, Window seat, Marbling, Crease, Slingshot, What time is it.
- **Removed**: the solid objects for the risk, Apex and naval scenes, and the second list of projects.
- **Test change**: `qa:stage` terrain now rests on the Work heading before each hover, because the list is pinned and a project opens by scroll.
- **Passed**: types, lint, build (38 pages, no drafts), 106 `smoothstep` calls, camera, VaR, network, every new room's own check. `qa:stage`: new engine all ten checks (aim at desktop size, worst error 0.0005 rad); classic intro, reduced, routes, terrain, console and overflow. On the production build, all 16 rooms and four other pages at 1440 and 390 px: no error, no sideways overflow, no unnamed control; no keyboard trap in the rooms.
- **Speed**: frame work p50 0.2, p90 3.4 ms at 1440 px; graphics 1.5 to 2.9 ms. Apple M4 Pro only.
- **Not tested**: real phones, Safari, Firefox, screen readers, slower graphics chips, any sound by ear, most file downloads. In Crease, paper passes through itself at deep folds.
- **Film** recorded again (`record-trailer.mjs` now opens projects by their own link).

## 12. Plain words, AI and AI safety, Veritas, sixteen repositories (23 to 24 December 2026)

One lead; the hero scenes, One line and Tells were built by agents, one folder each.

- **Copy**: every visible line rewritten in a plain first-person student voice. The jiu-jitsu toy is gone.
- **Hero**: AI and AI safety replace Sea and Mat. Risk is a sun whose spokes are 1,741 real trading days, Markets is two tides pushing on a price, Photography is Frankfurt at night going in and out of focus. Simulations that need the last frame run in `living-sim.ts`; stills for reduced motion are in `living-still.ts`.
- **Veritas**: project, page, interactive headline piece and scene (index 7). Described as a student team without names.
- **Better with Less** is described as the owner's own work, on his instruction.
- **Blog**: in the menu, on the home page, and all seven posts published.
- **Contact**: a new call to action in place of the source and date lines.
- **Cursor**: the dot is a native cursor image, so it has no delay; its ink follows the background under it.
- **Tells**: four styles, 29 moves, training, ladder, two players, gamepad and touch.
- **One line**: 31 instruments (24 recorded, CC0, listed in `public/audio-kits/LICENSES.md`), eight bands, a cut-paper stage. `land.ts` removed.
- **Repositories**: each side quest has its own on GitHub, made by `scripts/export-rooms.mjs`. The code here is the original. After changing a room, export it again.
- **Screens**: all pages checked at 390 and 1440 px; rooms, projects, posts and other pages also at 820, 844x390 and 2560 or 3440 px.
- **Publishing**: `/llms.txt` is generated from the content; manifest, security headers and cache headers added.
- **Speed**: every side quest page was preloading the fonts of all sixteen rooms (2.7 MB). Room fonts now use `preload: false`: One line's largest text went from 16.8 s to 3.2 s on a slowed phone (4x CPU, 1.6 Mbit/s). First paint on other pages is about 1 s there. The home page's largest text on a first visit waits for the opening, 11.9 s on the same profile.
- **Lighthouse** (accessibility, best practices, SEO): home 95/100/100, a post 96/100/100, a project 100/100/100, before two small fixes. The contrast warnings on the home page are false: the tool cannot see the canvas behind the text.
- **Passed**: types, lint, 96 `smoothstep` calls, all content and room checks, build (47 pages), `qa:stage` new engine all ten checks, classic intro, reduced, routes, terrain, console and overflow. No broken internal link.
- **Not tested**: real phones, a real gamepad, Safari, Firefox, screen readers, any sound by ear.
- **History**: the internet city photos, a plain portrait photo and the first trailer were removed from all local commits; none had been pushed. Commit ids after `63ac211` changed, so older notes in `docs/` name ids that no longer exist. Full backup: `Portfolio-before-photo-cleanup-2026-12-24.bundle`, one folder up.

## 13. Hum it, new hero scenes, previews for every project, a CV page (24 December 2026)

- **Hero**: Risk is 1,741 marbles, one per trading day, falling on a glass loss limit; Sound is brass chimes cut to their notes; Photography is a lens taken apart. Lit objects come from `gloss.ts` and `hero-models.ts`.
- **Work**: newest first. Naval telemetry and Veritas have solid scenes (`work-solids.ts`), and all eight projects have a hover preview. `record-previews.mjs` records the scene itself for projects with no public demo. The order on the thread lives in `ON_THREAD` (`living-drive.ts`) and must match `projectsByDate`.
- **Hum it** (`/side/hum`) replaces Sympathetic, which now redirects. No repository of its own yet. It imports One line's sample table, so an export has to copy that file.
- **CV** (`/cv`, text in `content/cv.ts`): facts already on the site only; `?for=risk|software|ai` gives a tailored version; prints on one A4 page.
- **Blog**: three posts on AI release rules, tests that are noticed, and the gap between private and public models.
- **Review fixes**: name, search and sound in the phone header of inner pages; the hero strip follows its walk and has Pause on phones; Path is reachable by keyboard; search matches whole word starts; network names stay off the introduction; share image for each project and post; the page reads without JavaScript; larger touch targets; wording slips.
- **Passed**: types, lint, 105 `smoothstep` calls, all room and content checks, build (69 pages), `qa:stage` classic intro, pin, reduced, routes, terrain and overflow, and nine of ten on the new engine. `pickhold` failed once in the full run and passed three times out of three alone; the hold lasts under a second, so a stalled frame can break it. 40 pages at 1440 and 390 px: no error, no sideways overflow, no broken internal link.
- **Left as they are**: the opening (about 7.6 s on a first visit) and the ten roles, both asked for by the owner.
- **Not tested**: real phones, Safari, Firefox, screen readers, any sound by ear, a real person humming.

## 14. Live sites for the side quests, a shorter opening, logs everywhere (24 December 2026)

- **Hum it** has its own repository, `hum-it`. **Live sites**: all sixteen side quests, and the retired Sympathetic strings, are published at `https://priyanshu-mishra.github.io/<repo>/`. A push to a repository runs its checks, builds and publishes. Each room here now links to its own site and its code; `llms.txt` lists both.
- **Tells** is marked `own: true` in `scripts/rooms-info.mjs`. Its repository leads from now on, because the owner wants to develop it as a game of its own, and the export skips it.
- **Log and instructions**: this file moved from `docs/handoff/BUILD_LOG.md` to `LOG.md`. The rules in `GEMINI.md` moved to `AGENTS.md`, and `CLAUDE.md` and `GEMINI.md` point to it. The same pair of files was added to all seventeen side-quest repositories and to aegis, Apex-Arena, agentic-credit-platform, better-with-less-demo, Kodu and Veritas.
- **Veritas**: `popup.js` was removed from its repository at the owner's request.
- **Opening**: about 5.3 s from click to finished page, down from about 7.6 s. The constants are on one line in `engine.ts`.
- **False or loose claims corrected**: Hum it said its rules were written by hand and that sound is never saved (a finished piece can be); the forecasts post said one dot each; "no score is kept" (Slingshot keeps a best); instrument count 30, not 31; dot count up to 147,000, not 262,000; 1,712 and 1,741 days on the same page. `check:network` now runs in every build, as the colophon says.
- **Fixed**: the picture strip on inner pages ran through the text while scrolling; headings on the home page slid under the menu labels; "Copy my email" pushed its neighbours aside; CV tabs were hard to read when they wrapped; the CV's projects were out of date order; two rooms' headers collided with their titles.
- **Passed**: types, lint, 105 `smoothstep` calls, all room and content checks, build (69 pages), `qa:stage` on both engines (aim at desktop size only), 40 pages at 1440 and 390 px. Seventeen live sites at both sizes: no errors, no sideways overflow.
- **Not tested**: real phones, Safari, Firefox, screen readers, sound by ear, real humming.
- **Known and open**: on a phone, a gap shows in Work before each scene arrives; four project previews replay the site's own drawing; the project page's proof sits below the first screen; the Path list is squeezed beside the globe.

## 15. The owner's choices: a shorter home page and a plan for Tells (24 December 2026)

- **Asked with choices, answered**: shorter Work on phones, six side quests on the home page, a plan for Tells before any building, and leave the Veritas history as it is. The question about project pages, previews, blog order and ownership lines was skipped, so nothing there was changed.
- **Work on phones** (`globals.css`, `HubController.tsx`): less empty space before each project, and a project keeps its scene until the next one takes over. The scene used to switch off between the two.
- **Home shelf** (`Shelf.tsx`, `Side.tsx`): One line, Tells, Hum it, Darkroom, Careful what you ask for and The record. All sixteen stay on `/side`. The phone home page went from 24.5 to 21.6 screens.
- **Tells**: `docs/PLAN.md` in its own repository. It also names a bug found by reading: a two-player match overwrites the remembered habits. That bug is in the copy here too, and is not fixed.
- **Passed**: types, lint, build (69 pages), `qa:stage` on both engines without the opening and aim checks, 40 pages at two sizes, and screenshots of Work and the shelf.
- **Not tested**: real phones, Safari, Firefox, screen readers.

## 16. Three solid scenes, a separate blog, a kit section (24 December 2026)

- **Work**: Aegis: risk, Apex Arena and Better with Less had only the shared thread on the right. Each now has a solid scene, in both engines (commit `fef555d`).
- **Blog**: moved to its own repository, `loose-threads`, and its own site. Fifteen posts: ten moved, five new (AI safety experiments, reading a model’s reasoning, agents, where models improve, the making of this site). Post pages, their components and the feed were removed here. Old post addresses and `/feed.xml` redirect. `/writing`, the home page, search, `llms.txt` and the sitemap list the posts from the blog’s `articles.json`.
- **Kit** (`#kit`, before Contact): devices, coding setup and 50 tools in six groups, each tool with where it was used. Behind the text is a desk drawn as his 50mm f/1.8 would see it: many renders from points across the lens opening, averaged. Press anything to focus on it, turn the focus ring, change the lens, pick a tool to slide its spine out. The laptop shows this repository’s own history. Drawing stops once the picture has settled.
- **Device facts** come from the makers’ pages. Memory, storage and colours are not stated, because the owner has not given them.
- **Two bugs worth remembering**: an average of hundreds of frames needs a 32-bit target, and bending a square of sample points into a disc leaves streaks in blurred edges (`optics.ts` says why).
- **Passed**: types, lint, 105 `smoothstep` calls, the kit check, build (48 pages), `qa:stage` on both engines, 30 pages at 1440 and 390 px with no error, no sideways overflow and no broken internal link. The kit also at 900 and 1024 px and with reduced motion, where it holds still.
- **Not tested**: real phones, Safari, Firefox, screen readers. The kit’s speed was measured only on this Mac.
- **Left**: the owner reads the five new posts and checks the tool list; push yes or no.

## 17. A real desk, a redesigned blog (24 December 2026)

- **Kit** (`#kit`): a warm wooden desk with the devices modelled from their makers’ measurements: laptop, curved ultrawide 1440p monitor, Lumix S5II, MX Master 3S and two phones. One soft light is moved between frames and the frames are averaged, which gives soft shadows. On the way in, the site’s dots gather into the desk (48,000 on a desktop, 26,000 on a phone), and they leave again before Contact. GSAP drives the camera stops, Motion the highlight in the tool list. The two-lens effect of entry 16 is gone.
- **Assets**: wood, wall, leather, room light, lamp and two plants from Poly Haven, all CC0 (`public/desk/README.md`). No maker’s photograph is used. `motion` was added with the owner’s yes.
- **Chosen, not confirmed by the owner**: silver laptop and iPhone, black Galaxy, a monitor with no brand, and the mug, lamp, plants and mat.
- **Blog** (its own repository, own log): every post has a picture drawn by one thread, live on cloth. Four new posts. `/writing` and the home page now show photographs of those threads (`Cover.tsx`, `public/blog/`), made by `scripts/blog-prints.mjs`. `Swatch.tsx` and `cloth.ts` are gone, and `lib/articles.ts` no longer needs the `cloth` field, so it reads the old and the new list.
- **Wording**: One line, Hum it and Aegis: credit no longer discuss how their code was made. The `one-line` and `hum-it` repositories were exported, tested, pushed and checked live the same evening; their READMEs take the new text from `scripts/rooms-info.mjs`.
- **Passed**: types, lint, `smoothstep` rule, kit check, build (48 pages). 51 pages of the two sites at 1440 and 390 px: no error, no sideways overflow, no dead link. `qa:stage` passes all ten checks on both engines.
- **Not tested**: real phones, Safari, Firefox, screen readers, sound by ear.
- **Published**: the blog, at the owner’s request, on the evening of 24 December (`9917496`). On the live site all 63 addresses answer, and 21 pages at two sizes show no error and no sideways overflow. The saved list here was refreshed from it.
- **Pushed**: this branch, at the owner’s request, late on 24 December, after a scan of all 48 waiting commits for keys, tokens and private files. `main` was then moved forward to the same commit, also at the owner’s request.
- **Left**: the description of `loose-threads` on GitHub still says “woven from its own words”.
- **README**: added, with four pictures in `docs/readme/` taken from the built site. The commands in it were run in a fresh copy of the repository.

## 18. Published on GitHub Pages, a new README, one contributor (24 December 2026)

- **Live**: https://priyanshu-mishra.github.io/Portfolio/, at the owner’s request. `priyanshumishra.com` comes later. `.github/workflows/pages.yml` builds and publishes on every push to `main` and once each morning.
- **How**: with `SITE_URL` set, `next.config.ts` makes a static export under `/Portfolio`, and `scripts/pages.mjs` adds the folder to paths written by hand and gives the share pictures a file ending. Without `SITE_URL` nothing changes. A static host cannot redirect or send headers, so the old `/writing/<post>` and `/feed.xml` redirects do not work there.
- **Fixed on the way**: the opening, the stage mode and one link in Aegis: credit assumed the site sits at the top of its address.
- **README**: a moving tour of the site, every project with its links, and the sixteen side quests as pictures you can press. With reduced motion the tour is a still.
- **Contributors**: at the owner’s request, every commit was rewritten to carry the owner’s GitHub address and no co-author line. Files and dates did not change, but every commit has a new number. A copy of the old history is on the owner’s Mac, outside this repository.
- **Passed, on the export**: types, lint, 30 pages at 1440 and 390 px, 32 links and 10 share pictures, with no error and no sideways overflow.
- **Passed, live**: the same 30 pages at both sizes, 73 links and 10 share pictures. `qa:stage` passes on both engines on the normal build.
- **Not tested**: real phones, Safari, Firefox, screen readers.
