# Phase 1 blueprint: lab notebook, seismograph, "since your last visit", and the first explorable essay

I ran every check below read-only against the repo, `gh` and the live Aegis data. No files were edited.

## What the repo and the data actually allow

**1. The full VaR series exists.**
- `https://priyanshu-mishra.github.io/aegis/data/var.json` (381 KB raw, about 56 KB gzipped) has top-level keys `"0.01"` and `"0.05"`.
- Each key holds `{dates, series}` with 1,741 rows, from 2020-01-02 to 2026-12-04, with no nulls.
- `series` has `r_next`, the VaR values for 9 methods (`split, rolling, aci, dtaci, gaussian, hist, garch, gjr, fhs`), each method's `_breach` flags (0/1), and `r_next` again (the same at both levels).
- The local `content/data/aegis-var-2020.json` matches its first 253 rows exactly.
- **Use the stored breach flags; never recompute them.** Re-deriving `r_next < var` gives a different answer on 1–3 rows per method, because both are rounded to 4 decimal places.
- `meta.json` gives `exported` and `git_sha` (c9fb00f), which is the provenance to cite.

**2. The Basel convention, checked against `basel.json`.** On day t, the exception count is the number of breaches over days t−250 to t−1. This matched all 1,491 rows; counting t−249 to t gets 26 rows wrong.
- Multipliers in the file: 3 + {0–4: 0, 5: .40, 6: .50, 7: .65, 8: .75, 9: .85, 10 or more: 1.0}.
- For example, RiskMetrics reaches 3.85, which is the 9-exception step.

**3. Reference values (my own tally of the live file, full period).** These are the acceptance numbers for the maths.

| Level | Method | Breaches (x) | Kupiec LR | Kupiec p | Christoffersen LR | Christoffersen p | n00/n01/n10/n11 | Combined (cc) p |
|---|---|---|---|---|---|---|---|---|
| 99% | aci | 17 | 0.010 | 0.9210 | 6.703 | 0.0096 | 1708/15/15/2 | 0.0349 |
| 99% | gaussian | 34 | 12.494 | 0.0004 | 1.847 | 0.1742 | — | — |
| 99% | fhs | 19 | 0.142 | 0.7059 | 1.629 | 0.2019 | — | — |
| 99% | hist | 29 | 6.493 | 0.0108 | 21.498 | <0.0001 | — | — |
| 95% | aci | 89 | — | 0.8308 | — | 0.0494 | — | — |

- Basel green share at 99%: aci 98.9% (max 5 exceptions), gaussian 57.3% (max 9), hist 66.2% (max 12).
- These match the repo's stated story (ACI passes Kupiec and fails Christoffersen at 99%). The p-values differ from the MODEL_CARD's 0.783 and 0.008 because that card used an earlier 1,712-day export.

**4. Commit history (`gh` is logged in; all five repos are public; author dates in UTC).**

| Repo | Commits | When |
|---|---|---|
| aegis | 27 | 2–4 Nov 2026 |
| Apex-Arena | 43 | 12–16 Nov 2026 |
| Kodu | 32 | Aug–Oct 2025, plus 1 on 16 Nov 2026 |
| agentic-credit-platform | 38 | 8–9 Dec 2026 |
| Portfolio | 3 | 13–14 Dec 2026 |

All public activity therefore falls between August 2025 and December 2026.

**5. The particle hook already exists.** In `components/stage/shaders/particles.vert.ts` (lines 89–94), shape 4 (the "line") already has a travelling ripple driven by `uRipX`/`uRipAge`. `/writing/*` and `/colophon` hold shape 4, and today only the Contact pointer fires the ripple (`engine.ts` lines 133–139). So a "splash" needs about 8 lines of TypeScript and no shader change.

**6. The site's git history starts on 2026-12-13** (bc70186), and `f5a3ea1` (14 Dec) added Aegis: credit. Those are the only real "added on site" dates that exist.

**7. Bundling trap.** `lib/content.ts` pulls content-collections (including compiled MDX) into whatever imports it. Never import it from a client component. Have server components pass small props instead.

**8. Builds.** Next 16 writes dev output to `.next/dev`, so `next build` can run while dev is running. Only the orchestrator runs `npm run build`, once, at the end. Workers use `npx tsc --noEmit`, `npm run lint`, `npm run check-glsl` and the existing dev server on http://localhost:3000. Never start another `next dev`.

## Contracts shared across packages (pin these before fan-out)

```ts
// components/stage/bridge.ts (P0)
export function splashAt(x01: number): void; // no-op if live.reduced || live.mode !== 'room' || !live.running

// content/now.ts (P1)
export type PartialDate = string; // 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD', only as precise as the source
export interface LogEntry { date: PartialDate; end?: PartialDate; kind: 'study'|'research'|'build'|'talk'|'move'|'site';
  text: string; href?: string; source: string; added: string /* YYYY-MM-DD it went on the site */; threads?: ThreadId[] }
export interface NowVersion { asOf: string; headline: string; lines: { text: string; href?: string; source: string }[] }
export const NOW: NowVersion[];  // newest first; old versions are never edited, only superseded
export const LOG: LogEntry[];    // newest first
export const currentNow: NowVersion; // NOW[0]

// content/data/activity.json (P2)
{ "source": "GitHub REST API, default-branch commits, author date (UTC), bots excluded", "snapshot": "YYYY-MM-DD",
  "repos": [{ "id": "aegis", "name": "Aegis: risk", "url": "https://github.com/priyanshu-mishra/aegis", "href": "/work/aegis",
              "total": 27, "first": "2026-11-02", "last": "2026-11-04", "days": [["2026-11-02",17], ...], "stale"?: true }] }

// components/now/Seismograph.tsx (P2): 'use client'
export function Seismograph(props: { marks: { date: string; end?: string; label: string }[] }): JSX.Element;
```

## Work packages

Six packages. No file is touched by two packages.

- P0 lands first (it is about 15 minutes of work).
- P1–P5 can then run in parallel.
- P2 commits `activity.json` before anything else, so that P3 can build against it.

### P0 — Splash hook for the stage

**Edits:** `components/stage/bridge.ts`, `components/stage/engine.ts`

**What to do:**
- In `bridge.ts`, add `export const splash = { seq: 0, x: 0.5 }`.
- Add `splashAt(x01)`. It clamps to 0..1 and increments `seq`, and it is a no-op under reduced motion, on the hub, or with no WebGL.
- In `engine.ts` `tick()`, keep a local `lastSplash`. When `splash.seq !== lastSplash`, set `U.uRipX.value = (splash.x*2-1)*LINE_HALF` and `U.uRipAge.value = 0`.
- Import `LINE_HALF` from `organism.ts`.
- Only one ripple runs at a time. Callers should space splashes at least 600 ms apart.
- No shader edits.

**Meaning in the v2 grammar:** splash is an event (a breach, a burst of commits). The "links" verb is drawn in DOM SVG for Phase 1. Particle links and melt wait for the Phase 2 engine.

**Acceptance:**
- `npm run check-glsl` and `tsc` pass.
- On `/colophon` at scroll 0, running `splashAt(0.3)` in the console shows a ripple left of centre.
- With reduced motion on (palette toggle), nothing happens.
- The Contact pointer ripple on the hub still works.

### P1 — The dated, versioned "Now" log

**Creates:** `content/now.ts`, `components/now/NowLog.tsx`, `components/now/now.css`, `app/now/page.tsx`, `scripts/check-now.mjs`

**Edits:** `content/site.ts` (remove `now`; only NowLine reads it), `components/chrome/NowLine.tsx`, `app/sitemap.ts` (add `/now`, priority 0.5, `lastModified` = `currentNow.asOf`), `components/chrome/PaletteBody.tsx` (add a "Now, lab notebook" item that calls `goHref('/now')`)

**The two versions:**
- **v1** (`asOf` 2026-12-13): the original sentence, verbatim: "Currently: MSc FinTech @ Frankfurt School. Researching FLAP-D data-centre debt". It is kept as history.
- **v2** (`asOf` = merge date):
  - headline: "MSc FinTech at Frankfurt School. FLAP-D whitepaper with Stuttgart in progress."
  - lines:
    - MSc Financial Technology (Risk Management), Frankfurt School, 2025–27 (`content/path.ts`)
    - FLAP-D data-centre whitepaper with University of Stuttgart, in progress (`data-centre-finance.mdx`)
    - Aegis: credit at v0.1.0; Apex Arena in progress; Kodu paused (`aegis-credit.mdx`, `apex-arena.mdx`, `kodu.mdx`)
    - Aegis: risk re-runs every weeknight (Sidenote in `aegis.mdx`)

**LOG seed (newest first).** Each row's last column is its `source`. Use nothing else.

| date (end) | kind | fact | source |
|---|---|---|---|
| 2026-12-14 | site | Added the Aegis: credit case study; renamed Aegis to Aegis: risk | `content/projects/aegis-credit.mdx`, git f5a3ea1 |
| 2026-12-13 | site | Made this site's repository public | gh (Portfolio created 2026-12-13) |
| 2026-12-08 (2026-12-09) | build | Built Aegis: credit v0.1.0 (first to last commit about 39 hours) | `docs/research/credit-and-aegis-facts.md` §1.6 |
| 2026-11-12 (2026-11-16) | build | Started Apex Arena, a deterministic market in Rust; in progress | `apex-arena.mdx` and commits |
| 2026-11-02 (2026-11-04) | build | Published Aegis: risk, a walk-forward VaR study that refreshes nightly | `aegis.mdx`, facts §2.1 |
| 2026-07 | study | Back in New York for the ARPM Quant Bootcamp (40 hours) | `content/path.ts` |
| 2026 | talk | Presented the data-centre work at Klima Tag 2026 (88+ slides) | `data-centre-finance.mdx` |
| 2026-04 (2026-10) | research | Quant research assistant, FLAP-D data-centre debt: 13 financings, +100 to +200bp | `data-centre-finance.mdx` |
| 2025-08 (2025-10) | build | Built Kodu, payments on one double-entry ledger; now paused | `kodu.mdx` and commits |
| 2025 | study | Started the MSc FinTech (Risk Management), FIRM Scholarship | `content/path.ts` |

- Every row gets `added` = merge date, except the two `site` rows, which get their git dates.
- Sorting: a partial date sorts as its first day.
- Display: "14 Dec 2026", "Jul 2026" or "2026"; ranges as "Apr–Oct 2026".
- Do not guess months. Klima Tag stays "2026".

**UI:**
- `NowLine` stays a server component. It renders `Now · {d MMM}: {headline}` and a `Link` to `/now` with the label "log". It keeps the `.nowline` class.
- `/now` is a room: `<RoomIntent world="about" shape={4} />`, the tufte flow, and a `room-head` reading "Lab notebook" / "Now".
- The page order:
  1. the current version, as a list;
  2. the Seismograph (P2), receiving marks built from LOG;
  3. the log as a `<ol>`, with mono dates in the left column and source links rendered as small mono "source" links where public;
  4. a "Earlier versions of this line" `<details>`, listing every NowVersion with its `asOf`.
- Metadata follows the colophon pattern, including the restated `shareImage`.

**`scripts/check-now.mjs`:**
- Imports `../content/now.ts`. Node 22.20 strips types natively; use only `import type` and erasable syntax in `now.ts`.
- Asserts the dates match the partial-ISO regex, `end >= date`, newest-first order, and that each `added` is a real date.
- Asserts every non-URL `source` path exists, and that no `href` is `#`.

**Acceptance:**
- `node scripts/check-now.mjs` exits 0.
- The header shows the new line and the link works on every route.
- `/now` renders with JS disabled, apart from the animation.
- There are no `site.now` references left (grep).
- The palette and the sitemap list `/now`.
- Every LOG row traces to its source.

### P2 — Activity snapshot and the seismograph

**Creates:** `scripts/snapshot-activity.mjs`, `content/data/activity.json` (commit this first), `components/now/Seismograph.tsx`, `components/now/seismograph.css`

**Edits:** `package.json`, scripts only. Add:
- `"snapshot:activity": "node scripts/snapshot-activity.mjs"`
- `"snapshot:var": "node scripts/snapshot-var.mjs"`
- `"check:now": "node scripts/check-now.mjs"`
- `"check:var": "node scripts/check-var.mjs"`
- `"snapshot": "npm run snapshot:activity && npm run snapshot:var"`

Leave `build` unchanged: no network at build time.

**Script:**
- Repos and display names:

  | Repo | Name | Link |
  |---|---|---|
  | aegis | Aegis: risk | /work/aegis |
  | Apex-Arena | Apex Arena | /work/apex-arena |
  | Kodu | Kodu | /work/kodu |
  | agentic-credit-platform | Aegis: credit | /work/aegis-credit |
  | Portfolio | This site | /colophon |

- Fetch order:
  1. First try `gh api repos/priyanshu-mishra/<r>/commits?per_page=100 --paginate` through `execFileSync`.
  2. Otherwise use `fetch` against api.github.com with a generic `User-Agent: portfolio-snapshot` and an optional `GITHUB_TOKEN` env var, paging until a page has fewer than 100 commits.
- Drop commits whose `author.type === 'Bot'`.
- Bucket by `commit.author.date.slice(0,10)`.
- Store counts only: no messages, no SHAs.
- If one repo fails, keep its previous object from the existing file with `"stale": true`. If there is no previous object, omit the repo.
- Always exit 0 with a warning, and print a summary table.
- Output is deterministic: repos in fixed order, days sorted, `snapshot` = the UTC run date.

**Drawing (custom SVG, no chart library).** Two stacked strips on one time axis.
- **(a) Full strip:** from 1 Aug 2025 to `snapshot`, about 640×64 viewBox.
  - One continuous trace on a baseline.
  - Each active day draws a damped wiggle: `L x-1,y0-a L x,y0+.7a L x+1,y0-.4a L x+2,y0`, with `a = (H/2)·sqrt(c/cmax)`.
  - Quiet stretches are a flat line. That is honest: the MSc and research months had no public code.
  - LOG marks sit above the trace as small ticks; range entries are thin brackets.
  - The axis is labelled by month.
- **(b) Magnified strip:** the last 56 days, with a bracket drawn from (a) down to (b).
  - Each repo burst is labelled with its name, linked to its `href`, with the commit total in mono.
  - Without this zoom the Nov–Dec 2026 labels collide.
- **Not on the Path in Phase 1.** All the data falls in the last 7% of a 2019–2026 axis, so it would be a misleading sliver. Revisit with the Phase 4 Path set.

**Animation:** one orchestrated reveal on the first intersection (IntersectionObserver, threshold 0.4).
- The pen sweeps (a) by animating a `clipPath` rect width, 1.4 s with an ease-out.
- The bracket draws (0.3 s).
- The pen sweeps (b) (0.8 s).
- The labels fade in.
- As the pen crosses each repo's burst, call `splashAt(dateFraction)`. That is at most 5 calls, at least 600 ms apart.
- CSS transitions plus a single rAF are enough; no GSAP needed.
- With `reducedMotion()` (`lib/prefs`) or the `MOTION_CHANGE` event, render the final state immediately and make no splash calls.
- It does not loop.

**Accessibility:**
- `<svg role="img">` with a `<title>`: "{N} public commits across 5 repositories, {first} to {snapshot}; busiest day {d} ({c})."
- A `<details>` "Data" table: repo, first, last, total, as-of `snapshot`.

**Acceptance:**
- Run the script twice: the second run gives an identical file, apart from `snapshot` on a different day.
- With networking off, the script exits 0 and keeps the old file.
- The totals match the table at the top of this blueprint, give or take new commits.
- The file stays under 10 KB.
- The reveal plays once, and the reduced-motion path shows the final frame.
- No chart library appears in `package.json`.

### P3 — "Since your last visit"

**Creates:** `lib/lab.ts`, `components/chrome/SinceLastVisit.tsx`, `components/chrome/since.css`

**Edits:**
- `components/chrome/Header.tsx`: mount it under `<NowLine />`, passing props from the server.
- `lib/schema.ts`: add `added: z.iso.date().optional()` to `projectSchema`.
- `content/projects/*.mdx`: add `added`. Use 2026-12-14 for aegis-credit and 2026-12-13 for the other five (the git dates).
- `app/colophon/page.tsx`: one sentence. "A return visit shows what changed since your last one. The date is kept in your browser's localStorage and is never sent anywhere."

**`lib/lab.ts` (server-only use):**
- `labChanges(): {kind:'log'|'note'|'project'; added: string; title: string; href: string}[]`, built from LOG (`added`), `publishedNotes()` (`date`) and projects (`added`).
- `commitDays(): [string, number][]`, flattened from `activity.json`, plus `activitySnapshot`.
- Header passes these as props. The client component never imports `lib/content`.

**Client logic:**
- Use `useSyncExternalStore`, with a server snapshot of `null`. Do not use setState in an effect, because the React Compiler lint rejects it.
- Session start: if `sessionStorage['pm:prevVisit']` is unset:
  - set it to `localStorage['pm:lastVisit'] ?? 'none'`;
  - then write `localStorage['pm:lastVisit'] = new Date().toISOString()`.
- Wrap every storage call in try/catch.
- With prev = `'none'`, render nothing.
- Otherwise, with `prevDay = prev.slice(0,10)`:
  - count changes with `added > prevDay`;
  - count commits with `day > prevDay`.
- If everything is zero, render nothing.
- Otherwise render one quiet mono line: "Since you were last here (3 Dec): 2 log entries, 1 note, 41 public commits. See the log." Each part links to `/now`, `/writing` or the item.
- A small dismiss button sets `sessionStorage['pm:sinceDismissed']`.
- No fetch, no beacon, no cookies.

**Acceptance:**
- With localStorage set by hand to `2026-12-01T00:00:00Z` in a new tab, the line shows the correct counts.
- First visit: nothing. A second page in the same session shows the same line. After dismissing, it is gone for the session.
- The Network panel shows no requests from the component.
- There is no hydration warning.
- `tsc` and lint pass, and content-collections still validates.

### P4 — VaR data, maths and the four essay widgets

**Creates:**
- `scripts/snapshot-var.mjs`
- `public/data/aegis-var.json`
- `scripts/check-var.mjs`
- `components/widgets/var/stats.ts`: pure; no imports; erasable TypeScript only, so Node can run it
- `components/widgets/var/series.ts`: loader plus hook
- `components/widgets/var/store.ts`: the reader's shared choices
- `components/widgets/var/BacktestChart.tsx`
- `components/widgets/var/KupiecWidget.tsx`
- `components/widgets/var/ChristoffersenWidget.tsx`
- `components/widgets/var/BaselWidget.tsx`
- `components/widgets/var/var.css`

**Edits:** `components/mdx/components.ts` (register the four widgets).

Do not touch `VarWidget.tsx` or `aegis-var-2020.json`; the Aegis room still uses them.

**Snapshot format:**
- Fetch `var.json` and `meta.json`.
- Validate: both levels, 9 methods, equal lengths, no nulls, `r_next` identical across levels.
- Encode values as integers in units of 1e-4.
- Write:
  ```json
  { "source": "...", "license": "MIT", "exported": "...", "git_sha": "c9fb00f", "scale": 10000, "dates": [...], "r": [...],
    "levels": { "99": { "var": { "<method>": [...] }, "breach": { "<method>": "0010..." } }, "95": { ... } } }
  ```
- Budget: 220 KB raw or less, 70 KB gzipped or less.
- It lives in `public/`, so it is fetched only on the essay page. Do not import it statically: `mdxComponents` puts the widgets into every MDX route's client graph.

**`series.ts`:**
- One module-level promise: `fetch('/data/aegis-var.json')`, decoded once.
- `useVarSeries()` uses `useSyncExternalStore` with a server snapshot of `null`.
- While loading, widgets render an empty frame with a fixed aspect ratio, so there is no layout shift.

**`store.ts`:**
- Holds `{ method, level: 99|95, window: 'all'|'2020'|…|'2026' }` through `useSyncExternalStore`.
- Each widget has its own controls, bound to the shared store, so a choice carries through the essay.
- Controls reuse the existing `.threads.seg` / `.thread` + `aria-pressed` pattern.
- Method labels:
  - Split conformal
  - Rolling conformal
  - Adaptive conformal (ACI)
  - DtACI
  - RiskMetrics
  - Historical simulation
  - GARCH(1,1)-t
  - GJR-GARCH-t
  - Filtered historical simulation

**`stats.ts`: the maths, exactly.**

Building blocks:
- `xlogy(a, b) = a === 0 ? 0 : a * Math.log(b)` (so that 0·ln 0 = 0)
- `erfc(z)`, z ≥ 0, the Numerical Recipes Chebyshev form (relative error below 1.2e-7):
  ```
  t = 1/(1+0.5z)
  erfc = t·exp(−z² − 1.26551223 + t(1.00002368 + t(0.37409196 + t(0.09678418 + t(−0.18628806
         + t(0.27886807 + t(−1.13520398 + t(1.48851587 + t(−0.82215223 + t·0.17087277)))))))))
  ```
- `chi2sf1(L) = erfc(√(max(L, 0)/2))`
- `chi2sf2(L) = exp(−max(L, 0)/2)`

**Kupiec proportion-of-failures test.** n days, x breaches, p = 1 − confidence, π̂ = x/n.

```
LR_POF = −2[ xlogy(n−x, 1−p) + xlogy(x, p) ] + 2[ xlogy(n−x, 1−π̂) + xlogy(x, π̂) ]
p-value = chi2sf1(LR_POF)        (rejected when p < 0.05)
```

Also return:
- the non-rejection range [a, b], meaning all k with LR_POF(k) < 3.841459;
- the binomial pmf, P(k) = exp(lnC(n,k) + k·ln p + (n−k)·ln(1−p)), with lnC from a prefix sum of log-factorials up to n.

**Christoffersen independence test.**
- Count transitions over consecutive days inside the window: n_ij = number of times a day in state i is followed by a day in state j (state 1 = breach).
- π₀ = n01/(n00+n01)
- π₁ = n11/(n10+n11), with 0 used when the denominator is 0
- π = (n01+n11)/(n00+n01+n10+n11)

```
LR_ind = −2[ xlogy(n00+n10, 1−π) + xlogy(n01+n11, π) ]
         + 2[ xlogy(n00, 1−π₀) + xlogy(n01, π₀) + xlogy(n10, 1−π₁) + xlogy(n11, π₁) ]
p-value = chi2sf1(LR_ind)
LR_cc   = LR_POF + LR_ind,   p-value = chi2sf2(LR_cc)
```

If x = 0, return `{testable: false}`.

**Basel traffic light.**
- `exceptions[t]` = sum of breaches over t−250 to t−1, for t ≥ 250. This is Aegis's convention, verified against `basel.json`.
- Zones: green 0–4, yellow 5–9, red 10 or more.
- Plus factors: {5: .40, 6: .50, 7: .65, 8: .75, 9: .85, 10 or more: 1.0}; multiplier = 3 + plus factor.
- 99% only. At 95% the widget says the traffic light is defined only for 99% VaR over 250 days, and greys out.

**Widgets:**
- **BacktestChart.** The VarWidget look, over the chosen window: next-day return bars, a step line for the method's limit, breach squares.
  - The breach squares form a roving-tabindex group; arrow keys step between them.
  - Focusing or hovering a breach calls `splashAt(i/(n−1))`.
  - The readout uses `aria-live="polite"`.
- **KupiecWidget.**
  - Controls: method, level, window.
  - Readout: "x breaches in n days; a perfect 99% model expects n·p (Kupiec accepts a to b)", then LR, p and the verdict.
  - A small binomial pmf bar chart: the acceptance band shaded, the observed x marked.
  - A mono line with the formula and the live numbers substituted in.
- **ChristoffersenWidget.**
  - A breach tick ribbon for the window.
  - DOM SVG arcs join breaches 10 or fewer trading days apart; back-to-back pairs (n11) are drawn solid. This is the "links" verb.
  - The caption must say the test itself looks only at back-to-back days.
  - Also shows the 2×2 table, π₀ vs π₁, LR_ind, its p-value, and the combined p-value.
  - Selecting an arc splashes at both ends, 600 ms apart.
- **BaselWidget.**
  - A step line of trailing exceptions over green/yellow/red bands.
  - The share of days in each zone, the maximum exceptions, and a multiplier table.
  - A method selector.

**`scripts/check-var.mjs`:**
- Imports `../components/widgets/var/stats.ts` and `public/data/aegis-var.json`.
- Asserts the reference table from the top of this blueprint within 1e-3.
- Asserts the Basel green share for aci 98.9%, gaussian 57.3% and hist 66.2% (±0.1 pt), with max exceptions 5, 9 and 12.
- Prints the full 9×2 table for the writer.

**Acceptance:**
- `npm run check:var` passes. `tsc`, lint and `check-glsl` pass.
- The essay page loads the JSON once; check the Network panel.
- `/work/aegis` does not request it, and its client JS does not grow noticeably.
- Each widget is usable by keyboard alone.
- Under reduced motion there are no splashes, and the charts are unaffected.
- No `href="#"`.

### P5 — Essay text: "What a 99% VaR promises, and how to check it"

**Creates:** `content/writing/what-a-99-var-promises.mdx` only.

**Frontmatter:**
- `title`: What a 99% VaR promises, and how to check it
- `date`: merge date
- `summary`: one plain sentence
- `threads: [risk]`
- `draft: false`

This retires the `__none__` placeholder automatically. Leave that code alone; it is harmless.

**Sections, in order:**
1. **The promise** (no heading).
   - What a 99% loss limit claims: about 1 day in 100.
   - Aegis's portfolio: equal-weight SPY, TLT, GLD, USO.
   - The test period: 1,741 days the model never saw, 2 Jan 2020 to 4 Dec 2026.
   - The `<BacktestChart />` in a `<Figure>`, with a caption that cites the source, MIT licence and export date.
2. **Counting is the first test.**
   - The expected count, and why 17 against 17.4 is not proof.
   - `<KupiecWidget />`.
   - Invite the reader to switch to RiskMetrics and to 2020.
3. **When breaches arrive together.**
   - A calibrated rate can still hide clustering.
   - `<ChristoffersenWidget />`.
   - State plainly that Aegis's own ACI method passes Kupiec and fails this at 99%.
4. **The regulator's version.**
   - 250 days, three zones, a capital multiplier.
   - `<BaselWidget />`.
5. **What I take from it.**
   - No single method passes everything (the README's line).
   - FHS was as well calibrated at lower capital.
   - Limits: one portfolio, one test period with one crash, free data.
6. **Method notes.**
   - The formulas in plain text.
   - Sidenotes for edge cases (0·ln 0, why 250 days).
   - Links to the Aegis repo and to the widget source on GitHub (the Portfolio repo is public).

**Number rules:**
- Every number in the prose comes from `npm run check:var` output or `docs/research/credit-and-aegis-facts.md`.
- Name the export date once.
- Where the case study's 2 November snapshot numbers differ, say why in a Sidenote; do not "correct" `aegis.mdx`.

**Acceptance:**
- The page builds and appears in `/writing` and in the hub's WritingPreview.
- Each number in the prose is in the `check:var` output or the facts doc (the reviewer cross-checks).
- No em dashes; British spelling.

## C. Voice rules for the writer subagents

1. Write in the first person singular, plainly: "I compare nine VaR methods", not "we" or "this project".
2. Put the claim first, then the evidence, then the caveat. Short declarative sentences; one idea per sentence.
3. Every number has a source in the repo or the source repos, and comes with its unit and date ("as of the 2 November 2026 snapshot"). If a number is not on record, leave it out.
4. State failures and limits as plainly as successes. Prefer the project's own words ("These are limits the project states itself").
5. No invented anecdotes, feelings, motives, months or audiences. No "late nights", "I was fascinated", "recruiters love". Do not write the "what I'm looking for next" line; that needs the owner.
6. British spelling (analysed, modelling, behaviour, centre, standardises).
7. Typography: curly quotes and apostrophes (’ “ ”), a true minus (−) for negatives, an en dash for ranges (2025–27), colons where others would use an em dash, and no em dashes at all.
8. No marketing register: no "cutting-edge", "robust", "seamless", "leverage", "passionate", "delve". No exclamation marks. Explain jargon once, in a Sidenote, the first time it appears.

**Do / don't pairs:**
- Do: "In 2020 alone, the textbook 95% interval held on 88.9% of days." Don't: "Aegis delivers industry-leading calibration in volatile markets."
- Do: "Reading FOMC statements made the forecast worse." Don't: "An exciting experiment with LLM sentiment yielded valuable learnings."
- Do: "The project is paused, and it is unfinished in ways its own docs state." Don't: "Kodu is an ambitious next-generation payments platform, coming soon."
- Do: "With seed 42 the kernel replays to identical SHA-256 state hashes across 5 runs, so a result can be checked rather than trusted." Don't: "Apex Arena guarantees perfect reproducibility."
- Do (essay): "ACI breaches on 17 of 1,741 days, close to the 17.4 a perfect model expects, yet two of those breaches came on consecutive days." Don't: "I spent weeks agonising over March 2020 until the answer clicked."

## Integration and final checks (orchestrator)

1. Merge order: P0, then P2 (`activity.json` first), then P1, P3, P4, P5.
2. Run `npm run check:now`, `npm run check:var`, `npm run check-glsl`, `npx tsc --noEmit`, `npm run lint`, then one `npm run build`. Do not start another `next dev`.
3. Grep: no `href="#"`, no `site.now`, no `—` in `content/`.
4. Email and CV must stay hidden: `site.email` is still undefined.
5. No text for the "what I'm looking for next" line.

### Critical Files for Implementation
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/bridge.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/stage/engine.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/chrome/Header.tsx
- /Users/priyanshum/Developer/Portfolio/Portfolio/components/mdx/components.ts
- /Users/priyanshum/Developer/Portfolio/Portfolio/docs/research/credit-and-aegis-facts.md

