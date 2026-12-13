# Design v2: "Same particles, different problems"

16 November 2026. This replaces Sections C, D and E of `MASTER_CONCEPT_DECK.md`. Sections A, B, F and G of that deck (skills, reconnaissance, architecture, open facts) still stand.

**See it first:** [prototype-v2.html](prototype-v2.html) is a working three.js + GSAP prototype of everything below. It is throwaway code, loaded from a CDN with no framework.

## 1. What the research says

Sonnet read the Awwwards portfolio winners list, the two resource pages you linked, and your Apex-Arena, Kodu and Aegis repositories. Codrops case studies and LinkedIn blocked automated reads, so technique detail from winners is thinner than I wanted; what follows is only what was actually readable.

| Finding | Evidence | What I took from it |
|---|---|---|
| Winners use tiny palettes | 11 of 13 recent portfolio winners use one or two colours, almost always near-black and off-white | Each world gets one background and one particle colour. No gradients, no third colour |
| GSAP is universal; WebGL is not | GSAP on 10 of 13; a WebGL or 3D tag on 6 of 13 | 3D is a differentiator, not a requirement. It has to mean something or it is decoration |
| Motion is what juries reward most | "Animations / Transitions" is the top developer sub-score on every winner with a breakdown | Spend the budget on one transition system done very well |
| Accessibility is where winners are weakest | Lowest or near-lowest sub-score almost everywhere (6.6 to 7.6) | An easy place to beat the field: reduced motion, keyboard, contrast |
| Jury weights | Design 40%, Usability 30%, Creativity 20%, Content 10% | Usability is worth more than creativity. Text must stay readable over the 3D at all times |
| No documented "many worlds, one connector" winner | None found in readable sources; the nearest pattern is one persistent canvas across pages | The concept below is less common than I assumed, which is good |
| The Techpresso prompts | 30 prompts for single-file static HTML portfolios; advice is to lead with the strongest project, give one real metric, name one centrepiece interaction | Useful as copy discipline; not a WebGL approach |
| The AI-tools collection | A gallery of 35 tools (Spline, Meshy, Luma, Runway, Midjourney and others), not guidance | Nothing needed for this design. Meshy or Luma could help later if you want scanned objects in the side-quests world |
| Apex-Arena already has a strong design | Ink `#050608`, bone `#EDEAE3`, data-only colour, Archivo wide + Martian Mono, a three.js "canyon" of order-book depth | The Work world echoes it (black, one hot colour, a terrain) so the portfolio and the project feel related |
| Aegis lists six things that did not work | Its README has a "What didn't work" section | This is the candid voice. Every project row carries one honest line |

## 2. The concept

One body of about 22,000 particles is on screen from the first pixel to the last. It never disappears and is never replaced. As you scroll, the same particles re-form into a different object for each part of your profile, and the page's colour world changes with them.

That is the connecting element you asked for, and it is also the argument: the engineer, the risk student and the person with side quests are one set of material, rearranged for different problems.

| Section | The particles become | World | Why this form |
|---|---|---|---|
| **About** | A loose, breathing shell | Off-white `#EEECE6`, ink particles | Unformed material: "I build things to understand them" |
| **Path** (work and study) | A globe that turns to face each city, with the route drawn between them | Night navy `#070B18`, pale blue `#9DB8FF` | Four cities is the true shape of the timeline |
| **Work** (projects) | A moving risk surface with three peaks | Black `#070706`, signal orange `#FF6A2B` | A loss surface for Aegis, an order-book canyon for Apex-Arena: the same picture |
| **Side quests** | Concentric rings that ripple like a record or a pond | Warm clay `#F1E3D6`, plum `#2A1426` | Sound, rhythm, time off the clock |
| **Contact** | A single straight line | Back to off-white | Everything resolves to one line: write to me |

During each change every particle leaves at its own moment and takes a turbulent path, so the transition reads as material in flight, not a crossfade.

### The connectors

1. **The particle body** (above).
2. **The colour world.** Background, text, hairlines and accent all move together over 0.9 s when a section takes over. Four worlds, one type system.
3. **The header rail.** Five section names with a line that fills for the active one. It is the only persistent chrome.
4. **One type system everywhere.** Instrument Serif for display, Geist for text, Geist Mono for coordinates, dates and figures. The worlds differ in colour and form, never in typography, which is what keeps four themes reading as one site.

## 3. How each section should deepen in the real build

The prototype shows the skeleton. These are the per-section set pieces the build adds, and which library does each.

| Section | Set piece | Built with |
|---|---|---|
| About | Pointer pushes the shell like a hand through smoke; headline lines rise out of a mask on load | three.js shader uniform for the pointer; GSAP SplitText |
| Path | Section is pinned; scroll scrubs the globe city to city while one panel swaps per city; a light travels along the route arc | GSAP ScrollTrigger pin and scrub; Aceternity's tracing-beam idea rebuilt as the route line |
| Work | Hovering a row re-shapes the surface for that project: Aegis shows the real 2020 loss limit as a ridge, Apex-Arena a bid/ask canyon, telemetry a pulse travelling across. Click opens the case study with the surface flattening into the page's chart | three.js morph targets per project; GSAP Flip for row-to-page; shadcn `Sheet` for quick view |
| Side quests | Rings respond to an actual audio track when you press play; photographs sit on the rings as a contact sheet you can spin | Web Audio analyser feeding a shader uniform; Aceternity's bento idea rebuilt as the contact sheet; shadcn `Dialog` lightbox |
| Everywhere | Command palette: jump to any project, city or side quest, copy email, download CV | shadcn `Command` |

Aceternity UI stays a pattern source, restyled to the four worlds, for the reason given in the deck: its components need a second animation library, and GSAP already does the work.

## 4. Writing rules

The copy in the prototype is the proposed voice. The rules behind it:

- **First person, plain verbs, short sentences.** "I build things to understand them."
- **One claim, one number, then stop.** A figure appears only where it carries the sentence.
- **Every project carries one honest line** about what did not work or is not finished. Kodu is described as unfinished because it is.
- **Emphasis is rare.** Bold marks the institution or project name in a line and nothing else.
- **No self-labels.** No "polymath", "passionate", "visionary", no emoji, no exclamation marks. The range is shown by the four worlds, so the text never has to claim it.
- **Recruiters get the answer in the first screen:** who, where, what, three figures, four links.

Open copy items carried over from the deck, still needing your ruling: the NYU lab name, the capstone wording, the Edge 2 description, and what you are looking for next (it would sharpen the Contact line).

## 5. Practices the build must keep

- **Text is the first paint.** The hero headline is server HTML and is never hidden while 3D loads.
- **The 3D chunk loads after idle**, only on capable devices. With reduced motion the particles hold still in each section's final form and worlds switch without animation.
- **Scroll is native.** No scroll hijacking; the globe section is the only pin.
- **One render clock**, paused when the tab is hidden.
- **Contrast** is checked per world. The particle layer sits behind text and is moved clear of the reading column on wide screens.
- **Phones get their own composition**, not a shrunken desktop. In the prototype the particles simply fade back on narrow screens; this is the main unfinished part of the design.

## 6. What the prototype now shows, and what it still does not

Built and checked at 1440 px and phone width, with no console errors:

- **The pointer parts the particles** in every section (mouse only).
- **Each project re-forms the surface.** Point at a row, or tab to it: Aegis is a ridge with a crash spike, Apex Arena a stepped order-book canyon, naval telemetry a travelling pulse, data-centre finance a field of towers, Kodu two hills joined by a bridge. On touch screens the row nearest the middle of the screen drives it.
- **A light travels the route** between the four cities on the globe.
- **The rings respond to sound.** "Play a tone" starts a generated placeholder arpeggio and each note kicks the ripple. It is labelled as a placeholder; real tracks replace it.
- **Search** (Cmd/Ctrl+K, or the Search button) jumps to any section, city or project. It stands in for shadcn's `Command`.
- **Phones have their own composition.** Each section opens with the object on a stage above the text, and the object recedes as the text scrolls over it.

Still not built:

- A pinned, scrubbed globe section and the row-to-case-study transition.
- Case-study pages themselves.
- Real photographs, tracks, CV and email (none exist in the repositories yet).
- shadcn components and the content pipeline, which need the real Next.js project.

## 7. Decisions I need from you

1. Does this direction land? If yes, I rewrite `DESIGN.md` and `PRODUCT.md` around it and the deck's Section G shrinks to the open facts.
2. The Work world's colour: signal orange (as shown), or the mint and vermilion of Apex-Arena's own palette.
3. Whether the Path section should be pinned (more cinematic) or free-scrolling as in the prototype (safer on phones).
4. Display typeface: Instrument Serif as shown, or a wide sans to match Apex-Arena's Archivo.
