# Phase 5 & Phase 6 Blueprint: Side Rooms, Sound as Physics, Stress Test, Receipts, Contact & `llms.txt`

> **Status:** Design contract for completing the site film (Phase 5) and publishing static agent-readable provenance (`public/llms.txt`, Phase 6).

---

## 1. Phase 5 Packages

### P0: Sound as Physics (`soundscape.ts`, `SoundToggle.tsx`)
- **Opt-in only:** Sound starts **OFF**; `AudioContext` is created lazily only after the visitor clicks `Sound` in `Header` or toggles sound from `PaletteBody` (`sessionStorage['sound'] = 'on'|'off'`).
- **Silent under `live.reduced === true`.**
- **Event sound synthesis (no external audio assets required):**
  - `verb('gather')` → soft rising fifth sine chord.
  - `verb('splash', { x01 })` → stereo/frequency-mapped pluck (`x01 ∈ [0..1]`).
  - `verb('scan')` → short high-Q verifier tick.
  - `setVerb('melt', > 0.3)` → descending low-pass filter sweep.
  - `flyTo(i)` → gentle city chime pitched by latitude/index.
- **Android haptics:** Short `navigator.vibrate?.(12)` on stress/splash/approval triggers when supported; colophon explicitly states iOS Safari does not expose web vibration.

### P1: 3D Stress-Test (`Shift+S`), Receipts Layer (`R`) & Local-Time Lighting (`StageControls.tsx`)
- **Local-Time Grade (`data-time`):** Computed strictly client-side inside `useEffect` (`dawn` 05–08, `day` 09–16, `dusk` 17–20, `night` 21–04) on `<html data-time>` to warm/cool paper accents gently on light worlds without breaking dark-world contrast or SSR hydration.
- **3D Stress-Test (`Shift+S`, Palette action, Contact button):**
  - Fires a 2.6 s sequence: `live.stress = 1`, `body[data-stress="1"]` (lens split chromatic styling on display text while sourced numbers hold highlighted legibility), `setVerb('melt', 0.92)` + gentle camera shake in `camera.ts` (disabled under `reduced`), then recovers via `setVerb('melt', 0)` + `verb('gather', { strength: 1 })`.
- **Receipts Layer (`R` outside inputs, Palette action):**
  - Toggles `body[data-receipts="1"]`, outlines visible sourced numbers (`.ribbon`, `.readout`, `.wd-readout`, `[data-receipt]`), and renders a fixed SVG hairline overlay connecting them to the stage focal point with source tags (`R` or `Esc` dismisses).

### P2: Side Rooms 3D Set (`side-set.ts`), 3-Band Synth Mixer, Darkroom City Plates & Contact Reveal (`contact-set.ts`)
- **`components/stage/side-set.ts`** (mounted in `engine.ts`, active when `w[3] > 0.002 && live.shotsMode !== 'legacy'`, Y-compacted `1 - 0.35 * room`, frozen under `reduced`):
  - 36 audio-reactive petals pulsing with `live.bass`/`mid`/`high`/`beat` around the Side ring (`#B8432F`, `#6E2438`, `#D98C4A`).
  - Paired counter-rotating jiu-jitsu pressure orbits + 30-node Lens Academy AI safety cohort constellation (`links` filaments).
- **`components/stage/audio.ts` + `/side` Mixer & Darkroom:**
  - Add 3-band placeholder synth stem mute switches (`Bass`, `Mids`, `Highs`, clearly labelled synthetic placeholder until real stems are supplied) and Side focus selector (`All`, `Music`, `Jiu-jitsu`, `Teaching`, `Photography`).
  - Render the 11 Path processed city plates (`/depth/city-*-color.webp`) on `/side#photography` below `<ContactSheet />`, framed cleanly with zero glassmorphism/cards.
- **`components/stage/contact-set.ts`** (mounted in `engine.ts`, active ONLY when `w[4] > 0.05 && room < 0.05 && live.shotsMode !== 'legacy'` so `/colophon` & `/writing/*` room strips stay completely quiet):
  - Displays 4 serene miniature constellation silhouettes (About, Path, Work, Side) joined by hairline threads behind the Contact reveal.
- **`components/hub/Contact.tsx`:** Renders `<EmailAction email="priyanshu.mishra.info@gmail.com" />` alongside `"Stress-test this page"`, GitHub, and LinkedIn.

---

## 2. Phase 6: Static Agent Provenance (`public/llms.txt`)
- Serve static `/llms.txt` containing factual bio, experience, all 6 Work projects (including explicit caveats & test counts verbatim from `content/`), Side quests summary, contact links, and canonical routes.
- Link `/llms.txt` from `app/colophon/page.tsx` along with honest Sound, Receipts (`R`), Stress-test (`Shift+S`), and Android-only haptics documentation.
