# Phase 3 blueprint: the first 30 seconds (shots 0 to 6, atmosphere, dioramas, trails, optics, accessibility)

Everything here comes from read-only inspection of the codebase at commit `fbb5d12` (`main`).

## What the code allows (findings that change the plan)

1. **The opening sequence (`components/stage/engine.ts` + `intro.ts` + `shaders/particles.vert.ts`) is timing-coupled and invariant-guarded.**
   - `engine.ts` runs `GATHER = 0.8`, `FLY = 1.4`, `LAND = 0.3`, `SETTLE = 1.2` with a hard `5500 ms` classic SwiftShader budget and `>= 0.85` `hold` IoU against `#intro-name`.
   - At `uIntro = 1`, `ki = 1`, and the vertex shader mixes `aFrom -> aName` over `uGather 0..1` before flying `aName -> aHero`.
   - Changing `aFrom` from a spherical cloud to a depth-sampled relief around `pose.look` (Shot 0 cold open) gives the full portrait-to-name collapse while leaving the GLSL intro block, `hold` IoU, `LAND/SETTLE` hand-off, and `done <= 5500 ms` budget intact.
2. **City aim exactness (`components/stage/camera.ts`) requires `rigAt(p)` to stay piecewise-linear and `aimError() <= 0.03` rad.**
   - `camera.ts` solves `Rx(a) * Ry(b) * city = toCam` using `rigAt(p)`. Adding a Shot 5 slow orbit around Frankfurt must be bounded (`<= 0.018` rad) and only engage after settling (`live.transit < 0.02`, idle timer) so `aimError()` always stays strictly below `0.03` rad.
3. **Fallback preservation (`?camera=linear`, `?engine=classic`, `?shots=legacy`).**
   - `scripts/check-camera.mjs` tests that linear interpolation on `shots.json` reproduces `KEY[0..4]` lerp with `max error 0`.
   - When non-integer knots (`p = 0.55` crane, `p = 1.55` dive) are added to `shots.json`, `camera.ts` must filter to integer knots when `legacy` (`?camera=linear`) is active so `?camera=linear` stays byte-for-byte identical to today.
   - A new `?shots=legacy` mode flag (`live.shotsMode`) gates all Phase 3 visual additions (Shot 0 relief scatter, Shot 4 dioramas, atmosphere/city-lights, comet trails, Shot 6 dive melt, motion-blur/bloom optics) for instant debugging and parity comparison.
4. **Static-site rules (`GEMINI.md`, `HANDOFF.md` §3).**
   - No runtime network fetches: the city-lights list must be snapshotted at build/dev time by `scripts/snapshot-cities.mjs` into `content/data/cities.json` (Natural Earth 1:50m Populated Places, Public Domain).
   - No real portrait or city photos exist yet: `public/depth/` has no committed photos, so `loadDepthAsset()` uses an explicit manifest (`AVAILABLE_DEPTH_ASSETS`) to avoid 404 console errors, while `proceduralRelief()` supplies deterministic abstract geometric/architectural heightmaps through the exact same `sampleDepth()` contract. Dropping real photos into `scripts/depth.py` + `public/depth/` swaps in 1-to-1 with zero engine changes.
5. **Classic shaders remain frozen.**
   - `components/stage/shaders/particles.vert.ts` and `particles.frag.ts` stay untouched for the classic path. Velocity-stretch motion blur and meaningful-event bloom live in `components/stage/sim/shaders/render.vert.ts` and `render.frag.ts` only.

---

## Decisions

- **Shot 0 cold open through `aFrom` + `sampleDepth()`:** Rather than introducing a separate pre-intro phase (which risks breaking the `2200 ms` `STAGE_BUDGET` and `5500 ms` SwiftShader `done` invariant), Shot 0 encodes the depth-sampled relief directly into `aFrom` inside `sampleName()`.
  - *Alternative rejected:* adding a new `IntroPhase = 'portrait'` before `'gather'`, which would extend intro duration past the 5.5 s QA budget and alter `Intro.tsx` timing contracts.
- **Procedural geometric reliefs as photo placeholders:** Abstract elliptical/contour silhouette for Shot 0 and deterministic stepped architectural clusters for Shot 4 cities, fed through `sampleDepth()`.
  - *Alternative rejected:* stock photos or AI-generated faces (explicitly forbidden by `HANDOFF.md` §8).
- **Build-time depth script in Python (`.venv` + `scripts/depth.py`):** Uses `depth-anything/Depth-Anything-V2-Small-hf` (Apache-2.0) via `transformers` + `torch` + `Pillow` in a gitignored `.venv` (`requirements.txt` committed), outputting `<= 512 px` colour and 8-bit grayscale depth PNGs capped at `<= 150 KB`.
  - *Alternative rejected:* shipping a depth ONNX model to visitors in Phase 3 (deferred to Phase 6 if visitor-photo drop is built).
- **Natural Earth 1:50m Populated Places (`content/data/cities.json`):** ~1,249 cities, Public Domain, stored as `[lat, lon, popMax]` tuples (~25 KB compact JSON).
  - *Alternative rejected:* GeoNames `cities15000` (larger payload, CC-BY attribution overhead) or 1:110m (too sparse at 243 points).
- **Globe overlays as dedicated `globe.ts` sub-layers (`atmosphere.ts`, `city-lights.ts`, `diorama.ts`, `trails.ts`):** Keeping these attached to `globe.group` preserves the exact 26k–147k main particle body (`buildTargets(n)` untouched at `n = 26000`), keeps reduced-motion stills deterministic, and allows independent hemisphere occlusion.
  - *Alternative rejected:* folding atmosphere/city-lights/trails into the main particle MRT simulation buffer, which would steal particles from the coastline globe and blur city pin alignment.
- **Optics in sim shaders + CSS `--grain-o`:** Velocity-stretch motion blur (`uCamVel`) and event-only bloom (`scan`/`splash`) render in `sim/shaders/render.*`; speed-linked grain drives `--grain-o` on `<html>` (`app/globals.css`) and resets under reduced motion.
- **Accessibility:** Add a `<a className="skip" href="#main-content">Skip to text</a>` landmark link in `app/layout.tsx` targeting `<main id="main-content" tabIndex={-1}>` across hub and inner routes so keyboard focus jumps cleanly past chrome without altering layout or scroll behaviour.

---

## Contracts

```ts
// components/stage/sets.ts
export type SetId = 'about' | 'path' | 'work' | 'side' | 'contact';
export interface DepthReliefSpec {
  width: number; height: number;
  depth: Uint8Array;
  luma?: Float32Array;
}
export interface DepthSampleResult {
  positions: Float32Array; // length = count * 3
  luma: Float32Array;      // length = count
}

// components/stage/shots.ts
export interface Detour {
  id: string;
  fromP: number;
  toP?: number;
  cam: V3;
  look: V3;
  lens?: Partial<Lens>;
}
// Shots.detours?: Detour[];

// components/stage/bridge.ts additions
export type ShotsMode = 'cinematic' | 'legacy';
live.cityFrom: number;       // previous PLACES index before last flyTo()
live.camSpeed: number;       // smoothed screen-space camera speed, 0..1+
live.shotsMode: ShotsMode;   // 'cinematic' unless ?shots=legacy

// components/stage/depth.ts
export const AVAILABLE_DEPTH_ASSETS: readonly string[];
export function sampleDepth(
  color: Uint8ClampedArray | null, depth: Uint8Array, width: number, height: number, count: number,
  opts?: { scaleX?: number; scaleY?: number; depthScale?: number; jitter?: number },
): DepthSampleResult;
export function proceduralRelief(kind: 'portrait' | 'city', seed: string, width?: number, height?: number): {
  depth: Uint8Array; luma: Float32Array; width: number; height: number;
};
export function loadDepthAsset(slug: string): Promise<{
  color: Uint8ClampedArray; depth: Uint8Array; width: number; height: number;
} | null>;

// components/stage/atmosphere.ts, city-lights.ts, diorama.ts, trails.ts
export function createAtmosphere(parent: THREE.Object3D): {
  update(w1: number, sun: THREE.Vector3, camera: THREE.PerspectiveCamera, center: THREE.Vector3, radius: number, enabled: boolean): void;
  dispose(): void;
};
export function createCityLights(parent: THREE.Object3D): {
  update(w1: number, sun: THREE.Vector3, center: THREE.Vector3, radius: number, px: number, t: number, reduced: boolean, enabled: boolean): void;
  dispose(): void;
};
export function createDiorama(parent: THREE.Object3D): {
  update(w1: number, dt: number, t: number, camera: THREE.PerspectiveCamera, center: THREE.Vector3, radius: number, px: number, reduced: boolean, enabled: boolean): void;
  dispose(): void;
};
export function createTrails(parent: THREE.Object3D): {
  update(w1: number, dt: number, t: number, center: THREE.Vector3, radius: number, px: number, reduced: boolean, enabled: boolean): void;
  dispose(): void;
};
```

---

## Work packages

### P0: Seams, `detours` schema, city snapshot, Python depth script
- **Files:** `.gitignore`, `package.json`, `requirements.txt`, `scripts/depth.py`, `scripts/snapshot-cities.mjs`, `content/data/cities.json`, `components/stage/sets.ts`, `components/stage/shots.ts`, `components/stage/bridge.ts`, `components/stage/camera.ts`.
- **What to do:** Snapshot Natural Earth 1:50m cities; set up `.venv` + `requirements.txt` + `scripts/depth.py`; add `SetId`, `Detour`, `live.cityFrom`, `live.camSpeed`, `live.shotsMode`, integer-only filter under `?camera=linear`.
- **Acceptance:** `tsc`, `eslint`, `check-glsl`, `check:camera` pass; `content/data/cities.json` has `>= 1000` cities; `.venv/bin/python scripts/depth.py --help` exits 0 with `torch`/`transformers`/`PIL` installed.

### P1: Depth sampler, Shot 0 cold-open relief, Shot 4 city dioramas
- **Files:** `components/stage/depth.ts`, `components/stage/diorama.ts`, `components/stage/intro.ts`, `components/stage/globe.ts`.
- **What to do:** Build `sampleDepth`, `proceduralRelief`, `loadDepthAsset`; sample Shot 0 relief into `aFrom` in `intro.ts`; build tangent city particle dioramas rising on arrival in `diorama.ts` and mount in `globe.ts`.
- **Acceptance:** `qa:stage` `intro` passes (`done <= 5500 ms` classic, `hold` IoU `>= 0.85`, 0 double-name frames); `diorama` rises on settled `p = 1` and hides under `?shots=legacy` / `reduced`.

### P2: Globe atmosphere, night-side city lights, Shot 5 Frankfurt orbit
- **Files:** `components/stage/atmosphere.ts`, `components/stage/city-lights.ts`, `components/stage/globe.ts`, `components/stage/camera.ts`.
- **What to do:** Add Rayleigh rim shell (`atmosphere.ts`) and 1,249-city night-side point layer (`city-lights.ts`); add bounded (`<= 0.018` rad) idle Frankfurt orbit in `camera.ts`.
- **Acceptance:** `aimError() <= 0.03` rad across all 28 picks at 1440 and 390; night lights only illuminate where `dot(n, uSun) < 0.14`; `reduced` produces 0 pixel drift over 1 s.

### P3: Shot 3 great-circle flight comets & real `trails` verb
- **Files:** `components/stage/trails.ts`, `components/stage/globe.ts`, `components/stage/engine.ts`.
- **What to do:** Render great-circle comet head + fading contrail between `live.cityFrom` and `live.city` during `flyTo` (`live.transit`), plus ambient route pulses driven by `grammar.level.trails`.
- **Acceptance:** `trails` active during `flyTo` and `setVerb('trails', 1)`; zero `console.debug` unimplemented warning for `'trails'`; hidden under `reduced` and `?shots=legacy`.

### P4: Shot 1 role splash, Shot 2 crane, Shot 6 dive & melt
- **Files:** `components/hub/RoleRotator.tsx`, `components/stage/shots.json`, `scripts/check-camera.mjs`, `components/stage/sim/index.ts`, `components/stage/engine.ts`.
- **What to do:** Fire subtle `verb('splash')` on role roll; add `p = 0.55` (crane) and `p = 1.55` (dive) knots in `shots.json`; verify all segments in `check-camera.mjs`; drive transitional `diveMelt` in `sim/index.ts` around `p = 1.15..1.85`.
- **Acceptance:** `check:camera` passes all segments within `<= 5%` arc-length speed uniformity and exact integer `KEY` parity; `qa:stage` `reduced`, `routes`, `terrain` pass on both engines.

### P5: Optics & accessibility
- **Files:** `components/stage/sim/index.ts`, `components/stage/sim/shaders/render.vert.ts`, `components/stage/sim/shaders/render.frag.ts`, `components/stage/engine.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, inner route `<main>` pages (`app/**/page.tsx` where `<main>` is rendered).
- **What to do:** Add `uCamVel` motion-blur stretch and meaningful-event (`scan`/`splash`) bloom in sim render shaders; link `.grain` opacity via `--grain-o` to `live.camSpeed`; add `<a className="skip" href="#main-content">Skip to text</a>` and `#main-content` target landmarks.
- **Acceptance:** `check-glsl` passes (literal `edge0 < edge1`, no unguarded `normalize`); `Skip to text` visible on Tab with focus ring and `0` horizontal overflow at `320, 390, 768, 1440`; `qa:stage` 10/10 on both engines and Metal `perf:stage` within all budgets.

---

## Merge order, flags & risks

1. **Order:** P0 → P1 → P2 → P3 → P4 → P5 → full verification gate & visual audit.
2. **Flags & fallbacks:** `?engine=classic`, `?camera=linear`, `?shots=legacy`.
3. **Risks:**
   - **Software-GL perf & intro budget:** Extra globe sub-meshes only draw when `w1 > 0.002` (never during Shot 0/1 intro or Work/Side/Contact), protecting intro timing and frame rates.
   - **Additive bloom washout:** Event bloom multiplies strictly by `scanB` / active `splash` energy, keeping resting frames unchanged.
4. **Blocked on owner:**
   - Real portrait photo (for Shot 0 depth relief) and city photos (for Shot 4 dioramas) — procedurally substituted via `sampleDepth()` until supplied.
