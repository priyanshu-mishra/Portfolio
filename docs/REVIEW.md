# Review guide: prototype v3

Open [prototype-v3.html](prototype-v3.html). It is throwaway code; its only job is to let you decide.

## How to review (about ten minutes)

1. **Scroll the whole page once, slowly, on a wide window.** Watch the transitions between sections more than the sections themselves.
2. **In Path, stop on each city.** The camera pulls back while travelling and pushes in on arrival; the readout bottom-left shows coordinates and real great-circle distance travelled.
3. **In Work, move your mouse down the project list.** The terrain re-forms and the camera swings to a different side for each one; the readout says what the terrain depicts.
4. **In Side quests, scroll through.** The view starts looking straight down on the rings and tilts up. Press "Play a tone".
5. **Open "Review options" (bottom right).** Flip each option and look again. Then press "Copy my choices" and paste the result into the chat.
6. **Narrow the window to phone width** and scroll once more.

## What is new since v2

| Change | Where to see it |
|---|---|
| Real coastlines (Natural Earth) and a latitude/longitude grid on the globe; the far side recedes | Path |
| A camera that moves: pushes in on each city, skims low and wide-angle over the terrain, swings per project, tilts from top-down over the rings, pulls back at the end | Everywhere after About |
| Field of view changes per world (tight on the globe, wide on the terrain) | Path to Work |
| Particles change character per world: round dots, square data pixels, hollow rings; they glow on the dark worlds | All |
| Two-colour bodies: the terrain runs from ember to gold with height; the rings from plum to clay with radius | Work, Side quests |
| Display type changes per world: serif, wide capitals, italic | About, Work, Side quests |
| A survey grid fades in behind the two "measured" worlds | Path, Work |
| A readout that explains what the 3D is showing | Path, Work |

## The six decisions

The review panel captures these. Defaults are what the page shows when it loads.

| # | Decision | Options | My pick |
|---|---|---|---|
| 1 | Camera | Cinematic / Calm | **Cinematic**, with Calm applied automatically under reduced motion |
| 2 | Globe | Real coastlines and grid / Plain sphere | **Real coastlines** |
| 3 | Work colours | Ember to gold / Apex Arena's mint to vermilion | **Ember.** The mint palette ties to Apex Arena but makes Work look like one project's page |
| 4 | Display type | Changes per world / Serif everywhere / Wide sans everywhere | **Changes per world**, but I am least sure of this one: the wide capitals in Work are loud |
| 5 | Particle style | Changes per world / Round everywhere | **Changes per world** |
| 6 | Anything else | Free text in the panel | |

## Known gaps, so you do not have to find them

- Hover and keyboard focus could not be exercised by my test browser; I drove the project terrains by setting state directly. Please confirm they respond to your mouse.
- On a phone I confirmed the Work section and that nothing overflows; I did not get a clean capture of the Path section there.
- The towers for "Data-centre finance" read as floating plates from some angles.
- There are still no case-study pages, no real photographs, tracks, CV or email, and no shadcn components (those need the real project).

## After you confirm

1. I lock your six choices into `DESIGN.md` and `PRODUCT.md`.
2. You answer the open facts from `MASTER_CONCEPT_DECK.md` Section G, items 14a to 14k (what you are looking for next, the NYU lab name, the capstone wording, the Navy boundary, CV, email, creative material).
3. Opus runs the five engineering spikes from the deck, adjusted for this design (the Flip spike is replaced by "particle morph and camera on a mid-range phone").
4. Build starts.
