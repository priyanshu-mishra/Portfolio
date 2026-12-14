# Phase 2 blueprint: GPU particle engine, particle grammar, spline camera, director mode

Everything here comes from read-only exploration. No files were edited. All paths are relative to `/Users/priyanshum/Developer/Portfolio/Portfolio`.

## What the code allows (findings that change the plan)

1. **The geometry only works at 26k particles today.**
   - In `components/stage/organism.ts` `buildGeometry()`, the Work terrain grid is hard-coded at `COLS=200, ROWS=130`, which is exactly 26,000.
   - The globe samples `M=120000` Fibonacci points and keeps land, about 29% of them, so roughly 35k land points at most.
   - At 147k particles the terrain would run off its rows, and the globe would be about 75% graticule.
   - **Fix:** scale both with n, and make the formulas reduce exactly to today's numbers at n=26000:
     - `COLS = n===26000 ? 200 : Math.round(200*Math.sqrt(n/26000))`, `ROWS = Math.ceil(n/COLS)`
     - `M = Math.max(120000, Math.ceil(n*3.2))`
2. **The intro is already safe for a simulation, if its code is left alone.**
   - At `uIntro=1`, `ki=1` for every particle, so `mv.xyz = nv` entirely.
   - That means the name and the landing on the h1 do not depend on where the body is.
   - The sim's render shader must copy the intro block **verbatim** from `shaders/particles.vert.ts`. The body position then only feeds `pos`, and "name lands on the h1, no double name" holds by construction.
   - `intro.ts` hard-codes `N` in `sampleName` and `sampleHero`, including `inkPerParticle = ink/N`. Both need a `count` parameter.
3. **City aim exactness lives entirely in `camera.ts`.**
   - The exact Euler solve uses `toCam` from the smoothed `camPos`, and subtracts the *linearly* interpolated rig pose `lerp(A.rig[2..3], B.rig[2..3], f)`.
   - Any new path must interpolate the rig through **one** function, `rigAt(p)`, used in both places. Otherwise aim breaks.
   - Camera position can follow a spline. The rig must stay piecewise-linear across knots.
4. **Scroll does not drive the camera directly.**
   - `goalP` (0..4) is the sum of each section's progress (`HubController.measure`). `live.p` is its exponential ease, and the camera keys off `p`.
   - So "scroll to arc length" means arc length **per segment between integer p knots**, with knots pinned to the integers. Sections still land on their shots, and speed is even inside a segment.
5. **Splash already works, through `uRipX`/`uRipAge` in the vertex shader.** If the sim keeps that ripple as a render-space overlay (not a sim force), `splashAt` behaves identically.
6. **Software GL.** The intro already takes about 5.0–5.6 s on SwiftShader with today's 26k vertex-shader path.
   - SwiftShader, llvmpipe and other software renderers must therefore stay on **classic**, detected from the `WEBGL_debug_renderer_info` renderer string. This is the one allowed UA-style exception.
   - `?engine=sim` overrides it, for testing only.
7. **three r0.187 already has what the sim needs:** `examples/jsm/misc/GPUComputationRenderer.js`, and MRT through `new WebGLRenderTarget(w,h,{count:2})`.
8. **Playwright is not in `node_modules`.**
   - There is a cached npx `playwright@1.66.0-alpha-2026-12-10`, Chromium revisions 1254/1255 in `~/Library/Caches/ms-playwright`, and Python Playwright at `/opt/miniconda3/bin/playwright`.
   - The orchestrator should add `playwright` as a devDependency once, pinned to the version whose browsers are already cached. The Python install is the fallback.
9. **`next.config.ts` has no custom webpack.** `process.env.NODE_ENV !== 'production'` branches are removed by dead-code elimination in `next build`, so a `?director` dynamic import inside such a branch never ships.

## Decisions

- **WebGPU/TSL is deferred to Phase 3 or later.**
  - It would mean swapping `WebGLRenderer` and rewriting every `ShaderMaterial` (particles, globe lines) as nodes.
  - SwiftShader QA cannot run it.
  - Phase 2's value is the API and the camera, not 1M particles.
- **Simulation: hand-rolled WebGL2 ping-pong, not `GPUComputationRenderer`.**
  - One fullscreen-quad pass per frame writes position and velocity together through MRT (`count:2`, RGBA32F, Nearest, no depth). The shader uses `glslVersion: THREE.GLSL3`, with `layout(location=0) out vec4 oPos; layout(location=1) out vec4 oVel;`.
  - A **scissor/viewport** limits the pass to the rows in use, which makes tier step-down free.
  - `GPUComputationRenderer` needs one render target per variable and has neither MRT nor scissor.
  - **Required:** WebGL2, `EXT_color_buffer_float`, and `MAX_VERTEX_TEXTURE_IMAGE_UNITS ≥ 4`. If any is missing, use classic.
  - Half-float is rejected: at radius ~2, `x += v·dt` increments fall below half-float precision and particles stick.
- **Physics, a two-layer model so the day-one look matches classic:**
  - **Sim target** (in the sim shader):
    - Today's morph: `pick(i)` and `pick(i+1)`, the per-particle stagger `t`, and the mid-flight `m*.55*curl(...)`.
    - Plus the project terrain heights driven by `uProj[0..5]`, all six, including index 5 (credit).
  - **Integration:** semi-implicit Euler, `dt = min(real, 1/30)`.
    - `a = ω²(T−x) − 2ω·v` (critically damped) `+ drift·curl(x,t) + melt + event impulses`.
    - ω is 22 on the globe (`w1`) so dots sit on the coastlines under the pins, and 12 elsewhere.
  - **Render overlay** (in the render vertex shader, after reading the sim texture, copied verbatim from classic): About breath, Work idle sway, Side ring audio waves, the Contact/strip ripple (splash), the intro block, pointer repulsion, DOF sizing and fade.
  - The result is identical framing and periodic motion, with real inertia when shapes morph and when terrains re-form on hover.
- **Device tiers**
  - **Tier table:**

    | Tier | Particles | Texture |
    |---|---|---|
    | T0 classic | 26,000 | vertex path, untouched |
    | T1 sim | 26,244 | 162² |
    | T2 sim | 65,536 | 256² |
    | T3 sim | 147,456 | 384² |
    | `?tier=4` (experiment only) | 262,144 | 512² |

  - **Why 250k is not a default.** Per-sprite fragment cost stays roughly flat once dots shrink with density (see below). What scales is the vertex work (4–5 texture reads per particle) and memory, about 27 MB at 384². 250k waits for WebGPU.
  - **Allocation:**
    - Capacity 384² if `MAX_TEXTURE_SIZE ≥ 4096` and `(pointer: coarse)` is false and `navigator.deviceMemory` is undefined or ≥ 4.
    - Otherwise capacity 256².
  - **Calibration:**
    - Start drawing at T2.
    - Time frames 11–70, skipping 10 frames of compile warm-up. Use `EXT_disjoint_timer_query_webgl2` for GPU ms when present, otherwise rAF deltas.
    - Changes are **frozen while the intro runs** and applied at intro `done`, or at frame 70 when there is no intro.
    - **Promote** to T3 if capacity allows and GPU p50 < 5 ms, or (with no timer) rAF p90 ≤ 17.5 ms.
    - **Demote** to T1 if p90 > 22 ms.
  - **Governor:**
    - Rolling 90-frame windows. Ignore hidden-tab frames, frames with dt > 100 ms, and the first window after resuming.
    - p90 > 24 ms in two consecutive windows drops one tier. There is never a step back up after a drop.
    - At T1 with p90 > 33 ms for 3 windows, set `sessionStorage['engine']='classic'` for the next load. Never hot-swap engines.
  - **Changing tiers:**
    - Particles are randomly shuffled, so the first n are an even subset; a tier change is `geo.setDrawRange(0,n)` plus the scissor rows.
    - Newly active rows get one **snap** pass (x = target, v = 0) and fade in over 0.8 s through `uCountFrom`/`uCountFadeT`.
  - **Density compensation** (render vertex shader, `uDensity = 26000/n`):
    - `size *= sqrt(uDensity)`, floored at `1.0*dpr` px.
    - `alpha *= pow(uDensity, add ? 0.35 : 0.2)`.
    - Tune until mean canvas luminance in the centre region is within ±12% of classic at each integer p.
- **Particle grammar.** Real in Phase 2: **gather, drift, splash, melt, scan**. Stubbed (API accepted, no-op, `console.debug` in dev only): **swarm, trails, links**.
  - Swarm needs neighbour search or leaders, trails need a history buffer, and links already exist on the CPU in `constellation.ts`. All three are Phase 3–4 work.
  - **gather** (event): ω × 2.5 and drift → 0 for the duration; "it is verified".
  - **drift** (level 0..1): curl force amplitude. Defaults 0.15 on About and Side, 0 on Path.
  - **splash** (event): a radial velocity impulse `s·normalize(x−c)·exp(−|x−c|²/r²)`, plus, on the strip, the existing `uRipX` ripple.
  - **melt** (level 0..1): `ω *= 1−0.8L`, gravity (0,−3L,0), a floor at y=−1.6 with damped bounce.
  - **scan** (event): render-only. A plane sweeps along an axis, and particles within the band get a `vTone` boost.
  - Under reduced motion every verb is a no-op.
- **Reduced motion.** The sim does not integrate. Every frame it runs one **snap** pass (`uSnap=1`: x = target, v = 0). The engine already freezes `t` and rounds `p`, so the target is static and the result is stills.
- **Camera**
  - Centripetal Catmull-Rom (alpha 0.5, tension 0) for `cam` and for `look`.
  - Per-segment arc-length lookup table (64 samples), with knots pinned at their `p`.
  - Rig pose and lens interpolate **linearly** across knots, exactly as today.
  - The dolly-zoom and world weights keep using raw `f = p − floor(p)` on the 0..4 world segments, not sub-knots.
  - A critically damped spring with **ω=7** replaces `camPos.lerp(goal,k*0.8)` and `camLook.lerp`. Field of view and roll stay first-order.
  - Reduced motion snaps the spring.
  - `?camera=linear` forces linear interpolation plus the old first-order lerp, which is byte-for-byte today's behaviour. That is the camera's instant fallback.
- **Detours are deferred to Phase 3.** The schema reserves `detours?: unknown[]`, and the Path transit lift and bank stay in code.
- **Rollout flag.**
  - `live.engine: 'classic'|'sim'`, decided once at startup by `chooseEngine()` in this order:
    1. URL `?engine=classic|sim`
    2. `sessionStorage['engine']` (demotion)
    3. Software renderer → classic
    4. Missing capabilities → classic
    5. `DEFAULT_ENGINE`
  - **Stage A:** `DEFAULT_ENGINE='classic'`.
  - **Stage C:** the orchestrator flips it to `'sim'` (one line) after QA and perf pass on both engines.

## Contracts (pin before fan-out; P0 lands them)

```ts
// components/stage/bridge.ts (P0) — additions only; splashAt keeps its exact semantics
export type EngineKind = 'classic' | 'sim';
live.engine: EngineKind;            // default 'classic'
live.tier: 0|1|2|3|4;               // 0 = classic
live.debug: { ...existing, engine: EngineKind, tier: number, gpuMs: number }
export type EventVerb = 'gather' | 'splash' | 'scan';
export type LevelVerb = 'drift' | 'melt' | 'swarm' | 'trails' | 'links';
export interface VerbEvent { verb: EventVerb; seq: number; at: [number, number, number]; x01?: number;
  strength: number; duration: number; axis?: [number, number, number]; t0: number /* performance.now() */ }
export const grammar: { seq: number; events: VerbEvent[] /* last 4, newest last */; level: Record<LevelVerb, number> };
export function verb(v: EventVerb, o?: { at?: [number,number,number]; x01?: number; strength?: number; duration?: number; axis?: [number,number,number] }): void; // no-op if reduced or !running
export function setVerb(v: LevelVerb, level01: number): void;
// splashAt(x01): unchanged guard (room only) + also calls verb('splash', { x01 })

// components/stage/body.ts (P0)
export interface FrameStep { dt: number; real: number; t: number; reduced: boolean; introRunning: boolean; additive: boolean }
export interface Body {
  kind: EngineKind;
  points: THREE.Points; geo: THREE.BufferGeometry; material: THREE.ShaderMaterial;
  uniforms: ReturnType<typeof buildMaterial>['uniforms'] & Record<string, THREE.IUniform>; // superset, SAME names
  capacity: number; count: number; tier: 0|1|2|3|4;
  shell: Float32Array;                 // p0 targets, for constellation
  step(renderer: THREE.WebGLRenderer, f: FrameStep): void; // classic: no-op
  dispose(): void;
}
export function chooseEngine(renderer: THREE.WebGLRenderer): EngineKind;
export function createClassicBody(): Body;   // wraps organism.buildGeometry/buildMaterial unchanged
// components/stage/sim/index.ts (P0 stub returns null; P1 implements)
export function createSimBody(renderer: THREE.WebGLRenderer): Body | null;

// components/stage/organism.ts (P0)
export function buildTargets(n: number): { P: Float32Array[]; rnd: Float32Array; landA: Float32Array }; // N=26000 output identical to today
// components/stage/intro.ts (P0)
sampleName(width, height, pose, count = N); sampleHero(width, height, uv /* length 2*count */);

// components/stage/camera.ts (P0 adds the return fields; P2 owns the rest)
update(input): { subject: number; dof: number; focusBias: number }  // today: dof = reduced ? 0.3 : 0.6, focusBias 0
rig API adds (P2): shots: { get(): Shots; set(s: Shots): void }; scrub: { p: number | null }; pathSamples(n: number): Float32Array;

// components/stage/shots.ts (P2) — types + validator; data in shots.json
export type V3 = [number, number, number];
export interface Lens { fov: number; roll: number; dof: number; focusBias: number }
export interface Knot { p: number; cam: V3; look: V3; rig: [number, number, number, number]; lens: Lens }
export interface Shots { version: 1; interp: 'catmull' | 'linear'; alpha: number; tension: number; knots: Knot[] /* sorted by p, must include p=0..4 */; detours?: unknown[] }
export function parseShots(x: unknown): Shots; // throws with a path-specific message; no zod (keeps the engine chunk small)

// components/stage/director/index.ts (P0 stub no-op; P3 implements). Engine calls only in dev with ?director:
export interface DirectorCtx { scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement; cam: CameraRigApi; setViewCamera(c: THREE.Camera | null): void }
export function mountDirector(ctx: DirectorCtx): () => void;

// components/stage/qa.ts (P0). window.__stage, exposed when NODE_ENV!=='production' || URL has ?qa
{ engine, tier, count, live, events: {phase: IntroPhase, t: number}[], flyTo, splashAt, verb,
  aimError(i?: number): number,      // acos(dot(norm(pinW−globeCentre), norm(camW−globeCentre))) in radians
  pinScreen(i): {x,y}, perf(): { dtP50, dtP90, gpuMsP50|null, frames } }
```

The uniform names (`uP, uT, uSize, uPx, uAlpha, uAspect, uRepel, uBeat, uBass, uMid, uHigh, uFocus, uDof, uRipX, uRipAge, uColor, uColor2, uPtr, uSun, uProj[6], uIntro, uGather, uShimmer, uNameSize, uLand, uNameZ`) are frozen. `engine.ts` keeps writing `S.uniforms.*`. The sim body copies what the sim pass needs inside `step()`.

## Work packages (no file is touched by two packages)

### P0: Seams and flag (serial; lands first; about half a day)

**Edits:**
- `components/stage/bridge.ts`, `engine.ts`, `organism.ts`, `intro.ts`, `camera.ts` (return fields only), `globe.ts` (add `pinWorld(i, out)`)
- `components/chrome/DebugPill.tsx` (show `engine · tier`)

**Creates:**
- `components/stage/body.ts`, `components/stage/qa.ts`
- Stubs: `components/stage/sim/index.ts` (returns `null`) and `components/stage/director/index.ts` (no-op)

**What to do:**
- In `engine.ts`:
  - `buildScene(labelHost, renderer)` picks the body: `chooseEngine()`, then `createSimBody()`, falling back to `createClassicBody()` on null or throw. It sets `live.engine`, `live.tier` and `D.particles = body.count`.
  - `prepareIntro` and `prepareHero` pass `body.capacity` to `sampleName`/`sampleHero` and copy into that many attributes.
  - `tick`:
    - Call `S.body.step(renderer, {...})` before render.
    - Set `U.uDof` and the focus bias from `cam.update()`'s return.
    - Render through `viewCam ?? S.camera`.
  - `onRestored` rebuilds the body the same way.
  - Dev-only gate:

    ```ts
    if (process.env.NODE_ENV !== 'production' && new URLSearchParams(location.search).has('director')) import('./director').then(m => offDirector = m.mountDirector(ctx))
    ```

  - Call `exposeQa()`.
- **Do not touch** `shaders/particles.vert.ts` or `particles.frag.ts`. The classic path stays literally untouched.

**Acceptance:**
- `tsc`, `lint`, `check-glsl` pass.
- With the default (classic), screenshots at p=0..4, `/colophon`, and the intro at hold/land are pixel-identical to the pre-change baseline. The comparison uses a fixed `Math.random` seed: `page.addInitScript` stubs `Math.random`.
- `__stage.engine === 'classic'`.
- Run the P4 suite on classic to record the **baseline**: intro done time and the 28 aim errors.

### P1: GPU sim body (parallel)

**Creates (owns `components/stage/sim/**`):**
- `sim/index.ts`: `createSimBody`; capability checks; builds the `Body`.
- `sim/compute.ts`: MRT ping-pong, scissor rows, snap pass, `readPixels` probe for QA.
- `sim/tiers.ts`: capacity choice, calibration and governor (numbers above).
- `sim/targets.ts`: calls `buildTargets(capacity)` and packs p0..p4 into 5 RGBA32F `DataTexture`s (w = aR / aLand).
- `sim/shaders/chunks.ts`: curl, safeNormalize, the intro block, repulsion, DOF/fade, overlays. Copied verbatim from `particles.vert.ts`, with a header comment naming the source lines.
- `sim/shaders/sim.frag.ts`: GLSL3; target plus forces plus verbs (`uEv[4]` vec4 pos+strength, `uEvT[4]` vec4 age/duration/type; `uMelt`, `uDrift`, `uSnap`, `uOmega`).
- `sim/shaders/render.vert.ts`: `aUv` → `texture2D(uPosTex)`; fetches p0/p1/p3/p4 for the overlays and day/night; density compensation; scan band; count fade-in.
- `sim/shaders/render.frag.ts`: re-exports `particlesFrag` unchanged.

**Rules:**
- Every `smoothstep` uses literal edges with edge0 < edge1. Never put a variable edge where ordering isn't guaranteed.
- No unguarded `normalize`.
- `dispose()` frees the render targets and textures.

**Acceptance:**
- `?engine=sim` on Chrome with Metal: no WebGL errors in the console.
- `__stage.engine==='sim'`, `tier` set after calibration.
- `?engine=sim&tier=1`: screenshots at p=0..4 within ±12% luminance of classic, and the same framing (globe disc centre and radius within 2 px).
- Hovering each of the 6 Work rows changes the terrain (canvas diff above threshold), including index 5.
- Reduced motion: two canvas captures 1 s apart are identical.
- `splashAt(0.3)` on `/colophon` shows the ripple left of centre.
- `verb('melt')`/`setVerb('melt',1)` sags the body.
- `verb('scan')` sweeps.
- Forcing tier 3→1 at runtime causes no pop.
- Context loss and restore rebuild cleanly. (Test with `WEBGL_lose_context` twice: the second loss falls back to type-only, as today.)

### P2: Camera spline, lens keyframes, shots data (parallel)

**Edits:** `components/stage/camera.ts`

**Creates:**
- `components/stage/spline.ts`: pure functions with no imports. Centripetal Catmull-Rom, per-segment arc-length lookup table and inverse, critically damped spring `springV3(x, v, goal, ω, dt)`.
- `components/stage/shots.ts`: types and `parseShots`.
- `components/stage/shots.json`: today's `KEY` exactly, as knots p=0..4, with `lens {fov: KEY.fov, roll: 0, dof: 0.6, focusBias: 0}`.
- `scripts/check-camera.mjs`: run with `node --experimental-strip-types`; imports only `spline.ts` and `shots.ts`.

**What to do:**
- `KEY` stays exported, derived from `shots.json`, so nothing else breaks.
- One `rigAt(p)` feeds both the rig pose and the city solve.
- The narrow-layout transform, room poses, intro arc, transit lift/bank, sway, breath, parallax, dolly-zoom and scroll breath/roll stay in code, applied after the spline. The narrow transform is unchanged.
- `?camera=linear` gives the legacy behaviour.
- Lens: interpolate fov linearly (as today), and roll, dof and focusBias linearly too.
- Return `{subject, dof, focusBias}`. `dof` is 0.3 under reduced motion.

**Acceptance:**
- `check-camera` passes:
  - Each knot reproduces `KEY` at integer p within 1e-6.
  - Arc-length is monotonic, and speed inside each segment is uniform within 5%.
  - No NaN over 10k random p values.
  - The spring converges to within 1e-4 in 3 s with no overshoot.
- At settled integer p, screenshots match the P0 baseline within 1 px of camera movement.
- 28-pick aim error ≤ 0.03 rad on both engines, and not worse than the baseline by more than 0.005.
- Pick-hold is unaffected.

### P3: Director mode (parallel; codes against the pinned `Shots` type; merges after P2)

**Creates (owns `components/stage/director/**`):**
- `index.ts`: `mountDirector`.
- `panel.ts`: a vanilla DOM panel, fixed to the right edge, 320 px wide, styled through an injected `<style>` (no CSS imports).
- `gizmo.ts`: the path line and knot handles as `THREE.Points`/`Line`, added to `ctx.scene`, removed on unmount.

**Features:**
- **Scrub:** a slider over 0..4 sets `cam.scrub.p` and `live.goalP`/`live.p`. A Release button hands control back to scroll.
- **Overview:** a toggle switches `setViewCamera(overviewCam)` so the path is visible.
- **Knot editing:**
  - Numeric fields for cam, look, rig and lens.
  - Drag a handle in the plane facing the view; Shift-drag moves `look`.
  - `K` adds a knot at the current p; `Del` removes it (not allowed on integer knots).
  - `[` and `]` step to the previous/next knot.
- **Live apply** through `cam.shots.set(parseShots(draft))`.
- **Persistence:** autosave to `localStorage['director:shots']`, with a Reset button.
- **Export:** Copy JSON, and download `shots.json` (a Blob anchor), in the same shape as `components/stage/shots.json`.

**Acceptance:**
- On dev, `/?director` shows the panel. Scrub to 2.5 moves the camera. Dragging a knot changes the frame. Export round-trips through `parseShots`.
- Without `?director`, the page has no panel and no `director:` keys.
- After `npm run build`, `grep -rl "director:shots" .next/static` returns nothing.
- No horizontal overflow with the panel open at 1440.

### P4: QA and perf harness (parallel; lands first after P0 so the others can use it)

**Creates:** `scripts/qa-stage.mjs`, `scripts/perf-stage.mjs`, `scripts/qa/lib.mjs`.

**Shared setup:**
- Playwright Chromium against the running dev server on `http://localhost:3000`. Never start another `next dev`.
- Every page uses `?qa`. Reports are JSON, written to the scratch directory or stdout. Any failure exits non-zero.

**`qa-stage.mjs`** runs software GL (headless default, plus `--use-angle=swiftshader --enable-unsafe-swiftshader`), once for `engine=classic` and once for `engine=sim&tier=1`:

1. **Intro.** Fresh context, `/`.
   - Phase timeline from `__stage.events`.
   - `done` ≤ 5500 ms after navigationStart on classic. On sim the limit is 6500 ms, reported but not failing.
   - No double name: poll every rAF. Fail if the overlay SVG name and `#about .hero-name` both have opacity > 0.1 outside `land`/`settle`.
   - At `hold`, the IoU of the canvas name mask against the SVG name mask is ≥ 0.85.
2. **Globe aim.** Scroll to `#path` and run a fixed 28-pick sequence: every place at least twice, including the long-haul pairs.
   - For each: `flyTo(i)`, wait until `live.transit < 0.005` and the rig is still (4 s timeout), then `aimError()`.
   - All ≤ 0.03 rad. Run at 1440×900 and at 390×844.
3. **Pin hover and click.**
   - Move to `pinScreen(i)` of a front-facing pin: `body.pin-hover` is set and `.pinlabel` text matches.
   - Click: `live.city===i`, and the matching `[data-place-target]` is scrolled into view.
4. **Pick-hold.** Click a far ledger row. While the smooth scroll runs (poll every 50 ms), `live.city` never changes.
5. **Reduced motion.** `emulateMedia({reducedMotion:'reduce'})`.
   - No intro `data-play`.
   - Canvas captures 1 s apart are identical at p=0, 2 and 4.
   - `splashAt` and `verb` change no pixels.
6. **Inner routes.** On `/colophon`, `/writing/<first>` and `/work/aegis`: the strip renders (non-empty canvas, upper 28vh), and `splashAt(0.3)` makes the left half differ within 300 ms.
7. **Work terrain.** Hover each `.row[data-proj]` (0..5). The canvas differs from no-hover above a threshold, and index 5 is asserted explicitly.
8. **Hydration and console.** No console errors, and no `Hydration`, on `/`, `/now`, `/colophon`, `/work/aegis-credit` and `/writing/*`.
9. **Overflow.** `scrollWidth ≤ clientWidth` at 390, 768 and 1440 on `/` and `/colophon`.
10. **Fallback.**
    - An init script makes `getExtension('EXT_color_buffer_float')` return null: then `__stage.engine==='classic'` and the intro completes.
    - `?engine=classic` is honoured.

**`perf-stage.mjs`:**
- Runs on the real GPU: `headless:'new'`, `--use-angle=metal --ignore-gpu-blocklist --disable-gpu-vsync --disable-frame-rate-limit`.
- Skips the intro by setting `sessionStorage['intro:seen']` in an init script.
- Configurations: classic, then sim at tier 1, 2 and 3 (`?tier=`).
- Per configuration: a 10 s scripted scroll sweep p 0→4→0, then `__stage.perf()`. Prints a table of dt p50/p90 and GPU ms p50.
- A second pass at 390×844 with dpr 3 stands in for phones.
- **Budget:**
  - Sim T2 dt p90 ≤ 1.3 × classic p90, and GPU ms ≤ 6 on the dev Mac.
  - Sim pass alone ≤ 1 ms at T2. Measure it with the timer query around `compute.step` only.
  - T3 is informational.
- Real-device checks (Safari, Firefox, iPhone, mid-range Android) remain manual for the owner, as §7 says.

**Orchestrator-only file edits:** add a pinned `playwright` devDependency to `package.json`, plus the scripts `qa:stage`, `perf:stage` and `check:camera`. These are kept out of the packages so no two of them touch `package.json`.

## Merge order and risk plan

1. **P0.** Classic is the default, and the result is pixel-identical. Record the baseline with P4.
2. **P4.** The harness goes green on classic.
3. **P2.** The camera spline is shared by both engines. QA must pass on classic. `?camera=linear` is the fallback.
4. **P1.** The sim lands behind the flag, with classic still the default. QA must pass with `?engine=sim`; perf table recorded.
5. **P3.** Director mode. Verify the production grep.
6. **Stage C.** Flip `DEFAULT_ENGINE='sim'` in `body.ts`. Re-run the full QA on both engines, then `npm run check-glsl && npx tsc --noEmit && npm run lint && npm run build`, once.

**Fallbacks:**
- **Live:** `?engine=classic` and `?camera=linear` give an instant fallback per visitor.
- **Global:** a one-line revert of `DEFAULT_ENGINE`.
- **Automatic:** software GL and missing float support never reach the sim, and the governor demotes slow devices for the next load.

**Main risks:**
1. **Intro start budget.**
   - The stage must reach `gather` before 2200 ms after navigation start.
   - Sim setup costs `buildTargets(147k)` (about 30–60 ms) plus texture uploads of about 25 MB.
   - P1 measures this. If it exceeds 80 ms on the dev Mac at 6× CPU throttle, it drops to capacity 256² during the intro.
2. **Globe dots lagging the pins.** ω=22 on the globe and drift 0 there. P1 checks visually that dots stay on the coastlines under the pins.
3. **Copied intro chunk drifting from classic.** The intro code in `chunks.ts` is a copy. Any later edit to the classic intro must be mirrored; a comment in both files says so.

### Critical Files for Implementation
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/engine.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/camera.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/organism.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/shaders/particles.vert.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/bridge.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/intro.ts
