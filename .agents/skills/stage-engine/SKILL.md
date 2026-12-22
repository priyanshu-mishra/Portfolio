---
name: stage-engine
description: Use before changing anything in components/stage/ (particles, shaders, GPU sim, camera, shots, director, intro, globe). Lists the contracts and invariants that must survive and how to test them.
---

# Changing the particle stage safely

Read first: `docs/handoff/HANDOFF.md` and `docs/research/phase2-blueprint.md` (contracts).

## Contracts you must not break
- `bridge.ts`: `live`, `flyTo`, `holdWhileScrolling`, `splashAt(x01)`, `verb(v, opts)`, `setVerb(v, level)`, `grammar`. Verbs are no-ops under reduced motion or when the stage is not running.
- `body.ts`: the `Body` interface; `chooseEngine()` order: URL `?engine` → `sessionStorage.engine` → software GL → capabilities → `DEFAULT_ENGINE`.
- Uniform names are frozen: `uP, uT, uSize, uPx, uAlpha, uAspect, uRepel, uBeat, uBass, uMid, uHigh, uFocus, uDof, uRipX, uRipAge, uColor, uColor2, uPtr, uSun, uProj[6], uIntro, uGather, uShimmer, uNameSize, uLand, uNameZ`.
- `organism.buildTargets(n)` must reproduce today's targets exactly at n = 26000.
- `camera.ts`: one `rigAt(p)` feeds both the rig pose and the city aim solve; the rig stays piecewise-linear. `KEY` stays exported. `?camera=linear` is the legacy camera.
- The intro block exists twice (classic `shaders/particles.vert.ts` and `sim/shaders/chunks.ts`). Change both or neither.
- Director code loads only inside `process.env.NODE_ENV !== 'production'` with `?director`.

- Components must copy `live.*` into React state before rendering it: the React Compiler caches direct reads and never repaints them.

## GLSL rules
- `smoothstep` edges are literals with edge0 < edge1. Run `npm run check-glsl`.
- No unguarded `normalize`. Clamp `dt` (≤ 1/30). Float textures RGBA32F, not half-float, for positions.

## Test
- `window.__stage` exists in dev or with `?qa`: `engine`, `tier`, `count`, `events`, `flyTo(i)`, `aimError()`, `pinScreen(i)`, `perf()`, `splashAt`, `verb`.
- `npm run qa:stage -- --engine=classic` and `-- --engine=sim`; `npm run perf:stage` on a real GPU.
- Headless Chromium: the cached browser at `~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`, args `--use-angle=swiftshader --enable-unsafe-swiftshader` for software GL, or `--use-angle=metal --ignore-gpu-blocklist` for the GPU.
- Run SwiftShader browsers one at a time.
