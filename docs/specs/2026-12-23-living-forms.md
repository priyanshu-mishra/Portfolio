# Living forms, one thread, sixteen rooms

Asked for on 23 December 2026. Owner's words in short: reimagine the hero's aspects (risk, markets, sea, mat, light) dramatically; the globe must form from the particles before it, with a more interesting colour change; walk the projects once, not twice, closer together, on one dated thread; new scenes for Aegis: risk, Apex Arena and naval telemetry; a livelier resting field; keep data-centre finance and Kodu; nudge Aegis: credit; add Better With Less; many more side quests, a fighting game instead of the jiu-jitsu room, a music generator that shows what Claude Opus 5.6 can do, a type and motion tool.

## The idea
Nothing holds still. A form is no longer a finished shape the dots arrive at; it is a small system the dots live in, and the pointer is part of it.

## Hero
| Aspect | Was | Is | Pointer |
|---|---|---|---|
| Risk | forecast sheet | Sand: 1,741 real days pour onto a ledge and pile up; days past the limit run off the edge in red | moves the limit, with a live count |
| Markets | order book slab | A flock: buyers and sellers wheeling round one price | scares it; the panic travels |
| Sea | ship | One great wave that rises, curls and breaks, with a red buoy riding it | lifts the swell |
| Mat | belt knot | A throw, photographed many times on one plate, after Marey | scrubs the throw |
| Light | iris | A camera obscura: Frankfurt's real skyline through a pinhole, upside down on the far wall | opens and closes the hole |
| Sound | rings | Sand on a singing plate, moving between Chladni figures | changes the note |
| Interfaces | window | One screen that keeps re-laying itself out | the cursor is yours |
| Person | portrait in front | the same portrait, faint and far back | disperses it |

## Nightfall (About to Path)
Night rises up the page as a curved edge with the colours of a real dusk. Above it dots are ink; below it they are light. The network's dots are drawn in and wound into a sphere; land forms from them; only when they have arrived does the solid globe, its air and its lights appear.

## Work
One pinned screen. The dated index is the section: seven entries on one line from January 2025 to December 2026, oldest first, carrying on from the Path. Scrolling opens them in turn; the scene answers; hovering an entry previews it. The same line runs through the 3D scenes as a lit thread. Between projects the dots become the thread itself, not a landscape.

| Date | Project | Scene |
|---|---|---|
| Jan to Aug 2025 | Naval telemetry | The signal is the sea: rows of made-up readings roll in; the threshold decides which spikes light up |
| Aug to Oct 2025 | Kodu | unchanged |
| Apr to Oct 2026 | Data-centre finance | unchanged |
| Nov 2026 | Aegis: risk | A pressure vessel: each ring is a day, its walls are the forecasts, thorns are the losses that went through |
| Nov 2026 | Apex Arena | An arena: depth on both sides of the price as tiers, history rippling outward; the crash runs through it |
| Nov 2026 | Better With Less | A garbled receipt goes through a tiny cube and comes out as a name, beside a cube 290 times its size |
| Dec 2026 | Aegis: credit | as before, with evidence climbing the threads |

## Rooms
Kept: Sympathetic, Offbeat, The record, Darkroom, Careful what you ask for, Small rules, Every book. Removed: Position. New: Tells, One line, Loud letters, Bank run, Window seat, Marbling, Crease, What time is it, Slingshot.

## Fixed rules
Everything in docs/CREATIVE_DIRECTION.md. Data forms use published data; drawn ones say so. His face is never in front. Reduced motion gets stills.

## Where this stands (23 December 2026, evening)

Working, seen at 1440x900 in the dev server only: the hero's new forms, dusk and the wound globe, all seven Work scenes, the pinned dated thread in Work, the Better with Less page and its preview.

Changed after its last screenshot, so look again: sand, wave, plate, camera obscura and portrait framing; the heading's indent in Work.

To do:
- The strand through the Work scenes (`strand()` in `sim/shaders/motion.ts`) is too faint. Naval's lit spikes and Aegis: risk's thorns could be stronger.
- Horizon at the other three boundaries (into Work, Side, Contact): written, not looked at.
- Rooms. `bank-run` was reported finished by its builder and is not reviewed. `one-line`, `tells`, `loud-letters`, `marbling`, `window-seat`, `slingshot` were stopped part-way: read what is there before continuing. `crease` and `what-time` are placeholders. New spines still need their title fonts.
- Room counts in the text: colophon, /side, llms.txt, sitemap, palette, docs.
- `scripts/qa-stage.mjs` `checkTerrain` scrolls to rows; Work is pinned now, so it must use `#work-<slug>` or the scroll position.
- Not run: phone layout, reduced motion, classic engine, keyboard, speed, `qa:stage`, `next build`.
- Owner to answer: which parts of Better with Less were his, and whether his three teammates are happy to be named.
