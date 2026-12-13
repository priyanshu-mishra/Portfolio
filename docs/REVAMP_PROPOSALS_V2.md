# Revamp proposals v2: one take, one body, real data

Status: brainstorm, December 2026. This builds on [REVAMP_PROPOSALS.md](REVAMP_PROPOSALS.md); it does not replace it. Nothing here is approved or built.

The standing rules still apply to every idea:

- No invented metrics.
- No SaaS cards, glassmorphism, skill bars or logo walls.
- Nothing reused from the old site.
- Every GLSL `smoothstep` keeps edge0 < edge1.
- Contact details stay hidden until they are supplied.

---

## 0. The one idea

v1 said: *every visual is an instrument on real data.* v2 adds how it should feel:

> **The whole site is one continuous camera shot through one particle universe.**

Today the body changes shape *in place* while the page scrolls past it. In v2 the camera travels. About, Path, Work, the new credit platform and Side are **sets built at real positions in one 3D world**. Scrolling flies a single camera through them on an authored path: no cuts, no fades and no page loads, including when you open a case study. Think of a long single-take shot in film: the visitor is the camera operator, and the site is the set.

Everything below serves that: a bigger particle engine, a shot list, a set for each world, and the new project.

---

## 1. The engine: from 26k particles to a particle language

### 1.1 Simulation on the GPU

- **Move the simulation to the GPU.**
  - With WebGPU: Three.js TSL compute shaders.
  - Fallback: WebGL2 ping-pong framebuffers. This is the same technique Codrops' GPGPU tutorials use, and it runs everywhere the site runs today.
  - Every particle carries position, velocity, a target, a colour and an age. Forces are computed per frame instead of interpolating between two shapes.
- **Particle budget by device tier:**

  | Tier | Particles |
  |---|---|
  | Phone fallback | 26k (today's count) |
  | Laptop | 250k |
  | Desktop with WebGPU | 1M |

  The tier is chosen by timing the first 60 frames, not by guessing from the user agent. If frames drop, the tier quietly steps down.
- **Targets become fields, not lists.**
  - A shape is defined as a signed-distance field (SDF) plus a density map. Particles are attracted to the surface and flow along curl noise.
  - Morphs become physical: particles *pour* from the globe into the terrain, with turbulence, instead of tweening in straight lines.

### 1.2 A particle grammar

The reference you sent, **Gather 聚 by DAO**, offers a set of particle behaviours as verbs: drift, splash, gather, depth, swarm, melt, trails, links, scan, sparse and dense. Take that idea further: give each verb a **meaning**, and use it consistently across the whole site, so the motion itself becomes a language.

| Verb | What the particles do | What it means on this site |
|---|---|---|
| **Gather** | Converge onto a form | Something is verified or true. Data settles into shape only once it has a source. |
| **Drift** | Slow, curl-noise float | Idle, thinking, between sets |
| **Swarm** | Boids flocking in groups | Agents at work: the credit platform's analysts, Apex Arena's traders |
| **Melt** | Lose cohesion, sag under gravity | Stress: a rate shock, a VaR breach, a covenant failing |
| **Splash** | A radial burst from a point of impact | An event: an order fill, an anomaly firing, a click |
| **Trails** | Particles leave fading paths | Time: the route between cities, price paths |
| **Links** | Nearby particles draw hairlines to each other | Networks and lineage: from evidence to a calculation to a claim |
| **Scan** | A plane sweeps through, and particles light up as it passes | Audit: the verifier, the receipts layer |
| **Depth** | A photo lifted into 3D using its depth map | Memory: places and people |

A visitor who stays long enough starts to read the site without being told how: *melting means something broke.* No other portfolio has a motion vocabulary that carries meaning.

### 1.3 Depth photos (the "Gather" technique, done for this site)

Gather runs a monocular depth model in the browser (ONNX Runtime Web with FastDepth, and Depth Anything V2 Small as the fallback) to lift a flat photo into a 3D particle relief. For this site:

- **His own photographs.** Compute depth at **build time** with Depth Anything V2 Small (Apache-2.0) in a Node or Python script, and ship a small depth PNG next to each photo. There is no model download for visitors, and each photo can carry 250k particles as a relief.
- **Visitor photos: "Drop a place you've been".** On the 404 or Side page, the visitor drops up to four of their own photos. Depth runs **on their device**, nothing is uploaded, and the photos become a small particle diorama that is fun to fly around. Saying "nothing leaves your device" is itself a design statement on a site about honest systems.
- **Uses across the site:** the portrait in the intro (§3.1), each city's diorama on the globe (§3.2) and the darkroom (§3.6).

### 1.4 Optics: make it look filmed, not rendered

- **Depth of field.** Point sprites are sized and blurred by their circle of confusion, so focus can be pulled from the foreground to the background in a single shot.
- **Motion blur.** Sprites stretch along their screen-space velocity, so fast camera moves smear like a real shutter.
- **Bloom only where there is meaning:** breaches, fills, verified claims. Never as ambient glow.
- **Film grain and halation** at the edges of bright particles. The grain overlay already exists; tie its intensity to camera speed.
- **Chromatic aberration** only during the stress shock (§5.2), so the lens itself appears to be under stress.

---

## 2. The camera: an authored shot list, not a scroll scrubber

### 2.1 How the camera works

- **The path.** One Catmull-Rom spline for the camera position and a second spline for the point it looks at. Scroll maps to **arc length**, so speed stays even, and a critically damped spring adds inertia.
- **Each shot has a lens.** Field of view, focal distance, aperture and roll are keyframed along the path, so a shot can tighten from wide to telephoto.
- **Director mode (dev only, `?director`).** An in-browser tool to drag keyframes, scrub the timeline and export `shots.json`. Choreography becomes data that can be edited without touching code, and the existing `KEY` keyframes in `camera.ts` migrate into it.
- **Detours.** Clicking a city, a project or a node branches the camera onto a short side path and then rejoins the main one. The pick-hold logic in `bridge.ts` already does the hard part of this.
- **Reduced motion.** The same shots become still frames with crossfades. No movement is ever required to read the content.

### 2.2 The shot list

| # | Shot | Camera move | What happens |
|---|---|---|---|
| 0 | **Cold open** | Locked off, very long lens | Particles drift in darkness, then *gather* into a depth relief of his portrait, which collapses into his name. |
| 1 | **The hero** | Slow push-in, focus pulled onto the name | The existing hand-off onto the `<h1>` is kept. The roles rotate, and each new role briefly *splashes* the body. |
| 2 | **Leaving the hero** | Crane up and tilt down, about 90° | The ground falls away and the globe rises into view from below the frame. |
| 3 | **Path: travelling** | Orbit with a long lens; between cities, **whip pans** with motion blur | Each leg draws a great-circle arc as a particle comet with a contrail (*trails*). |
| 4 | **Arriving in a city** | **Dolly zoom** (the "Vertigo" effect): the camera moves in while the lens widens | The globe seems to swell. A depth diorama of the city rises from the surface. |
| 5 | **Frankfurt (now)** | Slow 360° orbit at street level of the diorama | Live day/night terminator, the clock and the "Now" line. |
| 6 | **Into Work** | **Dive**: straight down through the globe's surface, through the particles | The globe *melts* into the terrain field below. The transition is a physical fall, not a crossfade. |
| 7 | **Aegis (VaR)** | Low, wide lens, skimming the loss ridge; **bullet-time** at March 2020 | Time freezes, the camera orbits the spike, and breach days are lit. |
| 8 | **Apex Arena** | First-person flight **through the order-book canyon**: bids on one wall, asks on the other | The visitor's market order *splashes* through the price levels. During the crash the canyon walls collapse around the camera. |
| 9 | **Naval telemetry** | Locked off above the sensor field; a slow tilt | Pulses sweep across. Moving the threshold floods the field or empties it. |
| 10 | **Data-centre finance** | **Elevator shot**: vertical descent *through* a capital stack, tranche by tranche (senior, mezzanine, equity) | At +200bp the equity layer *melts* first; the camera feels the floor give way. |
| 11 | **Agentic credit platform** | Tracking shot along a 3D LangGraph pipeline; a **loop** for the repair cycle | See §4. |
| 12 | **Kodu** | Split screen: two cameras on two rails, merging into one | Money particles cross the bridge, and the total stays constant on screen. |
| 13 | **Side** | Handheld (very subtle shake), close and intimate | Darkroom, mixing desk, the reading shelf. |
| 14 | **Contact** | **Pull-back reveal** to the widest possible shot | Every set is visible at once as constellations: the whole universe the visitor just flew through. The contact line sits in the dark at the centre. |

### 2.3 Rules the camera keeps

- Never fight the visitor's scroll direction.
- Never move faster than the reading speed of the text on screen.
- Any shot can be interrupted.
- Every authored shot has a cheaper version for low tiers: same framing, fewer particles, no blur.

---

## 3. A set for each world

### 3.1 About: a portrait made of particles

- The cold open builds a depth relief from a photo of him (build-time depth, about 100k particles), lit from one side.
- When the cursor moves, the portrait turns slightly to follow it (parallax from the depth map). It is the closest a website gets to someone making eye contact.
- The portrait then *gathers* into the name and hands off to the `<h1>` as it does today.
- The rotating roles each have a particle signature: "risk modeller" gives a brief loss distribution; "network researcher", a flicker of *links*; "interface designer", a grid snap.

### 3.2 Path: a globe with a sky

- **Atmosphere.** A Rayleigh-scattering shell renders as a soft rim, plus a night side lit by **city lights** built from particles (population-weighted points, not a texture).
- **Live terminator.** The sun's position is computed on the client from the real time.
- **Flights.** Each leg is a comet travelling the great circle at a speed proportional to the true distance, with *trails*. The kilometre counter runs as the comet flies.
- **Dioramas.** On arrival, the city's photo depth relief rises from the globe like a pop-up book, then folds back on departure.
- **Life timelapse.** A scrubber, or holding `T`, plays the whole route from 2019 to now in about 20 seconds as a single continuous flight, with years ticking.
- **The visitor's arc.** One extra arc goes from the visitor's timezone city to Frankfurt (from v1: computed on their device, never sent anywhere).

### 3.3 Work: five sets in one landscape

Instead of one terrain that changes per project, there is **one landscape with five districts**. The camera flies between them, so each project gets its own place.

- **Aegis (VaR).**
  - The real 1,712-day ridge.
  - Drag the confidence level and the ridge moves.
  - Breach days *splash*. The Basel traffic-light zones are lit bands on the ground.
- **Apex Arena.**
  - A canyon of order-book depth, fed by the JS port running in a Web Worker.
  - The visitor places an order and sees it fill.
  - "Crash on cue" collapses the canyon; "replay" re-runs it and prints the same hash.
- **Naval telemetry.**
  - A field of synthetic sensors (labelled synthetic).
  - A threshold control trades false alarms against missed anomalies.
- **Data-centre finance.**
  - Thirteen towers built from their real capital stacks.
  - A rate-shock slider; DSCR breaches *melt* the floors.
- **Kodu.**
  - Two rails and a bridge.
  - Money crosses as particles; debits and credits *link* and the total stays balanced.
- **Agentic credit platform.** A sixth district; see §4.

### 3.4 Writing: essays inside the world

Essays are not separate pages. The camera parks beside a set and the essay text scrolls in a column next to it, with the set reacting live to each paragraph (the scrollytelling technique, in 3D). The first essays reuse the districts in §3.3.

### 3.5 Contact: the reveal

The final pull-back (shot 14) shows the whole universe. Hovering a constellation lights the path back to it, and clicking flies there. The contact line, the CV and "what I'm looking for next" sit at the centre in the dark: the end of the film.

### 3.6 Side: rooms for real

- **Darkroom.** His photos are developed as depth reliefs. The cursor becomes a loupe, and pressing and holding "develops" a frame: particles settle from noise, timed like a real print in a tray.
- **Mixing desk.** Stems from his own track; each fader drives one band of the particle field. The audio is analysed with Web Audio and moves the particles in real time.
- **Jiu-jitsu.** Two swarms of particles grapple using a simple pressure simulation: an abstract picture of "what pressure does to a plan". Just one quiet piece.
- **Teaching AI safety.** The cohort's anonymous shape as a constellation. The syllabus is a path through it.
- **Reading room.** Book spines built from particles, pulled from the Notion list at build time.

---

## 4. New project: the agentic credit platform

**Sources:**
- Live site: <https://priyanshu-mishra.github.io/agentic-credit-platform/>
- Code: <https://github.com/priyanshu-mishra/agentic-credit-platform>
- The repo is v0.1.0, created December 2026.

### 4.1 What it is (from the README, unembellished)

A multi-agent system that writes an institutional **credit memo without inventing a single financial number**. It has two layers that never mix.

**1. A deterministic kernel.**
- Raw SEC EDGAR and ESEF XBRL filings are archived verbatim and filtered by filing acceptance time (no look-ahead).
- Each ratio is computed in Python `Decimal` and stamped with a content-addressed SHA-256 `calculation_id` that links back to its evidence.
- Missing data stays `null` and is never coerced to zero.

**2. A five-stage LangGraph runtime** with Gemini models:
- **Planner.**
- **Parallel analysts:** one isolated lane per issuer (UPS, VOD, CMCSA), with policy-gated tools and at most 4 tool calls per turn.
- **Synthesizer:** every claim is bound to a `calculation_id`.
- **Nine-check deterministic verifier:** at most 2 bounded repair cycles; the run halts rather than publishing bad maths.
- **Human approval gate:** bound to an exact SHA-256 revision hash. A stale revision fails closed with a 409.

**Also in the repo:**
- A portfolio stress engine (DV01, duration, CS01, rate and spread shocks).
- A three-agent document RAG studio.
- Live SEC issuer search.
- Resumable SSE streaming.
- Opt-in, disclosed model failover with a 30-second circuit breaker.
- Offline replay of recorded runs with no API keys.

**Verified figures the case study may quote** (all from the README):

| Figure | Value |
|---|---|
| Python unit tests | 305 |
| PostgreSQL integration tests | 59 (364 pytest cases in total) |
| Playwright end-to-end tests | 10/10 |
| Point-in-time coverage | 8/8 periods for UPS, VOD and CMCSA |
| Verifier | 9 checks, at most 2 repair cycles |

**Caveats the case study must carry** (from the repo's own "honest status"):
- The paired single-agent vs multi-agent benchmarks are **placeholder simulations** (`simulated=true`).
- The portfolio book is a labelled **12-bond synthetic portfolio**.
- RAG uses three **synthetic sample** notes held in memory.
- VZ and FDX have 0/8 complete periods because of unmapped XBRL concepts.
- There is a single reviewer, no RBAC, and model costs are unknown.

This fits the site's voice exactly. The project's thesis *is* the site's thesis.

### 4.2 Naming collision (decided 14 Dec 2026: one family, "Aegis: risk" and "Aegis: credit")

The repo calls itself **"Aegis"**, and the site already has a project called **Aegis** (the VaR risk engine). Two projects with one name on the same page will confuse a reader. Options:

1. Give it its own name on the site, for example "Aegis Credit" or a descriptive title such as "Credit memo agents".
2. Rename the older one.
3. Present them as one family: "Aegis: risk" and "Aegis: credit".

**My pick is option 3, if it's true that both come from the same idea** (honest error bars, then honest numbers). That's yours to confirm.

### 4.3 The set: the Verification Chamber

This is a district in the Work landscape. The camera takes a tracking shot along the pipeline, which is built as architecture:

1. **The archive.** Filings stand as tall monoliths of particles, one per filing, timestamped. A glowing **as-of plane** cuts through them. Anything filed after it is greyed and unreachable, so look-ahead bias becomes a physical wall.
2. **The planner.** One particle mass splits into three lanes.
3. **Three analyst lanes.**
   - Three *swarms*, one each for UPS, VOD and CMCSA, fly down isolated corridors. They never cross.
   - Each tool call is a *splash* against the archive, capped at four per turn. A fifth attempt bounces off a gate.
4. **The kernel.** Numbers arrive as small dense clusters, each stamped with a short hash glyph (its `calculation_id`). *Links* draw back to the evidence filing.
5. **The synthesizer.** The three lanes *gather* into the shape of a memo.
6. **The verifier.** Nine rings stand in sequence, and the memo flies through them like a camera through hoops.
   - At each ring a *scan* plane sweeps it.
   - A number without lineage fails: that particle cluster *melts* and drops away.
   - A hard failure sends the camera around the **repair loop**, at most twice; a counter shows 1/2, 2/2.
   - If the third pass fails, the run halts on screen, deliberately.
7. **The approval gate.**
   - The revision hash materialises as a particle glyph.
   - The visitor **presses and holds** to approve.
   - If the memo changed while they held (a scripted "stale revision" variant), the glyph *shatters* with a 409. Fail-closed becomes something you can feel.
   - An approved memo *gathers* into a final, sealed form.

**Data and honesty:**
- Drive the set from the project's own published `docs/site/data/snapshot.json` and recorded fixtures. Replay a recorded run, so nothing is live and nothing calls a model.
- Label replayed runs "replay of a recorded run".
- Any benchmark visual inherits the **placeholder simulation** label in the set's readout.

**Two more instruments in this district:**
- **Rate and spread shock.** The 12-bond synthetic book (labelled) as a ring of particles. Drag the shock and see the DV01 and CS01 P&L flow.
- **Point in time.** Scrubbing the as-of date moves the plane through the archive; ratios recompute and missing values read `n/a`, never zero.

### 4.4 Draft entry (now shipped as `content/projects/aegis-credit.mdx`, with a sixth Work terrain)

```yaml
title: "Aegis: credit"
order: 2
summary: Agents write a credit memo; Python does the arithmetic. Every number traces to a filing line, or it doesn't ship.
caveat: "Benchmarks are placeholder simulations until live paired runs are wired; the stress book is synthetic. Both are labelled in the app."
label: Python + TypeScript / v0.1.0
ribbon: "3 issuers · 8/8 periods · 9-check verifier · 364 pytest cases · 10/10 E2E"
thesis: An AI system should be allowed to write a credit memo only if it can't invent a number, and a human signs the exact revision.
live: https://priyanshu-mishra.github.io/agentic-credit-platform/
code: https://github.com/priyanshu-mishra/agentic-credit-platform
threads: [risk, realtime, interfaces]
terrain: Nine rings and an as-of wall. Numbers without lineage fall.
```

Problem / Approach / What didn't work / What's next would come from `docs/ARCHITECTURE.md`, the ADRs and `PROGRESS.md` in the repo. That needs a reading pass before writing, with no claims beyond what they say.

---

## 5. Site-wide systems

### 5.1 Sound as physics

- Every particle verb has a sound:
  - *gather* is a rising chord
  - *melt* is a falling filter sweep
  - *splash* is a pluck
  - *scan* is a soft tick for each ring
- The globe drone changes key per city. Aegis breaches are single bell strikes.
- In the credit set, each verifier ring plays a note; a passing run plays a complete phrase, and a failed run stops on an unresolved chord.
- His own music plays in the Side room.
- Sound is off until the visitor asks for it, controlled by one switch that is remembered across visits.

### 5.2 "Stress-test this page", upgraded

The v1 idea, now in full 3D:

1. The shock hits.
2. The **whole universe melts**: sets sag and the camera loses its stability.
3. Chromatic aberration (§1.4) splits the lens.
4. Only verified content stays lit: in receipts mode, it is the load-bearing structure.
5. Recovery is a *gather*.

It doubles as the site's thesis: *what's real holds under stress.*

### 5.3 Receipts layer, in 3D

Pressing `R` makes every number on the page draw a *link* line into the 3D world, to the particle cluster or document it came from. In the credit set those lines are literal: `calculation_id` to `evidence_id`.

### 5.4 Time and place

- Lighting follows the **visitor's local time**: dawn, day, dusk or night grade.
- The globe's terminator is always real (computed on the client).

### 5.5 Feel

- Android: haptic taps on fills, breaches and the approval gate (Vibration API).
- iOS: none, which is a platform limit. Say so rather than fake it.

---

## 6. The wildest tier

1. **Readable by recruiters' AI agents (`llms.txt` and an MCP endpoint).**
   - The site publishes `/llms.txt` plus a small read-only MCP server describing his work, with every answer tied to a source.
   - A recruiter's AI assistant can ask "has he built multi-agent systems with human approval?" and get a sourced answer.
   - This is the agentic-credit thesis turned on the portfolio itself, and it is very on-theme for 2026.
2. **WebXR.** "Enter the universe" on Vision Pro or Quest: stand inside the globe and walk the Work landscape. Three.js supports WebXR, and the scene graph already exists. Even a short 3DoF version would be remarkable.
3. **Auto-generated trailer.** At build time, a headless browser flies the camera along the shot list and records a 30-second film (WebCodecs or ffmpeg). It becomes the LinkedIn post, the share preview video and the reduced-motion "watch instead" option. The site creates its own trailer every time it ships.
4. **A poster of your visit.** At the contact shot, "Keep this" renders a 4K print of the universe exactly as you flew through it: your route, your timezone arc, the projects you opened. It is drawn from the canvas on your device and never uploaded.
5. **Ambient presence.** Other visitors appear as faint *drift* particles near the city of their timezone; no identities. This could be a quiet signal in the final reveal: the universe is inhabited. It needs a small realtime service, and the site works identically without it.
6. **The real Rust kernel in the browser.** Apex Arena's fixed-point order book compiled to WASM drives the canyon, and the determinism hash is checked live on the visitor's machine.
7. **The site judges itself.** An `/audit` route runs every receipt link, the GLSL check, Lighthouse scores and the frame-time tier on the visitor's device, and prints a signed report. It is the portfolio of someone who builds verifiers.

---

## 7. What it takes (honest engineering notes)

- **Architecture.**
  - Simulation in a compute pass, rendering in one draw call per set, and sets streamed in by distance from the camera.
  - Content stays in the DOM for accessibility and SEO. The 3D is a layer *behind* real, selectable text, as it is today.
- **Budgets.**
  - The first meaningful paint must not wait for WebGL.
  - The engine chunk loads after idle.
  - Depth PNGs and per-set data stay under 150 KB each.
  - Intro done in 4.5 s or less on a mid-range Android.
- **Risk.**
  - A continuous camera is harder to keep accessible than sections. Every set needs a "skip to text" route, and focus order must follow the camera's order.
  - Reduced motion becomes the "stills edition" (frames from the trailer), not a broken copy.
- **Testing.** Safari, Firefox, iPhone, a mid-range Android and a WebGPU-capable desktop, for every phase. Software-GL headless QA is not enough for this tier.
- **What you need to supply.**
  - A portrait photo (for the depth intro)
  - City photos (for the dioramas)
  - One track with stems (for the mixing desk)
  - The naming decision in §4.2
  - Public email and CV
  - One sentence on the role you want next

---

## 8. Suggested order

| Phase | Ships | Why |
|---|---|---|
| 1 | Agentic credit platform case study (text and caveats) and the naming decision; Phase 1 content from v1 | It's real, new and strong; no engine work needed |
| 2 | GPGPU engine with the particle grammar; camera spline and director mode; migrate today's shots onto it | Everything else depends on this |
| 3 | Shots 0–6: portrait intro, crane, globe with atmosphere and dioramas, dive into Work | The first 30 seconds are what people remember |
| 4 | Work districts with real data, including the Verification Chamber | Proof |
| 5 | Side rooms, sound, contact reveal, stress test 3D, receipts in 3D | Completes the film |
| 6 | One wild-tier item, prototyped as a throwaway first (I'd pick `llms.txt` and the MCP endpoint, then the trailer) | The swing |

---

## Sources

- **Gather 聚 Lite by DAO:** <https://gather.be-of-dao.com/>. It lists its own credits:
  - ONNX Runtime Web
  - FastDepth
  - Depth Anything V2 Small (Apache-2.0)
  - Particle modes: drift, splash, gather, depth, swarm, melt, trails, links, scan
- **Agentic credit platform:**
  - Repo: [priyanshu-mishra/agentic-credit-platform](https://github.com/priyanshu-mishra/agentic-credit-platform) (README, honest-status tables)
  - [Live site](https://priyanshu-mishra.github.io/agentic-credit-platform/)
- **Igloo Inc** (Awwwards Site and Developer Site of the Year 2024; custom volume data exporter and fluid simulation): [case study](https://awwwards.com/igloo-inc-case-study.html), [annual awards](https://www.awwwards.com/annual-awards-2024/site-of-the-year)
- **Lusion:** [Awwwards case study](https://awwwards.com/case-study-for-lusion-by-lusion-winner-of-site-of-the-month-may.html)
- **Codrops:**
  - [WebGPU fluids](https://tympanus.net/codrops/2025/01/29/particles-progress-and-perseverance-a-journey-into-webgpu-fluids/)
  - [WebGPU fluid simulations](https://tympanus.net/codrops/2025/02/26/webgpu-fluid-simulations-high-performance-real-time-rendering/)
  - [GPGPU particles with Three.js](https://tympanus.net/codrops/2024/12/19/crafting-a-dreamy-particle-effect-with-three-js-and-gpgpu/)
- **Earlier references:** see [REVAMP_PROPOSALS.md](REVAMP_PROPOSALS.md)
