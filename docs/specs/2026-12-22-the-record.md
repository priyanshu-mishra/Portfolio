# Spec: The Record

Status: **look proposed through live prototypes, waiting for approval.** No site code has changed. Evidence: [the review](../REVIEW_2026-12.md).

## 1. Intent

Make risk, quant and systems hiring managers remember one image, and make that image his actual work.

**The idea.** Aegis has published 31,338 forecasts: 1,741 trading days × 9 models × 2 confidence levels. 1,058 of them were wrong. Every particle in the hero becomes one of those forecasts, and the visitor watches the wrong ones break. At the 99% level there are **9 days when all nine models failed together**.

![Rough still from the real data](img/sheet-dark.jpg)

This still is a throwaway render of the real file (`img/sheet.py`), not a mock-up. The cliff on the left is March 2020. It is the floor for quality: the build adds light, density, motion and a better camera. [Light version](img/sheet-paper.jpg).

**Goals**
- One memorable moment within 10 seconds, made of real records.
- Every 3D set is either real data or labelled as illustrative on the canvas.
- Copy and picture never compete for the same pixels.

**Non-goals:** a new renderer, new sections, a CMS, a chatbot.

**This fails if** it looks like a chart, if text gets harder to read, or if any mark on screen has no record behind it.

## 2. Approaches considered

| | A. The Record (picked) | B. The Live Market | C. The Film |
|---|---|---|---|
| Idea | Particles are real forecasts that hold or break | The site runs on the Apex Rust kernel, and visitors crash it | Volumetric capture of him and his cities |
| First 10 s | A calm sheet forms, time sweeps, March 2020 tears it | A live order book; one click triggers a crash | A lit portrait dissolves into Frankfurt |
| For | Nobody else can copy it; data is already in the repo | Interactive and technical | Most human |
| Against | Could read as a chart | Rests on one simulated, unfinished project | New shoots, heavy files, says nothing about risk |

**Pick: A, using B's kernel for the Apex set.** It gives the particle body a meaning: a point keeps its identity as it travels through the site.

**Cost of the pick.** The hero leads with risk, so his systems work arrives later. The Apex set in phase 4 has to balance that.

## 3. The look (prototyped 22 December)

Open `prototypes/the-record/` through the `specimen` server. These pages are throwaway studies, not site code.

**One idea ties the site together: fine marks that are really records.** Threads, dots and drafting lines, on the existing cream and night-blue worlds. Red means one thing only: something broke. The route line is the single exception, and it uses a lighter orange.

| Piece | What it is | Still |
|---|---|---|
| Hero | A cloth of threads: 18 real series, faint filler between. 1,058 red needles drop from the limit that broke to the loss that broke it. A bar ties the nine models together on each of the 9 shared failures | [hero](img/hero.jpg) |
| Portrait (chosen by Priyanshu) | 31,338 dots, one per forecast, leave the sheet and settle into his likeness. It turns in shallow relief | [dots](img/portrait-dots.jpg) |
| Cities | A street plan that stands up into an architect's model: matt plaster, low sun, pencil edges, one route line landing | [city](img/city.jpg) |
| Globe | A dotted globe turns until the chosen city is on top, then the camera falls into its street plan with no cut | [globe dive](img/globe-dive.jpg) |
| Apex room | A canyon of time × price × depth from one recorded kernel run (seed 42, 300 ticks, hash `4ee5fa37…725614`, equal to the published one). At tick 150 sell levels drop to 1 | [apex](img/apex.jpg) |
| Credit room | A real memo with roots: 23 claims, 18 calculations, 57 pieces of evidence, three issuers. Picking a claim traces it down in blue | [credit](img/credit.jpg) |

**Not taken:** a banknote-engraving portrait ([still](img/portrait-lines.jpg)). **Rejected after looking:** solid metal bands for the hero (read as roofing and hid the failures); a cut-paper portrait (fell apart from the side); photo textures on cities.

### Camera

Every move changes what the viewer understands. No idle orbiting, no cuts, one smooth rail per section, and a small pointer sway.

| Section | Move | What it reveals |
|---|---|---|
| Hero | Wide, then a dive to March 2020 | A calm surface has a cliff in it |
| | Under the cloth, looking up | The losses that went through the limit |
| | A skim along 2021 to 2024, rising overhead | Failures cluster in time |
| | Back out to the wide view | The same shape, now marked |
| About | The sheet seen edge-on, then a turn to face the portrait | The same dots become a person |
| Path | Globe, dive, straight-down plan, tilt, low pass between towers, climb out along the route | From map to place to journey |
| Aegis room | Track alongside the blade as it moves | Which model fails, and when |
| Apex room | Fly the price line between walls of orders; rise over the crash; follow the fall; pull back to the whole run | Depth disappearing, then the slide after it |
| Credit room | Read the memo, follow one claim down through calculation and evidence, step back | Every number has a source |
| Contact | Straight on, slow stop | Everything settles to one line, bad days standing above it |

### How sections connect

Prototype: `prototypes/the-record/journey.html`. The same 31,338 dots take seven shapes. No dot is added or removed on the way, and each stays the same forecast. ([first half](img/journey-1.jpg), [second half](img/journey-2.jpg))

| Handover | Motion | Why |
|---|---|---|
| Record to portrait | Threads loosen, dots lift and settle, left to right | The work becomes the person |
| Portrait to globe | The likeness wraps around a sphere while a shadow edge crosses the page | The person becomes the journey |
| Globe to city | Dots gather over the surface into one place, then the plan stands up | The world narrows to home |
| City to order book | Blocks slide at right angles, one axis at a time | Streets and orders are both grids |
| Order book to roots | After the crash the walls unravel and fall as a light page comes down | Prices give way to evidence |
| Roots to one line | Threads pull tight; every forecast returns to its own date and the 1,058 broken ones stack above it in red | It ends where it began |

- Light and dark change by a moving edge, never a fade. Dots read the same edge, so each one always contrasts with what is behind it.
- Solid models rise inside the dots at a rest and sink before the next handover.
- The site should drive this with scroll. Reduced motion shows each resting shape as a still.

## 4. Rules for every phase

- R1. Each set names its data file, source commit and date. A script bakes the file; nobody types numbers by hand.
- R2. Synthetic sets carry the word "Illustrative" on the canvas.
- R3. At 1100 px and wider, copy takes the left 5 columns and the stage the right 7. Their boxes do not overlap.
- R4. Text contrast is at least 4.5:1 measured on the final composited pixels.
- R5. Reading text is at least 14 px. Monospace is for figures only.
- R6. Reduced motion gets a composed still, not a frozen frame.
- R7. 95% of frames within 16.7 ms on the Mac at retina, and within 33 ms on a real mid-range Android phone.
- R8. Shaders keep literal `edge0 < edge1`. No flashing above 3 per second.
- R9. A phase ends with `qa:stage`, a build, and screenshots at 1440 and 390 px.

## 5. Phases

### Phase 0: Truth and layout

| Requirement | Done when |
|---|---|
| Remove the fake digests, the false "linked" claim, and every internet city photo, from Photography and from the globe | No hard-coded hash in `components/`; no internet photo is left in `public/` |
| Correct the particle count and the Apex browser claim | Copy matches the code and the Apex README |
| Apply the 5/7 layout to Work; move Contact shapes off the text | R3 passes in an automated box check |
| Replace the 28% strip on inner pages with one full-height opening, then a sticky figure beside the text | No text crosses a canvas edge at 1440 or 390 px |
| Collapse the header status to one line; raise small text; hide placeholders | Under 10% of characters below 13 px on every page |
| Fix the button label, heading order and `R` shortcut | Zero axe violations on five pages |
| Fix the Contact GPU spike | At most 5 ms at retina |

### Phase 1: Light

One half-float render target; solid, depth-tested geometry; bloom on breaches only; tone mapping; soft contact shadows at the top tiers.

Done when: no overlap burns to pure white, the pass adds at most 2 ms at retina, and low tiers skip it cleanly.

### Phase 2: The Sheet (the decision point)

| Requirement | Done when |
|---|---|
| Hero sheet: x is time, z is model, y is the loss limit. Extra particles subdivide the surface, stay dim and are never counted | QA counts 31,338 records and 1,058 lit breaches against the JSON |
| Opening: name on screen at once, threads draw in, time sweeps from 2020, needles drop | At most 2.5 s to a usable page; slow-4G largest paint at most 2.5 s |
| Hovering or tabbing to a point shows its model, date, limit and return | Ten random points match the JSON |
| **Nine Days:** scrolling slows time at each shared failure; nine ribbons snap | Exactly the 9 dates below, each shown as real text |

The 99% dates, given as the day the loss landed: 25 Feb and 9 Mar 2020; 26 Nov 2021; 9 Mar 2022; 30 Apr 2024; 3 and 4 Apr 2025; 30 Jan and 5 Jun 2026. The file stores the forecast date, one trading day earlier.

**Stop here and look.** If the Sheet is not striking on screen, the pick is wrong, and the later phases should not start.

### Phase 3: The portrait and the Aegis room

- **Portrait.** The hero's records travel into About and form it. *Done when* dot count equals record count, reduced motion shows the finished portrait, and Priyanshu approves the likeness.
- **Confidence blade.** Drag a plane between 95% and 99% and across models. Failures fall into a pile beside the expected pile. *Done when* counts match the JSON for all 18 combinations, by mouse and keyboard.
- **The cost of being wrong.** Buy-and-hold against volatility targeting, as two ribbons with drawdown carved below. Data: `strategies.json` in the public Aegis repo (1,712 days). *Done when* 20 sampled days match within 0.5%.

### Phase 4: Apex runs for real

The public repo already contains `crates/apex-wasm`, with `verify_determinism` and `snapshot`. The visitor's own browser runs seed 42 and compares the hash; the order book becomes a time × price × depth canyon.

Done when: 300 ticks at seed 42 give `4ee5fa37…725614`, matching the repo's `verify.json`, computed on the visitor's machine.

Dependency: `snapshot` returns only an end state. A baked recording works and is prototyped (`data/apex.json`, recorder in `data/apex-record.rs`), so the live version is an upgrade, not a blocker.

### Phase 5: Provenance

- **Credit memo tree.** Click a figure and tubes grow from it through the calculation to the filing. Data: `snapshot.json` in the credit repo (UPS, Vodafone, Comcast). *Done when* every branch ends at a real ID. The public file links evidence to a company, not to a single filing, so the threads end at that company's stack until the credit repo exports that link. The memo's status is "waiting for approval" and must be shown.
- **Receipts, rebuilt.** Each figure's line follows its actual record in 3D. *Done when* the end stays within 4 px of its point as the camera moves.
- **Stress that stresses.** The worst day in the file (a 7.86% loss, landing 9 March 2020) runs through every set. *Done when* at least 15% average pixel change at peak, and full recovery in 4 s.

### Phase 6: The rest of the world

- **Path.** Keep the globe. Replace the photo rectangles with the prototyped city models, built from OpenStreetMap outlines and credited. *Done when* all eleven stand up, at most 150 KB each compressed. Frankfurt, New York, London and Singapore are ready. Mumbai and a fuller Abu Dhabi failed to download on 22 December (public servers busy), and the other five are not tried. Only 47% of Frankfurt's buildings have a known height. Also repair row 106 of `land-mask.ts` (about 16.5° S): it draws a false ring of land around the globe. Where heights are missing the model shows a default of 10 m, and the caption says so.
- **Data-centre finance.** Thirteen towers under a rising covenant plane, labelled illustrative.
- **Naval and Kodu.** Strong typography, no 3D: one is confidential, the other is paused.
- **Contact.** One line of forecasts by date, with the broken ones stacked above it. No loose shapes.

### Phase 7: Launch

CI, a CV, a new trailer and share image, a real-phone pass, Safari and Firefox, then deploy.

## 6. Decisions already made

- **Stay on WebGL2.** Nothing above needs WebGPU, and moving means rewriting every custom shader. Reconsider above a million particles.
- **Delete:** the blob, the decorative swarm, Contact's shapes, tilted city photos, the 28% strip, the Kodu pylons.
- **One page per phase, no further vision documents.**

## 7. Risks

| Risk | Response |
|---|---|
| The Sheet reads as a chart | Phase 2 is a stop point; camera and light come first (phase 1) |
| Phones cannot run it | Lower tiers keep all 31,338 records and drop only the filler points |
| Aegis refreshes and the counts change | The baked file is pinned by date; copy reads its numbers from the file |
| Breach flags and rounded returns disagree by a few days | Checked: up to 3 days per model. Use the published flags, never recompute |

## 8. Answers and open questions

| Question | Answer |
|---|---|
| City photos | Taken from the internet, so they all go. Replaced by the city models |
| Face on the site | Yes, stylised, shown first. Two options prototyped |
| Public email | `priyanshu.mishra.info@gmail.com` confirmed |
| Launch address | `priyanshumishra.com`, replacing the old site, after everything else |
| Portrait style | Forecast dots |
| **A larger original of the portrait photo** | Wanted. The current face is about 80 pixels wide, which limits eyes and mouth |
| One extra export in the Apex repo | Open, phase 4 |
| CV, "what I'm looking for next", music stems | Open, phase 7 |
