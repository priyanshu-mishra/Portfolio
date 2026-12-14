# Phase 4 Blueprint: Work Districts, Real Boids Swarm & Lineage Links

> **Status:** Design contract for Phase 4 (`Work` districts `0..5`, real `swarm` and `links` particle grammar, and interactive `WorkDeck` controls).
> **Scope:** Visually dramatic, architecturally distinct 3D environments for all 6 Work projects while preserving all 10 `qa:stage` invariants, Metal GPU performance budgets, reduced-motion stills, and `?engine=classic` / `?camera=linear` / `?shots=legacy` fallbacks.

---

## 1. Visual & Spatial Design Goals

In Phases 1–3, Work was rendered by a single shared Gaussian mountain heightfield distorted smoothly across `uProj[0..5]`. Phase 4 keeps the underlying particle terrain in `classic`/`sim` intact (ensuring `?shots=legacy` and baseline particle legibility) and mounts **dedicated 3D architectural districts** (`components/stage/districts.ts`) plus real **boids swarm** (`swarm.ts`) and **animated hairline connections** (`links.ts`) when `w2 > 0.002` and `live.shotsMode !== 'legacy'`.

### Spatial Bounding & Room-Strip Containment (`checkRoutes` Contract)
All district, swarm, and link coordinates stay strictly within the Work stage envelope:
- Horizontal bounds: `x ∈ [-2.35, 2.35]`, `z ∈ [-1.55, 1.55]`
- Vertical bounds: `y ∈ [-0.45, 0.95]`
- Room-strip mode (`room > 0` on `/work/[slug]`):
  - `root.scale.set(1, 1 - 0.35 * room, 1)` compacts height so 100% of pixels remain inside the top `28vh` strip (`belowStrip < ink * 0.5 + 0.001`).
  - Idle motion scales by `1 - 0.85 * room` so `checkRoutes` left-half `splashAt(0.3)` diff remains cleanly separable from ambient animation (`dd > ctl * 2`).
- Reduced motion (`reduced === true`):
  - Every shader time uniform freezes, boids snap deterministically to their home formation, and `checkReduced` consecutive captures hold `diff <= 0.0005`.

### Honesty & Palette Rules
- Uses WORK_PALETTES[live.palette] (`apex` emerald `#45E0BC` / coral `#FF5A45`; `ember` orange `#FF4A1C` / gold `#FFC857`) harmonized with domain highlights.
- Every synthetic or illustrative control prints an explicit disclosure in the DOM:
  - Apex Arena: `Simulated order book — deterministic JS replay (Rust kernel carries SHA-256 proof).`
  - Naval telemetry: `Synthetic sensor field (live naval system is non-public).`
  - Data-centre finance: `Illustrative capital stack (NOI 75, debt 1,000, covenant 1.20x).`
  - Kodu: `Simulated dual-rail settlement (bank settlement is simulated).`
  - Aegis: credit: `Replay of a recorded run · 3 issuers (UPS, VOD, CMCSA) · 8/8 periods · 9-check verifier.`

---

## 2. Package Plan

### P0: Bridge & Contracts (`sets.ts`, `bridge.ts`)
- Add `WorkDistrictId = 0 | 1 | 2 | 3 | 4 | 5` and `DistrictFrameArgs` to `components/stage/sets.ts`.
- Add `live.workCtrl` state object and `setWorkCtrl(patch)` helper in `components/stage/bridge.ts` driving real-time 3D controls for all 6 districts without React re-render overhead.
- Remove the `console.debug` unimplemented warning for `'swarm'` and `'links'` in `setVerb()`.

### P1: Particle Grammar Verbs — `swarm` & `links`
1. **`components/stage/swarm.ts`** (`SWARM_N = 320`, 1 `THREE.Points` draw call):
   - **Credit mode (`proj === 5`)**: 3 colour-coded analyst flocks (`UPS` cyan, `VOD` amber, `CMCSA` coral) steering along parallel Z-lanes through the kernel into verifier gates, gated cleanly by `creditAsOf` (`1..8`).
   - **Apex mode (`proj === 1`)**: fast bid/ask liquidity burst agents darting across the canyon floor, surging on `order` / `crash`.
   - **Kodu mode (`proj === 4`)**: paired debit/credit value packets arcing symmetrically across the parabolic liquidity bridge.
   - **Orbital fallback**: responds whenever `grammar.level.swarm > 0.01` outside active districts.
2. **`components/stage/links.ts`** (`MAX_SEGMENTS = 360`, 1 `THREE.LineSegments` draw call):
   - Custom GLSL pulse shader sending luminous packets from segment start (`aPhase = 0`) to end (`aPhase = 1`).
   - Used for filing → kernel → claim lineage in Credit, cross-canyon trade arcs in Apex, anomaly triangulation in Naval, breach-to-covenant links in DC Finance, and paired ledger conservation arcs in Kodu.

### P2: Six 3D Work Districts (`components/stage/districts.ts`)
Uses instanced meshes, displaced contour grids, and hairline wireframes (≤ 12 active draw calls):
- **District 0 — `Aegis: risk`**: Real 1,741-day VaR elevation surface loaded asynchronously from `/data/aegis-var.json` (`aci`, `dtaci`, `garch`, `hist` lanes across Z) + real breach laser pillars placed at stored `levels[varConf].breach[varMethod]` indices + Basel green/amber/red floor bands.
- **District 1 — `Apex Arena`**: Dual terraced order-book canyon (emerald Bid cliffs `-X` vs vermilion Ask cliffs `+X`) flanking a glowing mid-price laser; responds to `Place Order` (`splash` + `links`), `Crash on Cue` (`melt` shear + recovery `gather`), and deterministic seeded `Replay` (`apexHash`).
- **District 2 — `Naval telemetry`**: Concentric sonar floor rings, sweeping translucent radar beam, 28 luminous anomaly spikes, and a draggable/slider height threshold disc sorting safe vs breached contacts.
- **District 3 — `Data-centre finance`**: 13 three-stratum capital towers (Senior teal / Mezzanine amber / Equity coral) arranged in an arc using `DscrWidget` maths (`DSCR = NOI / (DEBT * (0.05 + bp/10000))`) + a rising crimson `1.20x` covenant plane that fractures/melts breached equity crowns.
- **District 4 — `Kodu`**: Twin parallel settlement rails bridged by a double-arch parabolic structure; triggers balanced paired packets + `links` conservation arcs (`Δ = 0.00`).
- **District 5 — `Aegis: credit` (Verification Chamber)**: 8 glowing period filing slabs behind a sliding translucent **as-of cutoff wall** (`1..8`), 3 analyst `swarm` tracks feeding octahedral Kernel nodes, **9 concentric verifier torus rings** with sequential `scan` pulse + ring-6 repair-loop (`1/2`), and a radial **press-and-hold Approval Gate** (with scripted `409 stale revision` shatter).

### P3: Interactive Controls (`WorkDeck.tsx` + Widget Sync)
- `components/stage/WorkDeck.tsx`: Editorial hairline instrument deck (`--mono`, zero SaaS cards, zero glassmorphism) rendered on `/work/[slug]` (full controls + `aria-live` DOM readout) and compactly on `/` `#work` (synced to `live.proj`, zero initial `live.proj` mutation so `checkTerrain` baseline is unaffected).
- Sync `VarWidget.tsx` and `DscrWidget.tsx` to `live.workCtrl` so chart interactions simultaneously drive the 3D stage strip above.

---

## 3. Verification Gate & Performance Budgets
- `npx tsc --noEmit`, `npm run lint`, `npm run check-glsl`, `npm run check:camera`, `npm run check:var`, `npm run check:now`
- `npm run qa:stage -- --engine=classic` (10/10 PASS)
- `npm run qa:stage -- --engine=sim` (10/10 PASS)
- `npm run perf:stage` (Metal GPU: `sim T2 dt p90 <= 1.3 × classic`, `gpu <= 6 ms`, `sim pass <= 1 ms`)
- Visual audit at `1440`, `390`, `320` px (`0` horizontal overflow, verified screenshots across `/` Work rows and `/work/[slug]` rooms)
- `npm run build` (clean static export, `director:shots` absent in `.next/static`).
