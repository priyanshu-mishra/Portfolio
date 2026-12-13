# Revamp proposals: from a beautiful site to an instrument

Status: brainstorm, December 2026. Nothing here is approved or built. Every idea keeps the standing rules:

- No invented metrics.
- No SaaS cards, glassmorphism, skill bars or logo walls.
- Nothing reused from the old priyanshumishra.com.
- Every GLSL `smoothstep` keeps edge0 < edge1.
- Email and CV stay hidden until they are supplied.

---

## 1. Where the site stands today

### What already works, and should be protected

- **One persistent particle body across every route.** About, Path, Work and Side are one object changing shape, not four sections. Very few portfolios do this; most cut between scenes.
- **The globe is real geography.** It uses Natural Earth coastlines, aims at a city with an exact solve, and puts true great-circle kilometres on the route. That is a claim a visitor can check, and it matches the subject (risk, measurement, honesty).
- **The intro hands off into the page.** The particle name flies onto the real `<h1>` instead of fading to a separate page. That "one continuous camera" principle is the site's signature, and every new idea below should obey it.
- **The writing voice is unusually honest.** Each project carries a caveat ("a language model … made the forecast worse"; "no tests yet"). This is the strongest differentiator on the site and it is currently underused.
- **The plumbing is sound.** The site is fully static and has SEO, a custom cursor, a 404 page and a reduced-motion path.

### Shortcomings, ranked by how much they cost

1. **The particles describe, but don't prove.** The terrain metaphors ("loss limit as a ridge", "capital stacks as towers") are illustrations. Nothing on screen is the actual data. A quant or fintech reviewer will notice that the most expensive visual on the page carries no information. This is the single biggest gap.
2. **Visitors watch, they don't do.** Apart from picking a city and two small widgets (DSCR, VaR), the site is scroll-and-look. Top Awwwards portfolios in 2025–26 (Bruno Simon's rebuild, *Where Worlds Take Shape*, Brice Deguigne '26) all give the visitor agency: play, explore, break things.
3. **The content is thin where hiring decisions are made.**
   - Writing is empty; only a `__none__` placeholder ships.
   - The Side rooms say "coming".
   - There is no photograph, sound, CV or email.
   - "What I'm looking for next" is not stated anywhere.
   - A recruiter who arrives with 90 seconds has no route designed for them.
4. **Motion is mostly scroll-scrubbed.** Scroll-driven morphing is now the default Awwwards idiom. It is well done here, but it isn't what people will remember. There is no moment that responds to the visitor in a way they did not expect.
5. **Sound is absent.** The visitor writes and produces music, and the site is silent. Audio is already wired (`components/stage/audio.ts`), but there are no files for it.
6. **Mobile is a reduced copy.** The HUD is hidden and the cursor is off, so phones get the spectacle without the instruments. Most first visits from LinkedIn are on phones.
7. **Performance headroom is unknown.** On software GL the intro finished in about 5.0–5.6 s against a 4.5 s target. It has not been tested on Safari, Firefox or a real mid-range phone.
8. **The site doesn't change.** There is no sign of life between visits. A returning visitor (say, a hiring manager on a second look) sees exactly the same thing.

---

## 2. What the competition is doing, and the gap it leaves

| Reference | What it does well | What it leaves open for us |
|---|---|---|
| **Bruno Simon, folio 2025** (Awwwards SOTD, March 2026; Three.js + TSL so it runs on WebGPU or WebGL, Rapier physics, open source) | Total play: a driveable world, physics, sound | Its projects stay unexplained. Play replaces argument. |
| **Where Worlds Take Shape** (SOTD, May 2026) | The portfolio as a playable WebGL world with mini-games | The work is still found as objects in a world, not understood as ideas. |
| **Brice Deguigne '26** (Codrops) | A WebGPU portfolio "built like a simulation" | A simulation of itself, not of the person's domain. |
| **Quant portfolios on GitHub Pages** (Treasury yield-curve D3 explorers, Monte Carlo Streamlit demos, "living lab" sites) | Real, checkable demos with the method explained | Visually they're dashboards; nobody stays. |
| **Explorable explanations** (Bret Victor, Distill, Nicky Case) | Readers change parameters and see the argument move | Rarely tied to one person's real work. |

**The gap:** Awwwards portfolios have spectacle without proof, and quant portfolios have proof without spectacle. Nobody owns both, and this site is already halfway there. The thesis for the revamp:

> **Every visual on this site is a live instrument running on real data, and every claim can be checked.**

---

## 3. Signature ideas (the ones that would make the site his alone)

### S1. Make the particles the data

Replace each Work illustration with the dataset itself, rendered by the same particle body.

- **Aegis.** One particle column per out-of-sample day: 1,712 days, already in `content/data/aegis-var-2020.json`. Height is the realised loss and the ridge is the VaR line. Breach days glow, and March 2020 is a real spike rather than a drawn one.
  - Drag a confidence slider (95 → 99 → 99.5%). The ridge moves and the breach count updates against the Basel traffic-light bands.
  - The visitor is now auditing the model, not looking at a picture of one.
- **Apex Arena.** Run the existing JS port of the market in a Web Worker and feed live L3 order-book depth into the particles: bids on one wall, asks on the other.
  - The visitor clicks to place a market order and watches the book eat through levels.
  - A "crash on cue" control fires the scripted crash.
  - A "replay" control re-runs the exact sequence and shows the same hash, which makes determinism something you see happen.
- **Naval telemetry.** Synthetic sensor traffic, labelled as synthetic because the real data is the Navy's, with a precision/recall threshold slider.
  - Move it down and false alarms flood the field.
  - Move it up and a real anomaly slips through.
  - The thesis ("an alert is only useful if people still believe it") becomes something you feel.
- **Data-centre finance.** The 13 financings as towers built from their real capital stacks.
  - A rate-shock slider (0 → +200bp) recolours the towers as their DSCR drops through covenant.
  - The DSCR widget already does this maths, so this just gives it a body.
- **Kodu.** Every particle is a unit of money, and double-entry is enforced visually.
  - Send between rails (SEPA, card, stablecoin) and particles move as a debit and a matching credit.
  - The total stays constant on screen, so the ledger's invariant is visible.

**Why it differentiates:** the most expensive visual on the site becomes the proof. The 26k-particle engine is already the right tool; the work is new target-position buffers, not a new engine.

### S2. The receipts layer

Press `R`, or toggle a small "receipts" switch, and the whole site turns into its own audit trail.

- Every number gets a hairline tether to its source: the commit, the notebook cell, the PDF page, the live demo, or the date it was last checked.
- Numbers with no public source (the Navy work) are marked "private: client confidential" instead of being hidden.
- Build-time scripts verify each link and stamp a "verified on" date. If a source breaks, the claim greys out automatically.

This turns the "never invent metrics" rule into a visible feature. It is very hard to copy, because it only works if every claim is true.

### S3. "Stress-test this page"

This is the risk thread applied to the site itself. A single control applies a shock to the whole page:

- **Liquidity shock:** the particle body loses cohesion, and the layout's load-bearing elements stay up while the decoration falls away.
- **Rate shock:** the type tightens, spacing compresses and colours cool.
- **Recovery:** everything mean-reverts over a few seconds.

It is both a memorable Awwwards moment and a statement: he designs systems by asking what breaks first. Under reduced motion it becomes an instant before/after toggle.

### S4. Distance from the visitor, computed privately

At the end of the intro, the route draws one more arc: from the visitor's timezone city to Frankfurt.

- It is derived from `Intl.DateTimeFormat().resolvedOptions().timeZone`, with no geolocation prompt and no network call.
- A small line reads, for example: "You're about 6,200 km away. It's 14:20 here."
- The globe shows a live day/night terminator, computed from the sun's position on the client.

This is cheap to build. It personalises every first visit and sends no data anywhere.

### S5. The site as a lab notebook that keeps moving

- **Seismograph.** At build time, pull the public commit history of the linked repos (Aegis, Apex Arena, Kodu, this site) and draw it as a thin seismograph along the Path's time axis.
- **Changes since your last visit.** A returning visitor sees what changed since they were last here. The last-visit date is stored only in `localStorage`.
- **Now line.** The existing "Now" line becomes a dated, versioned log instead of one sentence.

This answers "is he still building?" without anyone having to ask.

---

## 4. Big swings (ambitious, buildable in weeks)

### B1. Writing as explorable essays

Launch Writing with two or three Distill-style pieces where the argument runs live. Each reuses the engine and the existing widgets. These are the strongest possible hiring signal for quant and fintech roles, because they show thinking, not just output.

1. **"What a 99% VaR promises, and how to check it"**: Kupiec and Christoffersen tests the reader can run on Aegis's data.
2. **"Why your trading agent's backtest is lying"**: replayed prices against a reactive book, using Apex Arena's port.
3. **"Thirteen data centres, one rate shock"**: the Klima Tag talk turned into an essay.

### B2. A 90-second guided tour

For recruiters, add a "Take the 90-second tour" control. The camera flies a scripted path through the strongest moments, with captions written like film subtitles. It has chapters, can be paused at any time, and never takes over the scroll: it drives the same camera the visitor drives.

It ends on "what I'm looking for next" and the contact sheet.

### B3. A print view that is the CV

Make `Cmd+P` on any page produce a typeset one-page CV or case study, generated from the same content collections. The reduced-motion view becomes a fully designed "plain edition" rather than a fallback.

The site and the CV can then never disagree. A recruiter who prints the page gets a CV without asking for one.

### B4. Side rooms as physical spaces

- **Photography: a darkroom.** The cursor becomes a loupe over a contact sheet. Clicking a frame "develops" it: particles settle from noise into the photo's luminance.
- **Music: a mixing desk.** Stems of one of his tracks, each fader driving one band of particles. Off by default and loud only on request.
- **Reading room: a shelf.** Books as spines built from particles, pulled from the Notion list at build time. A spine leans out on hover with the one-line "why".
- **Teaching AI safety: the cohort as a constellation.** Show the anonymous shape of a 30-person cohort and the syllabus as a path through it, with no names.

### B5. Sound design as part of the system

Generative Web Audio driven by the stage, never autoplayed:

- **Globe:** a low drone that changes key per city.
- **Work:** Apex Arena's order flow played as sound (fills as clicks, a crash as a falling sweep). Aegis breaches as single bell strikes.
- **His own music:** in the Side room.

One mute control, remembered across visits.

### B6. Mobile as its own instrument

- **Path:** a vertical scrubber you drag with your thumb.
- **Globe:** tilting the phone turns the globe (DeviceOrientation, with a permission prompt shown only after a tap).
- **Work:** each instrument (S1) gets a one-thumb control.
- **HUD:** returns as a bottom sheet instead of disappearing.

---

## 5. Delusionally ambitious (worth prototyping one)

- **D1. A grounded "ask my work" agent.** The command palette gains a question mode: "what did the Navy project actually ship?" The answer comes only from the site's own content, cites the paragraph it used, and says "not on the site" when it doesn't know. It runs on a small edge function. This ties directly to his AI-safety teaching, and refusing to make things up becomes the demo. Costs, a rate limit and a privacy note would need deciding first.
- **D2. Ambient multiplayer.** Other visitors appear as faint particles drifting toward the city of their timezone. There are no cursors, no chat and no identities; you only sense that the globe is inhabited. Built on a small realtime service (PartyKit or Supabase Realtime), and it switches off cleanly when the service is unavailable.
- **D3. A WebGPU compute engine.** Port the stage to Three.js TSL compute shaders for about a million particles, with flocking and fluid fields between worlds, and keep WebGL2 as the fallback. The renderer would tune itself to hold 60 fps on the visitor's device.
- **D4. A real-time market on the hub.** The Apex Arena kernel compiled to WASM, using the real Rust fixed-point book rather than the JS port, running in the browser. The SHA-256 determinism proof is checked live on the visitor's machine.
- **D5. Each project's share image rendered from its own instrument.** A headless build step renders each Work instrument's state as its share image, so a link to Aegis previews its real breach ridge.
- **D6. A quant puzzle in the console.** DevTools greets curious engineers with a short probability puzzle. The answer unlocks a hidden route that holds his notes on the hardest bug in each project.

---

## 6. Cross-cutting craft upgrades

- **Type.** Keep Instrument Serif, and give the display type one variable axis driven by state: weight follows the current world's "volatility" (the shock in S3, the breach density in Aegis). Type that reacts to the data is rare.
- **Transitions.** Use View Transitions between the hub and case studies. The project's instrument should stay in place while the article builds around it, so there is never a hard cut. This extends the "one continuous camera" principle to routing.
- **Cursor.** Each mode should say what the next action does ("drag to shock", "click to place order"), not only change shape.
- **Performance budget.**
  - Intro: done in 4.5 s or less on a mid-range Android.
  - LCP 1.8 s or less on 4G.
  - Under 150 KB of JS before the engine loads.
  - Test with real devices on Safari and Firefox, not only headless Chrome.
- **Content you need to supply before any of this lands** (unchanged, and still blocking):
  - Public email
  - `public/cv.pdf`
  - One track in `public/audio/`
  - Photographs in `public/photos/`
  - A ruling on the live Aegis figures
  - One clear sentence on what role you want next

---

## 7. Suggested order

| Phase | Ships | Why this order |
|---|---|---|
| 1 | Content: S5 "Now" log, B1 first essay, the "what I'm looking for" line, email and CV | The biggest hiring value per hour; no new engine work |
| 2 | S1 for Aegis and the data-centre work (the data and maths already exist), S2 receipts layer | Turns the spectacle into proof |
| 3 | S4 visitor arc and terminator, S3 stress test, B6 mobile instruments | The memorable moments |
| 4 | S1 for Apex Arena, Naval and Kodu; B2 tour; B3 print CV; B5 sound | Completes the system |
| 5 | Pick one of D1–D6 and prototype it as a throwaway first | The swing |

Each phase should end with real-device QA (Safari, Firefox, a mid-range Android, an iPhone) before the next one starts.

---

## Sources consulted

- [Awwwards: Where Worlds Take Shape](https://www.awwwards.com/sites/where-worlds-take-shape) and its [Three.js forum post](https://discourse.threejs.org/t/where-worlds-take-shape-a-playable-webgl-portfolio-built-with-three-js/92294)
- [Awwwards: Bruno's Portfolio case study](https://www.awwwards.com/brunos-portfolio-case-study.html)
- [Codrops: Brice Deguigne '26, a Three.js and WebGPU portfolio built like a simulation](https://tympanus.net/codrops/?p=126514)
- [Codrops: How I ended up turning my portfolio into a game](https://tympanus.net/codrops/2025/10/06/self-doubt-and-the-quest-for-fun-how-i-ended-up-turning-my-portfolio-into-a-game/)
- [What's new in Three.js (2026): WebGPU and TSL](https://www.utsubo.com/blog/threejs-2026-what-changed)
- [Awwwards portfolio winners](https://www.awwwards.com/inspiration_search/winner_category_portfolio/)
- Quant portfolio examples: [AS Quant Finance](https://astew24.github.io/quant-finance/), [Quantitative Finance Lab](https://ramtin-asadi.github.io/Quantitative-Finance-Lab/), [quant dashboard live artifact](https://red1108.github.io/projects/quant-dashboard/)
