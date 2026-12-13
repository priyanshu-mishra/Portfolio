# priyanshumishra.com: Master Concept Deck

Stage 5 decision gate, 16 November 2026. Prepared for Priyanshu Mishra.

**Visual companion:** [concept-specimen.html](concept-specimen.html) sets the same hero, cards and components in all three directions, in their real typefaces and colours, with both themes. It is a throwaway, not production code.

This deck is the output of Stages 0 to 4 of your brief. No production code has been written and nothing has been scaffolded. It ends with a questionnaire (Section G) that you can answer in one message.

## The short version

**What I recommend**

- **Look:** Direction 1, the Contour Monograph. A risk monograph on survey-map paper, with a live field of contour lines behind it and a graph drawn like a pen plot. It is the best of the three for reading, the cheapest to render, and it matches the visual language your Aegis study already uses.
- **Layout:** a full-width reading page with a one-click switch that morphs the project cards into a full-screen map of your work. Recruiters get an undiluted page; peers get an instrument.
- **Opening:** one plain sentence about you in which four phrases are live links into the map, with four verified figures under it.
- **Engineering:** Next.js 16, fully static; MDX with a validated schema; a 2.5D graph whose layout is computed at build time. Adding one file adds a page, a search entry and a node.

**What the reconnaissance found that you should know before reading further**

- **Several Aegis numbers in your brief are already out of date.** The study rebuilds nightly: 1,712 test days is now 1,722, and the Sharpe improvement of 0.75 → 0.97 now reads 0.72 → 0.93 on the live site. The design handles this by reading those figures from Aegis itself at build time (Sections B1 and F3).
- **Apex-Arena, pinned first on your GitHub and pushed today, is not in your brief.** I have treated it as a second flagship.
- **Nine factual conflicts** exist between your brief, the old site and your repositories, including a lab name, the capstone's method and a job description. None is resolved in the copy until you rule on it (Section B4).
- **The creative 25% has no assets anywhere yet.** No photographs, audio or video exist in any repository.
- **One repository (`Kodu`) has a committed `.env` file.** I did not open it. Worth checking today, independent of this project.

**One thing I changed in my own work.** Two design skills installed on your machine list the looks that AI tools produce by default. My first draft of Direction 1 matched one of them. I rebuilt it on a more specific reference before putting it in front of you (Section D).

## Contents

| Section | What it holds |
|---|---|
| **A** | Skill activation report: what is installed, what I selected, what I rejected, and the gaps |
| **B** | Reconnaissance: verified artifact tiers, the cross-domain map, and nine conflicts needing your ruling |
| **C** | Identity workshop: four title systems, three hero and manifesto voices, five beliefs, taxonomy |
| **D** | Three aesthetic directions: typography, palettes with OKLCH and contrast, WebGL language, component overrides, scorecard |
| **E** | Three layouts with desktop and phone wireframes, the motion system with four storyboards, the knickknack menu |
| **F** | Architecture: verified stack, token system, full schema, edge formula, publishing walkthrough, performance and accessibility, risk register |
| **G** | The decision questionnaire |

## Who did what

| Model | Work in this deck |
|---|---|
| **Fable 5.2** | Skill evaluation and selection; synthesis of all reconnaissance; every title, manifesto, belief and line of copy; the three directions, palettes and type systems; wireframes, motion system and knickknacks; the architecture draft, schema and edge formula |
| **Opus** | Feasibility review of the architecture: a verdict and corrections on nine parts, the renderer comparison, the performance budget, the edge-formula corrections and the five spikes |
| **Sonnet** | Four read-only scans: the local skill inventory (592 files); all 18 GitHub repositories and the live Aegis site; the old site's source and live URL; more than 60 package versions, peer ranges and licences, and 33 typefaces |

Palette contrast ratios were computed with a script, not estimated.

---

# Section A: Claude Code skill activation report

Sonnet inventoried the machine read-only: 592 skill, command and agent files across 22 enabled plugins, the user-level and Desktop-synced skill folders, hooks and MCP servers. The project folder itself has no `.claude/`, no `CLAUDE.md` and no `.mcp.json` yet. I did the evaluation below.

## A1. What the scan found that matters

- **A dedicated GSAP skill set is on disk but switched off.** Eight official skills from GreenSock (`gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-react`, `gsap-frameworks`, `gsap-performance`, `gsap-utils`) sit in `~/.agents/skills/` and `~/Developer/.agents/skills/`, pinned by `~/Developer/skills-lock.json`. None is linked into a `.claude/skills/` folder, so no session can use them. Linking them into this project is a one-line setup step at build kickoff (decision 13 in Section G).
- **You have already used `impeccable` on Aegis.** The Aegis repository contains `.impeccable/`, `DESIGN.md` and `PRODUCT.md`. The plugin loads exactly those two files at session start and honours pinned fonts and palettes over its own warnings. That makes it the natural quality backbone here, and it is a reason to name the locked design document `DESIGN.md` with a `PRODUCT.md` beside it, so the tool picks them up.
- **There is no skill for Three.js, React Three Fiber, WebGL shaders, Next.js, MDX pipelines, KaTeX or Aceternity UI.** These are gaps; A4 covers them.
- **Three orchestration systems are installed** (`superpowers`, `gsd`, `megapowers`), each with its own planning files and conventions. Running more than one would produce competing plans. I pick one.
- **Two design skills carry house rules that conflict with this brief.** `design-taste-frontend` bans hairline rules and any monospace outside code, and requires Lenis smooth scrolling with GSAP loaded from a CDN. All three of my directions use hairlines and tabular mono figures, and Section F rejects Lenis. It is useful as a critic and wrong as a generator.

## A2. Selected skills and execution matrix

### Tier 1: core active skills

| Skill or tool | Why it beats generic prompting here | Invoked by | Stage |
|---|---|---|---|
| `impeccable:impeccable` (v4.8.0), commands `shape`, `typeset`, `animate`, `critique`, `audit`, `polish`, `harden` | Loads `PRODUCT.md` and `DESIGN.md` every session, so the locked system is enforced, not remembered. Its hook runs a design detector after every UI edit, which catches drift in Opus's bulk work automatically. Treats a portfolio as an "experience" surface where the interface recedes | Fable for direction and critique; the hook covers Opus's edits | Build, polish |
| `impeccable-finish-reviewer` and `impeccable-documenter` agents | A reviewer that checks the finished build against the direction contract, and a documenter that derives `DESIGN.md` from what actually shipped | Fable dispatches | End of build |
| `frontend-design:frontend-design` | Its list of AI-default looks is the sharpest anti-template check installed. It already changed this deck (see Section D) | Fable | Tokens, hero, any new surface |
| Official GSAP skills ×8 (after linking) | First-party guidance on `useGSAP`, ScrollTrigger cleanup, Flip and performance, written by the library's authors. Closes the largest craft gap | Opus for implementation, Fable for hero and Flip choreography | Build |
| Shadcn UI MCP (`get_component`, `get_block`, `list_components` …) | Opus reads real component source instead of recalling it. Must be checked once against the current Tailwind v4 output of `npx shadcn@latest add` | Opus | Build |
| `superpowers:writing-plans` → `superpowers:subagent-driven-development` → `superpowers:requesting-code-review` | One fresh implementer per task with a spec review and a code review after each: this is your Fable / Opus / Sonnet split expressed as a workflow. Already hooked in at session start | Fable writes the plan; Opus implements; reviewers per task | Build |
| `superpowers:verification-before-completion` | No "done" without a fresh command output. Fits Sonnet's verification role exactly | Sonnet | Every task |
| `chrome-devtools-mcp` (`lighthouse_audit`, performance traces) with its `a11y-debugging` and `debug-optimize-lcp` skills | Measured Core Web Vitals and an accessibility tree, not estimates | Sonnet | QA |
| Playwright MCP | Screenshots at 1440, 768 and 390, and `browser_emulate_media` to test reduced motion and dark mode | Sonnet captures; Fable reviews regressions | QA |
| `design:accessibility-review` | A WCAG 2.1 AA checklist, the exact standard in your brief | Sonnet | QA |
| `graphify` | Required by your global instructions once code exists | All agents | Build onward |

### Tier 2: conditional and verification skills

| Skill or tool | When it is used | By |
|---|---|---|
| `design-taste-frontend` | Only its real-browser measuring scripts and its critique references, as a second opinion on finished pages. Never to generate a direction | Fable |
| `dataviz` | Before designing any chart: the Aegis band, case-study figures | Fable |
| `design:design-handoff` | To write per-component specs when Fable hands a designed piece to Opus | Fable |
| `design:design-critique`, `design:ux-copy`, `design:design-system` | Self-review of microcopy and a token audit after the build | Fable |
| `superpowers:test-driven-development` | For the pure logic only: schema validation, edge weights, graph layout determinism | Opus |
| `zizi-skills:frontend` | Only its `public-site-checklist.md`, `web-performance.md` and Lighthouse script at launch. The rest is Vue-specific | Sonnet |
| `zizi-skills:information-architecture` | One pass on the sitemap and each page's single job | Fable |
| `small-business:seo-ai-visibility` | Pre-launch: robots, JSON-LD, titles, AI-crawler access. Crawls directly, needs no connector | Sonnet |
| `harness-bootstrap:init`, `claude-md-management:*` | To create the project's `CLAUDE.md` and `.claude/` at build kickoff | Fable |
| Built-in `code-review`, `security-review`, `commit-commands:*` | Before merges and before launch | Sonnet |
| `engineering:deploy-checklist`, `engineering:testing-strategy` | Launch week | Sonnet |

### Excluded

| Skill or family | One-line reason |
|---|---|
| `superdesign:superdesign` | Sends design to other models on a hosted canvas; your brief keeps all design inside Fable |
| `anthropic-skills:theme-factory` | Ten preset themes; the opposite of a bespoke system |
| `anthropic-skills:brand-guidelines` | Applies Anthropic's brand, not yours |
| `anthropic-skills:web-artifacts-builder` | React 18 with Vite, bundled to a single HTML file; wrong stack |
| `anthropic-skills:canvas-design`, `algorithmic-art` | Static PNG/PDF and p5.js; not the WebGL pipeline |
| `zizi-skills:tabler-ui`, `zizi-skills:design-guide` | Anchored to the Tabler admin template |
| `zizi-skills:design-assets` | Routes every asset through a Recraft MCP that is not installed |
| `gsd:*` (32 commands, 12 agents) | A second planning system with its own `.planning/` state; its research agents call a Context7 MCP that is not installed |
| `megapowers:*` | Duplicates `superpowers` |
| `ralph-loop:*` | Autonomous looping, which conflicts with a gated, approval-based build |
| `everything-claude-code` (81 skills) | Installed at `~/Developer` scope and not loaded here; leave it off to avoid a fourth set of conventions |
| `figma:*`, `canva:*`, `adobe-for-creativity:*` | No Figma, Canva or Adobe source of truth in this project |
| `workflow-audit:*` | SwiftUI only |
| `marketing:seo-audit` | Built around connectors that need authorisation |
| Sales, legal, finance, operations, bio-research, product-management, enterprise-search, small-business (other than SEO), productivity and data plugins (about 200 skills) | Unrelated to a portfolio build |

## A3. How the three models map onto the selected tools

| Model | Uses |
|---|---|
| **Fable 5.2** | `frontend-design`, `impeccable` (shape, typeset, animate, critique, polish), `dataviz`, `design:design-handoff`, GSAP skills for hero and Flip, `superpowers:writing-plans` |
| **Opus** | GSAP skills, Shadcn UI MCP, `superpowers:subagent-driven-development` as implementer, `superpowers:test-driven-development` for pipeline logic |
| **Sonnet** | `superpowers:verification-before-completion`, `chrome-devtools-mcp`, Playwright MCP, `design:accessibility-review`, launch checklists, commits |

## A4. Gaps, and the inline standards that cover them

| Gap | Standard that replaces a skill |
|---|---|
| Three.js / React Three Fiber / shaders | Section F4: one canvas in the root layout, a split state bridge, one render clock, GLSL as template strings, unlit instanced geometry, a context-loss handler. Opus's review is the source |
| Next.js App Router | Section F1 and F4: static generation only, mode in the URL on a single route, no `ssr: false` in server components |
| MDX, Zod, graph compiler | Section F2 and F3: the schema and edge formula are specified in full |
| KaTeX | Pin `katex` to the version `rehype-katex` depends on; load its CSS and fonts on article routes only |
| Aceternity UI | Treated as a pattern reference, not a dependency. Its components need the `motion` library; rewriting the three patterns we keep in GSAP and CSS avoids shipping a second animation engine |
| Current library documentation | No Context7 server is installed. Sonnet checks official docs on demand, as it did for this deck |

## A5. Environment notes

- The `prompt-improver` hook evaluates every incoming message, including sub-agent reports. It is harmless here but adds noise.
- Five MCP servers failed to connect this session (Adobe, Definite, the Desktop Commander plugin server, a Gmail server, Telegram). None is needed for this project.
- Node 22.20 is installed and satisfies every tool in the stack. npm 11, bun 1.1 and classic yarn are present; pnpm is not.

---

# Section B: GitHub and artifact reconnaissance

Sources: an authenticated read of all 18 public repositories, the live Aegis site and its repository, the old site's local source (`../priyanshumishra.com`, `../CurrentProd_Build`, `../Dev`) and its live URL. LinkedIn returned HTTP 999 on a single plain fetch and was not pursued, so the LinkedIn alignment check is still open (decision 14 in Section G).

Every claim below is tagged: **verified** (seen in a public artifact), **brief only** (stated in your brief, with no public artifact to check against), or **unverified** (appears only in the old site or the abandoned `Dev` draft).

## B1. Four findings that change the plan

**1. Aegis numbers drift, and your brief already disagrees with the live site.** The study rebuilds every weeknight. Your brief quotes the repository snapshot of 2 November; the live page reflects data through 13 November.

| Figure | Brief / repo snapshot | Live site today | Stable? |
|---|---|---|---|
| Unseen test days | 1,712 | 1,722 | No, grows nightly |
| 99% VaR breaches, adaptive conformal | 0.93% | 0.93% | Yes |
| 99% VaR breaches, RiskMetrics | 1.93% | 1.92% | No |
| Basel green days, adaptive conformal | 98.8% | 98.8% | Yes |
| Basel green days, RiskMetrics | 56.4% | 56.7% | No |
| Worst fall, hold vs conformal vol target | −30.2% → −13.6% | −30.2% → −13.6% | Yes |
| Sharpe, hold vs conformal vol target | 0.75 → 0.97 | 0.72 → 0.93 | No |
| 95% interval held, adaptive vs textbook | 95.0% vs 93.3% | 95.0% vs 93.3% | Yes |

Consequence: the portfolio must not hard-code Aegis figures. The metric schema in Section F lets a figure declare a live source, and the build reads the current value from Aegis's own published `metrics.json`. Hero copy uses only the stable figures.

**2. Aegis is far stronger than the brief's four lines suggest, and it is already designed.** It is a guided study in twelve chapters with ten exhibits, three in-browser playgrounds, a model card written in the shape of a bank validation report, 170 test functions (17 of them guarding against look-ahead), and a "what did not work" chapter that reports its own failures: a language model that made the forecast worse, and a classical method (filtered historical simulation) that was just as well calibrated with less capital. That honesty is the most distinctive thing in your whole body of work, and the portfolio's voice should borrow it. It also publishes the full backtest series as JSON (`var.json`: daily returns, VaR lines and breach flags for nine methods), so the Aegis card can scrub real data rather than a mock.

Its visual language is serif type on white paper, black ink, one red used only for breaches, and numbered exhibits with a "view as a table" toggle. That sits squarely in Direction 1's family, which means the portfolio and its flagship would read as one body of work.

**3. Apex-Arena is a second flagship that your brief does not mention.** Created on 12 November and pushed today: a deterministic market for testing AI trading agents, with a Rust fixed-point level-3 order book, an embedded EVM constant-product pool, a Markov-switching Hawkes "chaos engine", a composite score, a Python/MCP SDK and a Next.js workstation. It is pinned first on your profile. It also contains the only public order book you have: the Python matching engine and the options-pricing analytics in your brief have no public repository.

**4. The 25% has no assets yet.** No photographs, audio, video or 3D files exist in any repository. The old site's creative link (`priyanshumishra.xyz`) fails its TLS handshake, and its card says "Coming Soon". The studio corner cannot launch until you supply material, which is why it sits in the second release in Section E.

## B2. Verified artifact tiers

### Tier 1: flagship candidates

| Artifact | Domain | Status | What exists publicly |
|---|---|---|---|
| **Aegis** | Risk | **Verified** | Live study, MIT repo, about 6,200 lines of Python, tests, CI, model card, JSON series |
| **Apex-Arena** | Risk + Systems | **Verified** (README claims not independently re-run) | Public repo, live Pages site, Rust kernel with a determinism test suite, screenshots |
| **Naval telemetry and anomaly detection** (Edge 2 Systems, Indian Navy) | Systems | **Brief only** | Nothing public, as expected for defence work. Case study will be prose and diagrams with no code |
| **Energy and infrastructure finance** (Frankfurt School) | Risk | **Brief only** | Nothing public yet. An 88+ slide deck and a whitepaper in progress with University of Stuttgart |

### Tier 2: featured

| Artifact | Domain | Status | Notes |
|---|---|---|---|
| Limit order book and matching engine (Python) | Risk | **Brief only** | No public repo. Either publish it or fold it into the Apex-Arena story |
| Options pricing and risk analytics | Risk | **Brief only** | No public repo |
| CITIES network contagion | Risk + Ideas | **Brief only** | No public artifact |
| NYU GAN research | Systems | **Brief only**, with a conflict (see B4) | No public artifact |
| Robotics capstone | Systems | **Verified**, with a conflict (see B4) | A 34-page design document by a team of four; no code in the repo |
| TCS data pipelines | Systems | **Brief only** | |
| AI-safety facilitation (Lens Academy, BlueDot) | Ideas | **Brief only** | Aegis's "do words help?" chapter and Apex-Arena's agent benchmark are the technical evidence beside it |
| AmplifyMe trading simulations, ARPM bootcamp | Risk | **Brief only** | Better as timeline entries than as projects |
| StartAD venture research | Ideas | **Brief only**, with a conflict (see B4) | |
| Veritas | Ideas | **Verified** | Chrome extension on media bias, Mozilla MVP Lab 2020, 2 stars |
| Edge 2 Systems company website | Craft | **Brief only** | Your only shipped client design work. Worth a URL and screenshots |

### Tier 3: archive or leave out

Kodu (payments app, marked work in progress), auction-platform (course app with tests), Ad-Recommendation-System (README still has template placeholders), Design-Innovation-NYUAD (a bicycle light with PCB and schematics from 2020; a charming garden entry if you want one), Simple-Brain, Colour_to_BW, FSMFS, Portfolio-test, and the four forks.

### Research and writing

| Item | Status |
|---|---|
| Aegis model card (bank-validation shape) | **Verified**. The closest thing you have to a published paper; deserves its own research node |
| Klima Tag 2026 deck | **Brief only** |
| University of Stuttgart whitepaper | **Brief only**, in progress |
| Essays | None published. The `Dev` draft contains two placeholder posts with no body |

### The 25%

| Lead | Status |
|---|---|
| Photography | No files. The `Dev` draft says "VP of ExposureAD: street, portrait, astrophotography" (**unverified**). An Instagram handle is linked from the old footer |
| Music | No files. The old bio says "composing music for ensembles" (**unverified**) |
| Reading | A public Notion "Reading Room" page is live |
| Tools | Blender, DaVinci Resolve and Creative Cloud appear as icons on the old site |
| Jiu-jitsu, public speaking | **Brief only** |

## B3. The strongest cross-domain edges

```text
 THREAD 1  shock propagation and tail risk
 ──────────────────────────────────────────────────────────────────────────────────────────
   CITIES contagion ───────── Naval telemetry ───────── Energy finance ───────── AEGIS
   which node matters         which reading matters     where refinancing        how wide the
   when one fails             when most look normal     walls form               error bar must be
        │                           │                         │                      │
        │                           │                         │                      │
 THREAD 2  physical infrastructure -> financial abstraction   │                      │
 ───────────────────────────────────┼─────────────────────────┼──────────────────────┤
   NYU engineering ───────▶ sensors and ships ───────▶ megawatts and cooling ──▶ capital stacks
   robotics, GANs           Edge 2 Systems             Stuttgart whitepaper      CMBS / ABS, ECB credit
        │                           │                                                │
        │                           └──────────── APEX-ARENA ────────────────────────┘
        │                                  event streams -> a deterministic market
        │                                                 │
 THREAD 3  rigor <-> legibility                           │
 ─────────────────────────────────────────────────────────┴────────────────────────────────
   Aegis guided study (exhibits, playgrounds, "view as a table")  ·  Apex-Arena workstation
   Edge 2 website  ·  AI-safety teaching  ·  photography  ·  music  ·  writing
```

The seven edges I would hand-author as explicit connections, each with the sentence that would label it:

1. **Naval telemetry ↔ Aegis.** "The same calibration problem: an alarm that fires too often is ignored; a risk limit that breaks too often is useless."
2. **CITIES contagion ↔ Aegis.** "One asks where a shock travels; the other asks how large it can be."
3. **Energy finance ↔ Stuttgart whitepaper.** "Megawatts and cooling loads, translated into CapEx, OpEx and financing risk."
4. **Naval telemetry ↔ Apex-Arena.** "Real-time event streams, first observed, then simulated deterministically."
5. **Apex-Arena ↔ AI-safety facilitation.** "A benchmark for whether agents survive conditions they were not trained on."
6. **Aegis ↔ interface craft.** "A study designed to be read: ten exhibits, three playgrounds, every chart available as a table."
7. **NYU engineering ↔ Energy finance.** "From building systems to pricing the infrastructure they run on."

## B4. Conflicts that need your ruling before any copy ships

| # | Topic | Source A | Source B | Why it matters |
|---|---|---|---|---|
| 1 | Aegis figures | Brief: 1,712 days, 1.93%, 56.4%, Sharpe 0.75 → 0.97 | Live site: 1,722, 1.92%, 56.7%, 0.72 → 0.93 | Handled by live metrics (Section F), but any static mention must carry an "as of" date |
| 2 | NYU research role | Brief: "NYU Center for AI & Robotics", Oct 2022 to May 2023, synthetic-data GANs, convergence +25% | Old site: "NYU Multimedia and Visual Computing Lab", 2022, GAN for 3D shape reconstruction, accuracy +25%, 100,000+ shapes | Different lab name and a different claim attached to the same 25% |
| 3 | Capstone | Brief and old site: "RLHF-based autonomous navigation" | Repository design document: TD3 deep reinforcement learning for navigation, on an existing DRL codebase; repo description says "detection and grasping"; team of four; outcomes are a saved training policy and manually set arm waypoints | "RLHF" does not appear in the method as documented. The case study should credit the team and state outcomes as the document does |
| 4 | Edge 2 Systems | Brief: async telemetry, ~200k events/day, anomaly detection at 92% precision | `Dev` draft: "secure real-time inventory platform", RSA/ECC authentication | Two different descriptions of the same job |
| 5 | StartAD | Brief: valued 24 startups via DCF and comparables, Feb 2020 to Apr 2021 | Old site: "machine learning model to predict startup success rates, achieving 80% accuracy", dated 2020 | The 80% claim is not in your brief; I have left it out |
| 6 | TCS | Brief: risk-reporting latency −40% | Old site: data processing time −40%, plus a separate 30% query improvement | Same number, different noun |
| 7 | 2020 policy internship | Old site: Tamkeen / Executive Affairs Authority, higher-education trends, "3 new government initiatives" | `Dev` draft: R&D ecosystems, "$50M+ in UAE innovation funding" | Absent from your brief's clusters. Neither impact claim is verifiable; I would list the role without them |
| 8 | Items only in the `Dev` draft | ComNets Lab research assistant (2020–21), "VP of ExposureAD", FinRAG project, Veritas "among top projects" | Not in the brief | Unverified, AI-drafted copy. Excluded unless you confirm each |
| 9 | Aegis test count | README badge: 201 | Site and source: 170 test functions | Probably parametrised cases; say "170 test functions" |

## B5. Housekeeping the recruiter's second click will reveal

These are outside the website but inside the funnel, since GitHub is one click from the hero.

- **`Kodu` has a committed `.env` file.** Its contents were not opened. Check it, and rotate anything real.
- **No profile README and an empty bio.** The profile's website field points to the old site.
- **Pinned repositories** include the old `priyanshumishra.com` and `Capstone-2023` (which has no code). Aegis and Apex-Arena deserve the first two slots; the rest need a decision.
- **`Portfolio-test`** has an unresolved merge-conflict marker in its README, and `Ad-Recommendation-System` still says `yourusername` in its clone command.
- **The old site** has typos in the bio, a "Blog" link that points to itself, and 404s for `/resume.pdf`. No CV PDF exists anywhere locally.

---

# Section C: Identity, titles and manifesto workshop

All copy below is a draft in your voice, built only from facts in your brief. Anything I inferred is marked **[confirm]**. Nothing here is final until you edit it.

One dating note that affects every version: today is 16 November 2026, so the Frankfurt School research assistantship (Apr to Oct 2026) and the ARPM bootcamp (Jul 2026) are written in the past tense. Your current status is "second-year MSc student".

One numbers note: the Aegis study refreshes every weeknight, so some of its figures move (see Section B). The copy below uses only the figures that are identical in the repo snapshot and on the live site today (0.93%, 98.8%, −30.2% to −13.6%), and says "more than 1,700 days" where the exact count grows nightly.

## C1. Self-title systems: four concepts

| | A. Kinetic role rotator | B. Graph-linked bio sentence | C. 75/25 calibration dial | D. Coordinate and trajectory strip |
|---|---|---|---|---|
| **What the visitor sees** | Name, then one slot that cycles through roles | One plain sentence about you; four phrases in it are live links that light up their cluster on the graph | A slider labelled "rigor / range" that re-weights the whole page | A thin mono line: place, local time, current status |
| **Spec** | Mask-clipped vertical slot, container fixed to the longest label (zero layout shift), 2.4 s dwell, 450 ms move, pauses on hover and focus. Full role list also present as hidden text for screen readers | Phrases are real `<a>` elements. Hover or focus writes a cluster id to the scene bridge; click navigates to the filtered index. On touch: tap highlights, second tap navigates | Range input, 0 to 100, default 75. Drives card order, accent saturation and graph lens weights with a Flip reflow | `Frankfurt, 50.1109° N 8.6821° E / 14:32 CET / MSc FinTech, year 2 / now: <one line from /content/now.mdx>` |
| **Pros** | Shows range in one glance; familiar | It is the 15-second story. Introduces the graph without requiring it. Works with keyboard, with no JS, and in a LinkedIn preview | Memorable; makes the 75/25 law literal | Answers "where is he and what is he doing now" in two seconds; cheap; honest about being in motion |
| **Cons** | The most common portfolio device there is. A recruiter who looks for three seconds sees one random role. Reads as undecided | Needs disciplined copy; the hover link is invisible on touch without a hint | Makes the visitor operate a control before they have a reason to. Putting a number on personality can read as a gimmick | Alone it is cold and a little cryptic; risks terminal cosplay |
| **Recruiter fit** | 2 / 5 | 5 / 5 | 2 / 5 as a header | 4 / 5 as a secondary line |
| **Peer fit** | 2 / 5 | 5 / 5 | 4 / 5 as a tool | 4 / 5 |

**My recommendation: B as the headline, D as a single line above it. Drop A. Keep C, but as a lens control inside the index and the command palette, not in the header.**

Reasoning: the hero has one job for the recruiter (who, where, proof, links) and one for the peer (signal that this site is built differently). B does both with the same words. D adds current status for free. A spends the most valuable pixels on a device every template has. C is a good idea in the wrong place.

Working draft of the B sentence (pills in brackets; each lights a cluster, which can be a domain, a city or a single node):

> I'm Priyanshu. I study [risk] at Frankfurt School, after building [telemetry] for the Indian Navy and training [GANs] at NYU. The rest of the time I make [interfaces, photographs and sound].

## C2. The 15-second story and the manifesto: three voices

### Voice 1: the candid builder-student

**Hero (15 seconds)**

> I'm Priyanshu, 24, a FinTech master's student at Frankfurt School, learning risk by building it. Before this I wrote anomaly detection for Indian Navy telemetry and trained GANs in an NYU robotics lab. This year: a conformal VaR engine and a study of how data centres get financed. The rest of the time I design interfaces, take photographs and write music.

**Manifesto**

> My path so far runs Abu Dhabi, New York, Mumbai, Frankfurt.
>
> I studied computer engineering at NYU, trained GANs and worked on robot navigation there, then spent most of 2025 in Mumbai building telemetry pipelines for the Indian Navy: about 200,000 sensor events a day, and an anomaly detector whose real job was to stop crying wolf.
>
> That work changed what I wanted to study **[confirm this is how it happened]**. A sensor network and a financial system fail in similar ways: quietly, at the edges, then all at once. So I moved to Frankfurt for a master's in financial technology and risk. This year I modelled how electricity prices and credit conditions shape data-centre financing, and I built Aegis, a risk engine tested on more than 1,700 trading days it had never seen.
>
> I'm still a student and I intend to stay one. I facilitate an AI-safety cohort because teaching shows me fastest what I don't understand. I design the interfaces for what I build because a model nobody can read doesn't get used. And I keep a quarter of my time for photographs, music and the mat.
>
> If you're hiring, the work is one click away. If you're curious, the map shows how it connects.

### Voice 2: the high-velocity scannable narrative

**Hero (15 seconds)**

> **Priyanshu Mishra.** Risk, systems, and the interfaces between them.
> MSc FinTech (Risk Management), Frankfurt School. FIRM Scholar, 2025–27.
>
> **Aegis**: conformal VaR engine, 0.93% breaches at 99% over 1,700+ unseen days
> **Indian Navy telemetry**: ~200k events a day, anomaly detection at 92% precision
> **Data-centre finance**: 13 financings standardised, presented at Klima Tag 2026
> **Also**: interface design, photography, music, BJJ blue belt

**Manifesto (as arcs; every bold term is a link, every row lights its node)**

> **Now.** Second-year MSc at Frankfurt School; class representative for the first FinTech cohort. Looking for **[confirm: what you want next, and from when]**.
>
> **2026, Frankfurt.** Research assistant in energy and infrastructure finance. Panel econometrics on power prices, ECB credit conditions and data-centre capacity. Stress-tested five capital-stack structures under +100 to +200 bps.
>
> **2025, Mumbai.** Software engineer at Edge 2 Systems, for the Indian Navy. Async telemetry across 15+ systems. False alarms down 25%, alert latency down 30%.
>
> **2024, Abu Dhabi.** CITIES Research Center, NYU Abu Dhabi. Simulated how shocks spread across financial networks.
>
> **2022–23, Abu Dhabi and New York.** NYU Center for AI & Robotics. GANs for synthetic data; convergence improved 25%.
>
> **Throughout.** Lead facilitator for a 30-person AI-safety cohort at Lens Academy.
>
> **Off the clock.** Photographs, original music, jiu-jitsu.

### Voice 3: the systems monograph

**Hero (15 seconds)**

> The systems I've worked on tend to fail the same way: a small shock, a hidden connection, a threshold. I've studied that pattern in naval sensor networks, interbank contagion models, power grids and portfolio tails. I'm Priyanshu Mishra, a risk and FinTech master's student at Frankfurt School, and this site is a map of those connections.

**Manifesto: "Hidden topology"**

> In 2024 I simulated how a loss at one institution travels to others, and learned to ask how connected something is before asking how big it is. In 2025 I met the same logic in steel: fifteen naval systems, 200,000 events a day, where the dangerous reading was the one that looked almost normal. In 2026 it appeared again in concrete and copper: data centres whose leases and debt run on different clocks, tied to a grid that cannot grow as fast as the demand for it.
>
> Three domains, one structure: nodes, edges, and a tail that standard models tend to underestimate. Aegis is my attempt to bound that tail without assuming its shape.
>
> Two commitments follow. Physical reality comes before the spreadsheet: megawatts and cooling loads decide what a capital stack can carry. And a result that can't be read can't be trusted, so I treat the chart, the interface and the sentence as parts of the model.
>
> I'm 24 and still drawing this map. The graph on this site is the current draft.

### Remix guide

The three voices are built from interchangeable parts. Pick one from each row.

| Slot | Option 1 (candid) | Option 2 (scannable) | Option 3 (monograph) |
|---|---|---|---|
| **Hook** | "I'm Priyanshu, 24 … learning risk by building it." | "Risk, systems, and the interfaces between them." | "The systems I've worked on tend to fail the same way…" |
| **Proof** | Two sentences of prose with inline links | Four lines, each a name and a metric | One sentence naming four systems |
| **Body** | Chronological story, five short paragraphs | Dated arcs, one line each | Thesis first, evidence second |
| **Closer** | "If you're hiring, the work is one click away. If you're curious, the map shows how it connects." | A row of links: CV, GitHub, LinkedIn, email | "The graph on this site is the current draft." |

**My recommendation:** hook 1 (as the concept B sentence) + proof 2 (shown as a row of four tabular figures under the sentence) + closer 1. Use the Voice 3 manifesto, unchanged, as the opening of the map view and the `/about` page, where a reader has already chosen to go deeper. Voice 2's arcs become the experience timeline.

Why: Voice 1 sounds like a person and sets the student-builder posture. Voice 2's numbers are what a recruiter repeats to a colleague. Voice 3 is the most distinctive writing, but it asks for patience the homepage hero has not yet earned.

## C3. Five beliefs

1. **The interesting risk sits between fields.** A grid constraint is a credit event if you follow it far enough. I look for the handoff where one discipline's output becomes another's assumption.
2. **The interface is part of the system.** If the person on watch can't read it at 3 a.m., it isn't finished.
3. **Out of sample, or it doesn't count.** A model earns belief on data it has never seen.
4. **Megawatts before spreadsheets.** Every financial claim rests on something physical: a sensor, a transformer, a cooling loop. I start there.
5. **Range pays for depth.** Photography teaches framing, music teaches timing, jiu-jitsu teaches what pressure does to a plan.

Three ways to surface them:

| Placement | How it works | Good | Bad |
|---|---|---|---|
| **1. Marginalia** | Each belief is a numbered margin note (§1 to §5) set beside the paragraph or project that proves it. On mobile it becomes an inline aside | Beliefs arrive attached to evidence; costs the recruiter nothing | Needs a wide-screen margin system (which sidenotes need anyway) |
| **2. Graph anchor nodes** | Five larger "axiom" nodes in the map, each wired to its evidence. Hover shows the belief; click filters to the nodes that support it | Turns the graph into an argument, not decoration | Invisible to anyone who never opens the map |
| **3. Scroll-pinned thesis cards** | A pinned band on the homepage; five cards stack through as you scroll | Most theatrical | Adds a pinned section between the recruiter and the work; beliefs without evidence read as slogans |

**My recommendation: 1 and 2 together.** Same five sentences, one MDX file, rendered as margin notes in reading mode and as anchor nodes in the map. Keep 3 for `/about` only if you want a set piece there.

## C4. Taxonomy and naming

| | Domain-based | Medium-based | Hybrid graph-tag |
|---|---|---|---|
| **Top-level labels** | Quant & Risk / AI & Systems / Writing & Research / Craft & Garden | Systems & Code / Papers & Essays / Interfaces / Sound & Lens | Work / Research / Writing / Garden, plus lenses |
| **Mental model** | "What is it about?" | "What kind of object is it?" | "One collection, many slices" |
| **Strength** | Matches how recruiters think (is he a quant or an engineer?) | Clean, never ambiguous | An item lives in exactly one folder but can appear under any lens: domain, city, year, 75/25 |
| **Weakness** | Forces a single home on cross-domain work, which is your whole point. The data-centre study is finance, energy and engineering at once | Hides the subject. "Papers" tells a recruiter nothing | Slightly more schema; needs a good index page |
| **Fit with the graph** | Poor: categories become walls | Neutral | Native: lenses are graph filters |

**My recommendation: hybrid.** The folder says what an item *is* (project, research, writing, experience, garden). Frontmatter says what it is *about* (domain, pillar, city, tags). Navigation stays at four plain words, and the domain, city and 75/25 lenses are filters on one index and on the map.

One naming problem to settle. Your brief uses "research" both as a folder (`/content/research`) and as a domain (`research`). An econometrics paper would be type *research*, domain *quant*, so the domain called "research" ends up meaning "everything that isn't the other three". I propose renaming the four domains to describe subjects:

| Key | Display label | Holds |
|---|---|---|
| `risk` | Risk & Markets | Aegis, order book, options, energy finance, trading simulations |
| `systems` | Systems & AI | Naval telemetry, GANs, robotics capstone, TCS pipelines |
| `ideas` | Ideas & Society | AI safety, venture work, policy, essays, speaking |
| `craft` | Craft | Interface design, photography, music, jiu-jitsu, reading |

This is decision 9 in Section G; the rest of this deck uses these four labels.

---

# Section D: Three aesthetic directions

All three avoid the dark-purple SaaS look by construction: two are light by default, and the dark one is warm and matte with no gradients or glow. Every colour pair below was computed, not eyeballed: hex converted to OKLCH, and text colours checked against both canvas and surface for WCAG contrast. Every text colour clears AA (4.5:1) on both.

The abandoned redesign draft in `../Dev` used Fraunces, DM Serif Display, IBM Plex Sans and JetBrains Mono. None of the three directions uses any of those four faces.

**A correction I made to my own first draft.** Two of the design skills installed on this machine (`frontend-design` and `design-taste-frontend`) keep lists of looks that have become the default output of AI design tools. One entry reads, in effect: cream paper, a serif, a terracotta accent, broadsheet hairlines. My first Direction 1 was warm cream `#F3EFE6` with oxblood and a serif, which is that look with better manners. I rebuilt it on a more specific reference, the survey map sheet, and its palette now comes from cartographic convention instead of from "editorial warmth". The same lists flag tracked uppercase eyebrow labels, middle-dot metadata strings and arrows on links; I have removed those from Direction 1 and from the copy in Section C, and kept uppercase mono labels only in Direction 2, where they are the concept (engraving on an instrument).

---

## Direction 1: The Contour Monograph

**Thesis.** A risk monograph printed on survey-map paper. Cool off-white sheet, near-black ink, figures numbered like plates, and behind everything the brown contour lines of a topographic map, because a contour line is exactly what an iso-risk line is. The only motion is the kind a pen plotter or a seismograph makes.

**References.** Swiss national topographic maps and Eduard Imhof's relief cartography: the source of both the contour field and the palette (brown for contours, blue for water, green for vegetation, red for overprinted routes, black for everything human-made). Edward Tufte's books for sidenotes and small multiples. Pen-plotter art by Vera Molnár and Manfred Mohr. Your own Aegis study, which already sets serif type on white with a single red reserved for breaches.

### Typography

| Role | Face | Source | Use |
|---|---|---|---|
| Display and long-form | **Newsreader** (variable: optical size 6 to 72, weight 200 to 800, italics) | Google Fonts | Headlines at the display optical size, body at the text optical size. One family, two personalities |
| Interface | **Hanken Grotesk** (variable 100 to 900) | Google Fonts | Navigation, labels, buttons, captions |
| Data | **IBM Plex Mono** (static 100 to 700) | Google Fonts | Numbers, dates, coordinates and code; `font-variant-numeric: tabular-nums` |

- **Scale:** 1.25 (major third) on an 18 px body: 12, 14, 18, 22, 28, 35, 44, 56, 72, and a 96 px display size reached only with `clamp()`.
- **Line height:** 1.6 for body at a 62 to 68 character measure; 1.05 for display; 1.3 for interface text.
- **Voice rules:** sentence case everywhere, including labels; no uppercase, no letter-spaced eyebrows above headings. Emphasis is italic, never bold, in running text. Figures carry real captions ("Fig. 3. Breach rate by model") and are referred to by number in the text. Mono is reserved for data: every number is mono and tabular, so columns align and digits never jitter when they animate; prose labels are never mono.
- **Relation to Aegis:** Aegis uses Source Serif 4. Newsreader is a close cousin with a sharper display cut, so the two sites read as siblings without the portfolio being a copy of its own flagship.

### Colour and surfaces

| Token | Light (default) | OKLCH | Dark ("night chart") | OKLCH |
|---|---|---|---|---|
| Canvas | `#F1F2EE` | 95.9% 0.005 118 | `#121514` | 19.2% 0.005 174 |
| Surface | `#FAFAF7` | 98.4% 0.004 106 | `#1A1E1C` | 23.0% 0.007 164 |
| Hairline | `#D2D5CD` | 86.8% 0.011 123 | `#323836` | 33.4% 0.009 174 |
| Ink | `#15181A` (15.9:1) | 20.7% 0.006 237 | `#E4E8E1` (14.8:1) | 92.6% 0.010 131 |
| Metadata | `#5B615D` (5.6:1) | 48.6% 0.010 157 | `#9AA29C` (7.0:1) | 70.4% 0.013 154 |
| Contour line (decorative, never text) | `#9C6B3F` | 56.9% 0.087 62 | `#8A6A4A` | 54.8% 0.062 66 |
| Risk & Markets | `#A61E22` survey red (6.6:1) | 47.1% 0.171 26 | `#F0766E` (6.6:1) | 70.6% 0.152 25 |
| Systems & AI | `#1C5A8C` hydro blue (6.5:1) | 45.4% 0.103 247 | `#7DB3E3` (8.3:1) | 74.7% 0.090 246 |
| Ideas & Society | `#2A6844` forest green (5.9:1) | 46.6% 0.087 155 | `#7FC098` (8.7:1) | 75.3% 0.088 157 |
| Craft | `#84501C` sienna (5.9:1) | 48.2% 0.095 62 | `#D6A26A` (8.1:1) | 74.9% 0.095 68 |

Contrast ratios in brackets are against that theme's canvas.

**Theme strategy.** Light is the default and the identity. The canvas is a cool, faintly green off-white (chroma 0.005), the colour of an uncoated map sheet, and deliberately not cream. Dark is "the same chart at night": a green-black canvas with the four map colours lifted to about 73% lightness at the same hues, so survey red stays survey red. No pure black and no pure white in either theme.

### WebGL language: "plotter graph on a contour field"

- **Ambient layer.** One full-screen fragment shader draws the iso-lines of a slowly changing scalar field: a few Gaussians centred on the graph's cluster centroids plus low-frequency noise. Lines come from `fract(field * n)` with derivative-based anti-aliasing, drawn in contour brown at 30 to 45% opacity, with every fifth line heavier, as index contours are on a real map. It reads as a topographic map of a risk surface. The pointer adds a soft bump, so contours bend around the cursor like pressure. One full cycle takes about 50 seconds.
- **Graph.** 2.5D with an orthographic camera and three depth planes for parallax. Nodes are flat ink discs: filled for shipped work, ringed for in progress, dotted ring for "learning". Radius follows tier. Edges are hairlines: solid for explicit connections, dashed for computed ones. An active edge takes its domain accent and draws on from one end, like a plotter stroke.
- **Materials and light.** Unlit. No bloom, no fog, no glow. Depth comes from line weight and parallax only.
- **Cursor and physics.** Camera eases with critical damping (λ = 6). Pointer parallax never exceeds 12 px. Hovering a node bends the nearest contours toward it.
- **Paper grain** is a static CSS texture at 3% multiply, not part of the WebGL budget.

### De-templatizing shadcn/ui and Aceternity UI

```css
:root {
  --radius: 2px;                       /* shadcn default is 10px */
  --shadow: none;                      /* depth is drawn with rules, never shadows */
  --ring: 0 0 0 2px var(--canvas), 0 0 0 4px var(--ink);
  --border: 1px solid var(--hairline);
  --backdrop: color-mix(in oklch, var(--canvas) 70%, transparent); /* no blur */
}
```

| Component | Becomes | Overrides |
|---|---|---|
| `Command` | "Index card" | Sheet surface, hairline border, no backdrop blur, mono shortcut hints, results grouped under plain sentence-case headings |
| `Sheet` | "Margin drawer" | Slides from the right edge with a single hairline; no overlay darkening beyond the sheet-coloured scrim |
| `HoverCard` | Sidenote | No shadow, 1 px rule on the left only, Newsreader italic body |
| `Tabs` | Underlined text tabs | 1 px baseline rule; the ink indicator slides between tabs with Flip |
| `Badge` | Typeset label | Sentence-case text plus a 6 px domain-coloured square; no pill, no fill |
| `Tooltip` | Inverse ink | 12 px mono on ink, 2 px radius |
| `TracingBeam` | "The plotted line" | Gradient removed (`stroke: var(--ink)`, 1 px). A small ring marks position; a mono readout shows scroll progress |
| `BentoGrid` | "Plate grid" | Zero gap, shared hairline borders, square corners, a figure number in each cell |
| `Spotlight` | Dropped | A printed page has no spotlight. Replaced by the contour field's cursor bump |
| `BackgroundBeams` / dot matrix | Dropped / reduced | Beams removed. Graph-paper grid at 4% ink appears only inside figure plates |
| `TextGenerateEffect` | "Typesetting reveal" | No blur filter and no per-word shimmer. Lines rise 12 px out of a mask, 60 ms apart |

---

## Direction 2: The Night-Desk Observatory

**Thesis.** The site is a calibrated instrument on a dark desk: a matte black panel, engraved labels, warm phosphor data. Everything looks machined and reads like a readout.

**References.** Dieter Rams's Braun audio equipment. Teenage Engineering's OP-1 Field. Nagra tape recorders. The amber phosphor of Tektronix oscilloscopes and early Bloomberg terminals (the heritage, not the cosplay). The Apollo guidance computer's display. Leica viewfinder readouts.

### Typography

| Role | Face | Source | Use |
|---|---|---|---|
| Display | **Archivo** (variable: width 62 to 125, weight 100 to 900) | Google Fonts | Headlines at width 112 to 125, weight 700: wide and flat, like an engraved faceplate |
| Interface and body | **Geist** (variable 100 to 900) | Google Fonts | All running text and controls |
| Data | **Martian Mono** (variable: width 75 to 112.5, weight 100 to 800) | Google Fonts | Readouts, labels, KPIs; condensed width for dense tables |

- **Scale:** 1.2 (minor third) on a 16 px body: 11, 13, 16, 19, 23, 28, 33, 40, 48, 58, with an 80 px display. A tighter ratio suits instrument density.
- **Line height:** 1.55 for body (dark backgrounds need more leading), 1.0 for display, 1.2 for readouts.
- **Voice rules:** labels are uppercase mono at 11 px and +0.12em. Body weight is 420 on dark and 400 on light, to offset the thinning that light-on-dark text suffers. Units always follow numbers in a dimmer tone (`200k` then `/day`).

### Colour and surfaces

| Token | Dark (default) | OKLCH | Light ("daylight calibration") | OKLCH |
|---|---|---|---|---|
| Canvas | `#0D0C0A` | 15.5% 0.004 85 | `#EAE5D9` | 92.3% 0.017 88 |
| Surface | `#171511` | 19.7% 0.008 85 | `#F4F0E7` | 95.6% 0.013 87 |
| Hairline | `#2C2922` | 28.2% 0.013 88 | `#CBC4B4` | 82.2% 0.023 87 |
| Ink | `#ECE5D5` (15.6:1) | 92.3% 0.023 87 | `#14130F` (14.8:1) | 18.6% 0.008 95 |
| Metadata | `#968E7E` (6.0:1) | 64.9% 0.025 85 | `#5E584C` (5.6:1) | 46.2% 0.020 85 |
| Risk & Markets | `#F2A922` amber (9.8:1) | 78.6% 0.157 76 | `#855600` (5.0:1) | 49.3% 0.105 73 |
| Systems & AI | `#5CC2A7` verdigris (9.1:1) | 74.5% 0.104 174 | `#17695A` (5.2:1) | 46.9% 0.079 177 |
| Ideas & Society | `#9DB4D8` steel (9.3:1) | 76.5% 0.058 259 | `#3B5486` (6.0:1) | 45.0% 0.088 263 |
| Craft | `#FF7557` coral (7.4:1) | 72.2% 0.175 34 | `#B23A1E` (4.8:1) | 51.9% 0.161 34 |

**Theme strategy.** Dark is the default. The canvas is a warm near-black (hue 85), which is what separates it from the blue-black of every developer template. The light theme is the same instrument under daylight: a bone faceplate with dark engraving, accents dropped to about 47% lightness.

### WebGL language: "phosphor constellation"

- **Graph.** True 3D with a slow orbital drift. Nodes are additive-blended points with a hard core and a short falloff (drawn in the sprite, so no post-processing bloom is needed). Edges are thin amber lines at 20% opacity.
- **Signal packets.** Hovering a node sends short bright dashes outward along its edges, hop by hop, losing amplitude at each hop. This is shock propagation shown literally: your Thread 1 as the hover state.
- **Ambient layer.** A ridgeline field (stacked 1D noise lines, like a volatility surface seen side-on) across the lower third at 6% opacity.
- **Light and depth.** Depth fog to the canvas colour. A 1 px reticle follows the cursor with a small coordinate readout.
- **Physics.** Heavier than Direction 1, like a gimbal: damping λ = 4.

### De-templatizing shadcn/ui and Aceternity UI

```css
:root {
  --radius: 2px;
  --shadow: none;
  --border: 1px solid var(--hairline);
  --edge: inset 0 1px 0 rgb(255 255 255 / 0.03);  /* a machined top edge, not a glow */
  --ring: 0 0 0 1px var(--canvas), 0 0 0 2px var(--domain-risk);
  /* banned in this direction: gradients, backdrop-filter, text-shadow, box-shadow blur */
}
```

| Component | Becomes | Overrides |
|---|---|---|
| `Command` | "Console" | Mono input with a block caret in amber; result rows with right-aligned keycaps |
| `Sheet` | "Rack drawer" | Slides in with a labelled header strip |
| `HoverCard` | Readout card | Corner tick marks in place of a border radius; mono metadata |
| `Tabs` | Segmented switch | A 4 px LED dot marks the active segment |
| `Badge` | Engraved label | Uppercase mono, 1 px border, no fill |
| `Tooltip` | Inverse bone | 11 px mono |
| `TracingBeam` | "Signal trace" | 1 px amber line, tick marks at each section, section number readout. Gradient and glow removed |
| `BentoGrid` | "Instrument rack" | 8 px gaps, header strip per module, one status LED per module |
| `Spotlight` | "Task lamp" | The purple SVG beam is replaced by a warm radial at 4% white that follows the cursor |
| `BackgroundBeams` | Dropped | Replaced by the ridgeline field |
| `TextGenerateEffect` | "Readout settle" | Numerals scramble and settle to their value over 600 ms; text unmasks without blur |

---

## Direction 3: The Daylight Atelier

**Thesis.** An architect's studio at ten in the morning: a white model, a graphite drawing, one cobalt pencil. Your work is presented as models on a drafting table, and connections are drawn as dimension lines.

**References.** Architectural monographs (*El Croquis*, *a+u*). Massimo Vignelli's Unigrid. Josef Müller-Brockmann's grid posters. Kenya Hara's *White*. The massing models and site plans every architecture studio makes before a building has detail.

### Typography

| Role | Face | Source | Use |
|---|---|---|---|
| Display | **Bricolage Grotesque** (variable: optical size 12 to 96, width 75 to 100, weight 200 to 800; no italics) | Google Fonts | Very large, tight headlines at weight 700 to 800 |
| Interface and body | **Switzer** (variable 100 to 900, italics) | Fontshare, self-hosted | Quiet neo-grotesque for all running text. Fallback if the licence check fails: Inter Tight |
| Annotation | **DM Mono** (static 300, 400, 500) | Google Fonts | Dimension labels, captions, figures: light and thin, like lettering on a drawing |

- **Scale:** 1.333 (perfect fourth) on a 17 px body: 13, 17, 23, 30, 40, 54, 72, 96, 128. The drama is the jump between huge display type and small annotations.
- **Line height:** 1.5 for body, 0.95 for display with −0.035em tracking, 1.4 for annotations.
- **Voice rules:** headlines are short (five words or fewer) because the type is large. Annotations sit outside the text block with a leader line. One accent colour per screen.

Licence note: Fontshare lists Switzer under the ITF Free Font License. The licence page did not load for the verification pass, so the self-hosting terms need one human read before launch.

### Colour and surfaces

| Token | Light (default) | OKLCH | Dark ("blueprint night") | OKLCH |
|---|---|---|---|---|
| Canvas | `#F6F5F1` | 97.0% 0.005 95 | `#101216` | 18.2% 0.009 264 |
| Surface | `#FFFFFF` | 100% 0 0 | `#181B21` | 22.2% 0.013 264 |
| Hairline | `#DDDBD4` | 89.1% 0.010 94 | `#2D323B` | 31.6% 0.018 262 |
| Ink | `#1B1C1E` graphite (15.6:1) | 22.6% 0.004 264 | `#E9EBEF` (15.7:1) | 94.0% 0.006 265 |
| Metadata | `#5F6368` (5.6:1) | 49.8% 0.009 254 | `#9AA1AC` (7.2:1) | 70.7% 0.018 259 |
| Risk & Markets | `#1E3FD0` cobalt (7.2:1) | 45.5% 0.224 266 | `#8098FF` (7.0:1) | 70.7% 0.153 272 |
| Systems & AI | `#156B58` viridian (5.9:1) | 47.4% 0.084 174 | `#5FC4AA` (8.9:1) | 75.2% 0.103 174 |
| Ideas & Society | `#7D5A14` bronze (5.8:1) | 49.2% 0.094 80 | `#D4AE5E` (8.9:1) | 76.8% 0.108 84 |
| Craft | `#C6351B` vermilion (4.9:1) | 54.8% 0.186 32 | `#FF8266` (7.7:1) | 74.3% 0.158 34 |

**Theme strategy.** Light is the default. Dark is the same studio at night with the drawings turned into blueprints: a graphite-navy canvas (hue 264) with cobalt lifted to a readable periwinkle. This is the only direction where the dark theme changes temperature, from neutral-warm to cool, and that is deliberate.

### WebGL language: "massing model on a site plan"

- **Graph.** An orthographic, isometric camera. Nodes are matte white extruded blocks on a pale drafting grid: height from tier, footprint from type. The four cities are four plots on the site plan.
- **Edges.** Cobalt dimension lines on the ground plane, with end ticks and small mono labels, exactly as an architect dimensions a drawing.
- **Materials and light.** One hemisphere light and one directional light on a flat Lambert material. Contact shadows are instanced soft blobs, not shadow maps.
- **Cursor and physics.** A hovered block lifts 6 px and turns cobalt. Scrolling trucks the camera across the plan. Damping λ = 5.

### De-templatizing shadcn/ui and Aceternity UI

```css
:root {
  --radius: 0px;                 /* cards are sheets of paper */
  --radius-control: 6px;         /* only buttons and inputs are softened */
  --shadow-lift: 0 12px 32px -16px rgb(27 28 30 / 0.12); /* used only for a lifted state */
  --border: 1px solid var(--hairline);
  --ring: 0 0 0 2px var(--surface), 0 0 0 4px var(--domain-risk);
}
```

| Component | Becomes | Overrides |
|---|---|---|
| `Command` | "Drawing index" | White sheet, large Bricolage query text, mono reference numbers |
| `Sheet` | Drawing sheet | A title block (project, date, city) fixed at the bottom right, as on an architectural drawing |
| `HoverCard` | Dimension callout | Attached to its target by a cobalt leader line |
| `Tabs` | Large text tabs | Cobalt underline, 2 px |
| `Badge` | Annotation | DM Mono text with a cobalt tick; no container |
| `Tooltip` | Graphite | 12 px, 4 px radius |
| `TracingBeam` | Dimension line | Cobalt, with end ticks and a running measurement readout |
| `BentoGrid` | "Plan sheet" | Asymmetric 12-column layout with visible gridlines; no card shadows |
| `Spotlight` | Dropped | Daylight has no spotlight. Hover is a shadow shift instead |
| `BackgroundBeams` | Dropped | Replaced by the drafting grid, with slight parallax |
| `TextGenerateEffect` | "Wipe" | Large type revealed line by line from behind a mask; no blur, no fade |

---

## Scorecard

5 is best. For WebGL, 5 means the lightest load.

| Criterion | 1. Contour Monograph | 2. Night-Desk Observatory | 3. Daylight Atelier |
|---|:---:|:---:|:---:|
| Quant and institutional credibility | **5** | 4 | 3 |
| Creative-technologist "wow" | 4 | **5** | 4 |
| Long-form reading comfort | **5** | 3 | 4 |
| WebGL lightness | **5** (2.5D, unlit, one cheap shader) | 3 (true 3D, depth sorting, more draw work) | 3 (lit meshes, shadows) |
| Still sharp in 2029 | **5** | 3 | 4 |
| **Total / 25** | **24** | 18 | 18 |

**What each one risks.**
- **Direction 1** risks looking quiet in a thumbnail, and serif-on-paper is a crowded genre in 2026. The map-sheet palette, the contour field and the plotter-drawn graph have to carry the difference; if they are dull, the site reads as "nice blog".
- **Direction 2** sits closest to the thing you asked to avoid, and near-black with one hot accent is itself on the skills' list of AI-default looks. A dark canvas with a glowing graph is the default developer portfolio, and warm amber only buys so much distance. It is also the weakest for the long essays and case studies that are most of your content.
- **Direction 3** is the least "quant" of the three, and cobalt on ivory is the fashionable editorial palette of 2024 to 2026, which is a dating risk.

**My recommendation: Direction 1, the Contour Monograph.**

Three reasons. Your content is mostly reading (case studies, research, essays), and Direction 1 is built for reading. Contour lines are the one visual idea here that *means* something in your field: iso-risk lines, a VaR surface, a topographic map of exposure. And it is the cheapest to render, which leaves the performance budget for the interactions that matter.

If you want some of Direction 2's mood, the honest way is Direction 1's "night chart" dark theme, not a merge of the two. Two personalities on one site reads as indecision.

---

# Section E: Layouts, motion storyboards and the knickknack menu

Wireframes use the working hero sentence and the Direction-neutral labels. Desktop frames represent 1440 px; phone frames represent 390 px. `[brackets]` are the live phrases from title concept B.

## E1. Three spatial layouts

### Layout 1: the living split-canvas

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ PM     Work   Research   Writing   Garden                         FRA 14:32 CET    Cmd-K    CV     │
├────────────────────────────────────────────────────┬───────────────────────────────────────────────┤
│ READING COLUMN  scrolls, 62ch measure              │ TOPOLOGY VIEWPORT  sticky, 100vh minus nav    │
│                                                    │                                               │
│ I'm Priyanshu. I study [risk] at Frankfurt         │              ○ CITIES contagion               │
│ School, after building [telemetry] for the         │               \                               │
│ Indian Navy and training [GANs] at NYU.            │   ● AEGIS ─────●──────── ○ Naval telemetry    │
│                                                    │       \         \                             │
│   0.93%       98.8%        -13.6%                  │    ○ LOB engine  ● Energy finance (FS)        │
│   99% VaR     Basel        max drawdown            │                    \                          │
│   breaches    green days   (from -30.2%)           │                     ○ Stuttgart whitepaper    │
│                                                    │                                               │
│ ── Now ───────────────────────────────────         │  ┌─ in focus ──────────────────────────┐      │
│ The paragraph in view is the camera                │  │ AEGIS   risk / 2026 / Frankfurt     │      │
│ target. Scrolling here pans, zooms and             │  │ Conformal VaR/ES engine         ->  │      │
│ lights the matching edges on the right.            │  └─────────────────────────────────────┘      │
│                                                    │                                               │
│ ── Work ──────────────────────────────────         │  lens  (•) all  ( ) risk  ( ) systems         │
│ [ Aegis card ]      [ Naval telemetry ]            │        ( ) ideas  ( ) craft                   │
└────────────────────────────────────────────────────┴───────────────────────────────────────────────┘
```

```text
390px: split collapses to a sticky strip
┌────────────────────────────────────────┐
│ PM                      Cmd-K    menu  │
├────────────────────────────────────────┤
│ GRAPH STRIP  sticky, 180px, 2D canvas  │
│    ●───●───○       ○───●               │
│         \   \   follows the section    │
│          ○   ○  you are reading        │
├────────────────────────────────────────┤
│ I'm Priyanshu. I study [risk] at       │
│ Frankfurt School, after building       │
│ [telemetry] for the Indian Navy...     │
│                                        │
│  0.93%      98.8%      -13.6%          │
│  VaR        Basel      max DD          │
│                                        │
│ ── Now ─────────────────────────────   │
│ paragraph, paragraph, paragraph        │
│                                        │
│ ── Work ────────────────────────────   │
│ [ Aegis card                       ]   │
│ [ Naval telemetry card             ]   │
├────────────────────────────────────────┤
│ (•) all  ( ) risk  ( ) systems   >     │
└────────────────────────────────────────┘
```

- **How it works.** The left column is the document. The right column is a sticky graph that follows the paragraph in view: each section declares a camera target and a set of nodes to light.
- **Strengths.** The graph is always visible, so the "hidden connections" idea is never more than a glance away. Strong first impression for peers.
- **Weaknesses.** The reading column is capped at about half the screen for the entire site, including long case studies where the graph has nothing new to say. The WebGL canvas runs on every page for the whole visit. On a phone the split has nowhere to go: it becomes a sticky strip that takes 180 px (22% of the viewport) from the text.
- **Engineering note.** A graph beside the text means the Flip handoff and label projection must subtract the canvas offset; workable, one more moving part.

### Layout 2: dual-mode Flip (Read ⇄ Map)

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ PM     Work   Research   Writing   Garden        [ Read | Map ]       FRA 14:32 CET    Cmd-K    CV │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                    │
│        FRA 50.1109 N 8.6821 E  /  MSc FinTech, year 2  /  now: <status line>          ·   .        │
│                                                                                    .    ·          │
│        I'm Priyanshu. I study [risk] at Frankfurt School,                       ·  faint           │
│        after building [telemetry] for the Indian Navy and                         graph            │
│        training [GANs] at NYU. The rest of the time I make                    .  threads           │
│        [interfaces, photographs and sound].                                      ·                 │
│                                                                                                    │
│        0.93%             98.8%             -13.6%            ~200k / day                           │
│        99% VaR breach    Basel green       max drawdown      naval events                          │
│                                                                                                    │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│        Selected work                                 filter:  all / risk / systems / craft         │
│        ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐                   │
│        │ AEGIS               │  │ NAVAL TELEMETRY     │  │ ENERGY FINANCE      │                   │
│        │ [ live VaR band ]   │  │ [ anomaly pulse ]   │  │ [ capital stack ]   │                   │
│        │ risk / 2026 / FRA   │  │ systems / 2025 / BOM│  │ risk / 2026 / FRA   │                   │
│        └─────────────────────┘  └─────────────────────┘  └─────────────────────┘                   │
│                                                                                                    │
│        Writing ...   Garden ...   one 68ch column, sidenotes hang in the right margin              │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ PM     Work   Research   Writing   Garden        [ Read | Map ]       FRA 14:32 CET    Cmd-K    CV │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ lens: all risk systems ideas craft    city: AUH NYC BOM FRA    75/25: ────●──     search...        │
│                                                                                                    │
│            ○ GAN lab            ○ capstone                       ┌─ inspector ──────────────┐      │
│                \               /                                 │ AEGIS                    │      │
│     ○ CITIES ───● NAVAL TELEMETRY ────── ○ TCS pipelines         │ risk / flagship / 2026   │      │
│          \           |                                           │ 0.93%   98.8%   -13.6%   │      │
│           ● AEGIS ───┼─── ● ENERGY FINANCE ──── ○ Stuttgart      │ connected to             │      │
│          /     \     |                                           │  · CITIES contagion      │      │
│     ○ LOB    ○ options    ○ AI-safety cohort                     │  · Energy finance        │      │
│                                                                  │  · Naval telemetry       │      │
│                 ○ photographs    ○ music    ○ the mat            │ [ Open case study -> ]   │      │
│                                                                  └──────────────────────────┘      │
│                                                                                                    │
│ The three cards from Read mode FLIP into their node positions; the rest of the graph fades in.     │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```text
390px, Read                                   390px, Map (cluster explorer, no WebGL)
┌────────────────────────────────────────┐    ┌────────────────────────────────────────┐
│ PM                      Cmd-K    menu  │    │ PM                      Cmd-K    menu  │
├────────────────────────────────────────┤    ├────────────────────────────────────────┤
│ FRA 14:32 / MSc FinTech, year 2        │    │ all  risk  systems  ideas  craft   >   │
│                                        │    ├────────────────────────────────────────┤
│ I'm Priyanshu. I study [risk] at       │    │ RISK & MARKETS                    6    │
│ Frankfurt School, after building       │    │  ●  ●  ○  ○  ○  ○                      │
│ [telemetry] for the Indian Navy and    │    │  Aegis, Energy finance, LOB ...        │
│ training [GANs] at NYU.                │    │                                        │
│                                        │    │ SYSTEMS & AI                      7    │
│  0.93%             98.8%               │    │  ●  ○  ○  ○  ○  ○  ○                   │
│  99% VaR breach    Basel green         │    │  Naval telemetry, GAN lab ...          │
│  -13.6%            ~200k / day         │    │                                        │
│  max drawdown      naval events        │    │ CRAFT                             5    │
├────────────────────────────────────────┤    │  ○  ○  ○  ○  ○                         │
│ Selected work                          │    ├────────────────────────────────────────┤
│ ┌────────────────────────────────────┐ │    │ ┌─ sheet ────────────────────────────┐ │
│ │ AEGIS      [ live VaR band ]       │ │    │ │ AEGIS   risk / flagship / 2026     │ │
│ └────────────────────────────────────┘ │    │ │ 0.93%    98.8%    -13.6%           │ │
│ ┌────────────────────────────────────┐ │    │ │ links to: CITIES, Energy finance   │ │
│ │ NAVAL TELEMETRY  [ pulse ]         │ │    │ │ [ Open case study -> ]             │ │
│ └────────────────────────────────────┘ │    │ └────────────────────────────────────┘ │
│                                        │    │                                        │
│            [ Read | Map ]              │    │            [ Read | Map ]              │
└────────────────────────────────────────┘    └────────────────────────────────────────┘
```

- **How it works.** Read mode is a full-width editorial page with faint graph threads behind the hero. A two-state switch in the navigation (also `M` on the keyboard and a command-palette action) morphs the visible cards into their node positions and brings up the full graph with filters and an inspector. The mode lives in the URL as `?view=map`, so it can be shared and the back button works.
- **Strengths.** Each audience gets an undiluted page. The recruiter never has to touch the graph. The peer gets a full-screen instrument. The switch itself is the signature moment of the site. On a phone, Map becomes a touch-native cluster explorer with no WebGL at all.
- **Weaknesses.** The graph is hidden behind one click, so some visitors never see it. The Flip handoff between DOM cards and WebGL nodes is the riskiest piece of engineering in the project (Opus rated it high-risk; see Section F).
- **Mitigation.** The hero's live phrases and background threads advertise the map without requiring it.

### Layout 3: scrollytelling monograph with portals

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ PM     Work   Research   Writing   Garden                         FRA 14:32 CET    Cmd-K    CV     │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ BAND 1  HERO + LIVE MINI-GRAPH                                                        100vh        │
│   I'm Priyanshu. I study [risk] at Frankfurt School,              ○───●                            │
│   after building [telemetry] for the Indian Navy and             /     \      mini-graph           │
│   training [GANs] at NYU.                                   ●───●───────○     380 x 380            │
│   0.93%     98.8%     -13.6%     ~200k / day                     \     /      reacts to the        │
│                                                                   ○───○       [pills]              │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│   reading interval: 'Now', 68ch, sidenotes in margin                    plain document flow        │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ BAND 2  FOUR CITIES                                          pinned, about 3 screens of scroll     │
│   AUH ━━━━━━━━━●━━━━━ NYC ───────────── BOM ───────────── FRA      line scrubbed by scroll         │
│   ┌─ New York, 2022-23 ───────────────┐      graph zooms to the city's cluster                     │
│   │ NYU Center for AI & Robotics      │           ○──●                                             │
│   │ GANs for synthetic data ...       │          /    \                                            │
│   └───────────────────────────────────┘         ○      ○                                           │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│   reading interval: beliefs as marginalia, one essay excerpt                                       │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ BAND 3  FLAGSHIP INSTRUMENTS                                                     bento grid        │
│   ┌─ AEGIS ──────────────────────────────┐ ┌─ LOB ENGINE ──────┐ ┌─ NAVAL TELEMETRY ───┐           │
│   │ [ scrubbable conformal VaR band    ] │ │ [ bid/ask ticks ] │ │ [ anomaly pulse ]   │           │
│   │ 0.93%      98.8%      -13.6%         │ └───────────────────┘ └─────────────────────┘           │
│   │                                      │ ┌─ ENERGY FINANCE ──────────────────────────┐           │
│   └──────────────────────────────────────┘ │ [ capital stack under +100 / +200 bps ]   │           │
│                                            └───────────────────────────────────────────┘           │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ BAND 4  ATELIER (the 25%)                                                                          │
│   [ contact sheet 4 x 3 ]        [ waveform player ]        [ mat & bookshelf log ]                │
├────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Contact  /  Colophon  /  CV                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```text
390px: bands stack, pin becomes swipe
┌────────────────────────────────────────┐
│ PM                      Cmd-K    menu  │
├────────────────────────────────────────┤
│ BAND 1                                 │
│ I'm Priyanshu. I study [risk] at       │
│ Frankfurt School, after building...    │
│  0.93%     98.8%     -13.6%            │
│  [ mini-graph, 2D canvas, 160px ]      │
├────────────────────────────────────────┤
│ reading interval                       │
├────────────────────────────────────────┤
│ BAND 2  FOUR CITIES   swipe, no pin    │
│ ┌───────────────────────────┐ ┌─────   │
│ │ New York, 2022-23         │ │ Mum    │
│ │ NYU AI & Robotics ...     │ │ Edg    │
│ └───────────────────────────┘ └─────   │
│  AUH ──●── NYC ───── BOM ───── FRA     │
├────────────────────────────────────────┤
│ BAND 3  INSTRUMENTS   stacked          │
│ ┌─ AEGIS ───────────────────────────┐  │
│ │ [ tap to scrub VaR band ]         │  │
│ └───────────────────────────────────┘  │
│ ┌─ NAVAL TELEMETRY ─────────────────┐  │
│ └───────────────────────────────────┘  │
├────────────────────────────────────────┤
│ BAND 4  ATELIER                        │
│ [ contact sheet 2 x 3 ]                │
│ [ waveform player      ]               │
└────────────────────────────────────────┘
```

- **How it works.** A normal reading flow, interrupted by four full-bleed bands, each a self-contained interactive: hero with mini-graph, a pinned four-city journey, a bento of live flagship instruments, and the atelier.
- **Strengths.** The most guided story. Every interactive piece is seen by everyone who scrolls. Bands degrade independently: any one can fall back to a static figure.
- **Weaknesses.** The homepage gets long: about seven screens before the footer. The pinned city band sits between the recruiter and the work unless it is placed after the flagship band. There is no single place to explore the whole graph.

### Comparison

| Criterion (5 is best) | 1. Split-canvas | 2. Dual-mode Flip | 3. Monograph with portals |
|---|:---:|:---:|:---:|
| Recruiter gets the answer in 15 seconds | 3 | **5** | 4 |
| Peer sees the craft without hunting | **5** | 3 | 4 |
| Reading comfort on case studies | 2 | **5** | **5** |
| Phone experience | 2 | **5** | 4 |
| Engineering risk (5 = lowest) | 3 | 2 | **4** |
| Runtime cost (5 = lightest) | 2 | **4** | 3 |
| **Total / 30** | 17 | **24** | **24** |

**My recommendation: Layout 2 as the architecture, with two bands borrowed from Layout 3.**

Concretely: Read mode is the homepage. Under the hero it carries Layout 3's flagship-instruments band (so the live widgets are seen without opening the map) and, lower down, the four-city band. Map mode is the full graph. Case studies and essays are always plain reading pages with sidenotes; the graph appears on them only as the "connected nodes" footer.

Layout 1 loses because it taxes reading on every page to keep the graph in view, and it has no good phone form. Pure Layout 3 loses the one place where the whole topology can be explored, which is the idea your site is built around.

## E2. Motion system

One rule governs everything: motion shows a change of state or a relationship. Nothing loops for decoration except the ambient field, and that stops under `prefers-reduced-motion`.

### Easing and duration tokens

| Token | Curve | GSAP | Used for |
|---|---|---|---|
| `--ease-instrument` | `cubic-bezier(0.16, 1, 0.3, 1)` | `expo.out` | Entrances, reveals, anything arriving |
| `--ease-settle` | `cubic-bezier(0.22, 0.61, 0.36, 1)` | `power2.out` | Hover and small state changes |
| `--ease-morph` | `cubic-bezier(0.65, 0, 0.35, 1)` | `power2.inOut` | Flip reflows and the mode switch, where an element both leaves and arrives |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | `power2.in` | Exits, always shorter than the matching entrance |

| Class | Duration | Examples |
|---|---|---|
| Micro | 120 to 180 ms | Hover, focus ring, tooltip |
| Interface | 240 to 320 ms | Tabs, drawers, palette open |
| Layout | 480 to 640 ms | Filter reflow, card to inspector |
| Set piece | 900 to 1100 ms | Read ⇄ Map switch, first-load hero |

- **Stagger:** 40 to 60 ms per item, total capped at 400 ms regardless of count.
- **Banned:** bounce, elastic and back eases; overshoot; blur-in text; parallax above 12 px; anything that moves text the reader is in the middle of reading.
- **Continuous values** (camera, highlights, pointer) do not use tweens. They ease toward a target every frame with exponential damping: λ = 6 for the camera, 10 for highlights, 14 for pointer follow. This is what makes it feel like an instrument: it never restarts, it only re-aims.

### Storyboard 1: first load (hero)

The hero text is the LCP element, so it is visible at first paint. The entrance uses transforms and a clip mask only, never `opacity: 0`.

```text
ms    0        200        400        600        800       1000       1400
      |---------|----------|----------|----------|----------|----------|
text  ██ painted (server HTML, final position, readable with JS off)
strip      ░░▒▒██  telemetry line: characters settle left to right (mono, no layout shift)
h1         ▒▒▒▒▒▒██████  lines rise 12px out of a mask, 60ms apart      [expo.out, 640ms]
KPIs                 ░░▒▒████  four figures count to value, tabular nums [power2.out, 480ms]
links                      ░▒██  CV / GitHub / LinkedIn underline draws in
graph                                 ░░░░▒▒▒▒████  canvas fades in after idle; 3D bundle
                                                    was not requested until now
```

### Storyboard 2: the four-city band (pinned, scrubbed)

```text
scroll   0%            25%             50%             75%           100%
         |--------------|---------------|---------------|--------------|
pin      [============== section pinned, native scroll ==============]
line     AUH ━━━━━━━━━━━●━━━━━━━━━━━━━━━●━━━━━━━━━━━━━━━●━━━━━━━━━━━ FRA
city     Abu Dhabi      New York        Mumbai          Frankfurt
panel    ██▒░           ░▒██▒░          ░▒██▒░          ░▒████        crossfade + 16px slide
graph    zoom AUH  ---> zoom NYC  --->  zoom BOM  --->  zoom FRA      camera target per city
edges    city's nodes lit; cross-city edges draw as the line passes each boundary
readout  2019–24        2022–23         2023, 2025      2025–27       mono, tabular
```

- Scrubbed by scroll position, so it reverses exactly and never plays on its own.
- About three screens of scroll in total. With reduced motion, or on a phone, it becomes four stacked or swipeable panels with no pin.

### Storyboard 3: Read ⇄ Map (the signature Flip)

```text
ms    0      120      240      360      480      600      720      840     1000
      |-------|--------|--------|--------|--------|--------|--------|--------|
1 capture   Flip.getState(cards)            (before any change)
2 page      ██▒▒░░  text and chrome fade to 0, non-card content first   [power2.in, 240ms]
3 cards          ████████████████████  each card shrinks and travels to the screen
                                       position of its node            [power2.inOut, 640ms]
4 graph               ░░░░▒▒▒▒████████  edges draw outward from the arriving cards
5 handoff                                  ▒▒██  one WebGL frame is forced, then DOM chips
                                                 crossfade to the WebGL nodes underneath
6 chrome                                        ░▒██  lens bar and inspector slide in
7 focus     keyboard focus moves to the first node; screen reader hears "Map view, 42 items"
```

- Reverse plays the same steps backwards in about 800 ms.
- With reduced motion the switch is an instant crossfade.
- The mode change is pushed to the URL (`?view=map`) at step 1, so back and forward replay it.

### Storyboard 4: filtering and the lens

```text
click "risk"  ->  Flip.getState(all cards)
              ->  non-matching cards scale to 0.96 and fade            [power2.in, 180ms]
              ->  remaining cards travel to their new grid positions    [power2.inOut, 480ms, 40ms stagger]
              ->  graph: lens weight for "risk" eases 0 -> 1 (damping); other domains dim to 25%
              ->  URL becomes ?lens=risk
```

## E3. Knickknack menu

Scored on impact (how much it adds for each audience) against effort (S is under a day, M is one to three days, L is more than three).

| # | Idea | What it does | Recruiter | Peer | Effort | Verdict |
|---|---|---|:---:|:---:|:---:|---|
| 1 | **Command palette** (`Cmd+K`) | Fuzzy search over everything, plus actions: toggle lens, open map, copy email, download CV, switch theme. Also the keyboard and screen-reader route into the graph | 3 | 5 | S–M | **Launch.** It is the accessibility answer for the map, so it is not optional |
| 2 | **Live mini-telemetry on flagship cards** | Aegis: scrub a real VaR band against GARCH and watch breaches. Order book: synthetic bid/ask ticks. Naval telemetry: an anomaly pulse through a signal | 5 | 5 | L (M for Aegis alone) | **Launch with Aegis only**, using real backtest series if the repo exposes them. The other two follow |
| 3 | **Shock test** (my addition) | Click any node in the map to send a shock through the graph. It spreads hop by hop along edge weights, and a small readout lists the "most exposed" nodes. Your contagion work, as the site's own interaction | 2 | 5 | S once the map exists | **Launch.** Cheapest high-impact item on the list, and it is the thesis made playable |
| 4 | **Marginalia and sidenotes** | Tufte-style notes in the right margin on wide screens; inline disclosures on phones. Also carries the five beliefs | 3 | 4 | M | **Launch.** Central to Direction 1 and to placement 1 of the beliefs |
| 5 | **"Now" signal bar** | One MDX file (`/content/now.mdx`): researching, building, reading. Feeds the telemetry strip and a `/now` page | 4 | 3 | S | **Launch.** Carries the student-in-motion posture with almost no code |
| 6 | **Four-city ribbon** | Frankfurt local time, plus markers for the other three cities that filter work by place | 3 | 3 | S | **Launch, merged** into the telemetry strip and the map's city lens. Not a separate widget |
| 7 | **The 25% studio corner** | Photo contact sheet with lightbox, a waveform player for original tracks, a mat-and-bookshelf log | 3 | 4 | M–L | **Second release**, and only when the assets exist (see Section B: none are in any repo today) |
| 8 | **Print is the CV** (my addition) | A print stylesheet turns `/cv` into a typeset one-page CV from the same MDX, so the web and the PDF never drift apart | 5 | 2 | M | **Second release.** Launch with a hand-made PDF; automate after |
| 9 | **Colophon** (my addition) | `/colophon`: typefaces, palette, build date, live graph statistics (nodes, edges, densest cluster) | 1 | 4 | S | **Second release.** A small reward for the people who look for it |

**Recommended launch set: 1, 2 (Aegis only), 3, 4, 5, 6.** Second release: 7, 8, 9 and the remaining two telemetry cards.

---

# Section F: Technical architecture and the two-minute publishing pipeline

I drafted this architecture; Opus reviewed it for feasibility and returned a verdict of "works with corrections" on every part and "high risk" on one (the Flip handoff). Its corrections are folded in below and marked **[Opus]**. Sonnet verified every version number against the npm registry and official docs on 16 November 2026.

## F1. Stack, with verified versions

| Layer | Choice | Verified version | Notes |
|---|---|---|---|
| Framework | Next.js App Router, fully static | 16.4.6 | Turbopack is the default for dev and build, so no webpack plugins and no webpack loaders |
| UI runtime | React | 19.3.1 | **Pin below 19.4**: React Three Fiber 9.8.2 declares `react >=19 <19.4` |
| Language | TypeScript, strict | 7.0.2 is latest | Tooling support for 7 is confirmed only for content-collections. Decide in spike 5; fall back one major if the linter or shadcn CLI objects |
| Styling | Tailwind CSS v4, CSS-first `@theme` | 4.3.5 | Browser floor: Chrome 111, Safari 16.4, Firefox 128 |
| Primitives | shadcn/ui | CLI 4.23.0 | New projects start on Tailwind v4 with `tw-animate-css`; components use `data-slot` |
| Motion | GSAP with ScrollTrigger, Flip, SplitText, CustomEase | 3.15.1 | All plugins, including the former Club ones, ship in the public package and are free for commercial use under GSAP's own licence |
| React binding | `@gsap/react` (`useGSAP`) | 2.1.2 | |
| 3D | three + `@react-three/fiber` | 0.187.0 + 9.8.2 | No drei, no postprocessing (its peer range caps three below 0.188) |
| State bridge | zustand (vanilla store) plus a plain mutable object | 5.1.0 | See F4 |
| Layout (build time only) | d3-force-3d | 3.0.6 | Never shipped to the browser |
| Content | content-collections + MDX | core 0.15.3, `@mdx-js/mdx` 3.1.1 | See below |
| Schema | Zod | 4.6.7 | |
| Math | remark-math + rehype-katex | 6.0.0 + 7.0.1 | rehype-katex depends on `katex ^0.16`; the latest katex is 0.19. Pin katex to the 0.16 line so CSS and renderer match |
| Search | cmdk | 1.1.1 | Its built-in filter is enough for about 120 items |
| Charts | Hand-built SVG with d3-scale and d3-shape | 4.0.3, 3.2.1 | The same approach Aegis uses; no chart library |
| Scripts | npm (installed) | 11.14 | pnpm is not installed. The build script is written explicitly so it does not depend on `prebuild` hooks |

### Decisions the brief asked me to analyse

**Next.js or Astro with React islands.** Next.js. On the four axes: a persistent canvas is natural in Next (one React tree, canvas in the root layout) and awkward in Astro (each island is a separate React root, so the bridge has to become a module singleton). Flip continuity is easier when the DOM owner survives navigation. Dynamic OG images are built in (`next/og`). MDX build speed is comparable. Astro would ship almost no JavaScript on text pages against roughly 100 kB for Next, but this site ships React, GSAP and the palette regardless. **[Opus]** Revisit only if spike 3 shows the framework baseline alone breaks the paint targets. One irony worth knowing: Aegis itself is Astro with Svelte islands, which is the right call for a single long document.

**Lenis or native scroll.** Native scroll with ScrollTrigger. Lenis now wraps native scroll and respects reduced motion, so it is no longer harmful, but it adds a second animation loop to synchronise with the WebGL clock, it has a documented fixed-position lag on older Safari, and trackpads already scroll smoothly. Nothing in the motion system needs it.

**Velite, content-collections, or a custom compiler.** content-collections. **[Opus]** It accepts any Standard Schema library, so Zod 4 works directly; it has had ten releases in the last twelve months; its Next adapter declares support for Next 16; and it infers TypeScript types from the schema. Velite has had two stable releases in a year, its 1.0 has been in alpha since June, and its docs say its webpack plugin does not work under Turbopack. Turbopack support for content-collections is assumed, not verified: that is spike 5.

**Aceternity UI.** A pattern reference, not a dependency. Three of the five components the brief names (`TracingBeam`, `BackgroundBeams`, `TextGenerateEffect`) require the `motion` library. Since each is being stripped to its idea and restyled anyway, rebuilding the three we keep in GSAP and CSS avoids shipping a second animation engine of roughly 30 to 40 kB.

**The graph renderer.** Three candidates, scored by Opus:

| | True 3D | 2.5D orthographic | Canvas 2D graph + WebGL background |
|---|---|---|---|
| Implementation risk | High | Low to medium | Low |
| Integrated-GPU performance | Fine at 120 nodes | Excellent | Good |
| Text crispness | DOM labels vary in size with depth | Crisp, constant scale | Crisp, but canvas text is not selectable or accessible |
| DOM-to-node Flip handoff | Hard: perspective changes size and order | **Easy: the projection is affine** | Easy |

**Decision: 2.5D orthographic in React Three Fiber**, with depth used only for parallax and dimming. This is also what Direction 1 was drawn as. Direction 3's isometric model is orthographic too and keeps the easy handoff. Direction 2's true-3D constellation is the one that would make the signature Flip harder; choosing it means accepting that.

## F2. Token architecture

Components never reference a hex value or a direction. They use semantic utilities (`bg-canvas`, `text-ink`, `border-rule`, `text-accent`). Changing theme, or even changing direction, means replacing one `:root` block.

```css
@import "tailwindcss";

:root {
  --surface-canvas: #F1F2EE;   --surface-raised: #FAFAF7;   --surface-rule: #D2D5CD;
  --ink-primary:    #15181A;   --ink-secondary:  #5B615D;
  --domain-risk:    #A61E22;   --domain-systems: #1C5A8C;
  --domain-ideas:   #2A6844;   --domain-craft:   #84501C;
  --radius: 2px;
  --ease-instrument: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-morph:      cubic-bezier(0.65, 0, 0.35, 1);
}
[data-theme="dark"] {
  --surface-canvas: #121514;   --surface-raised: #1A1E1C;   --surface-rule: #323836;
  --ink-primary:    #E4E8E1;   --ink-secondary:  #9AA29C;
  --domain-risk:    #F0766E;   --domain-systems: #7DB3E3;
  --domain-ideas:   #7FC098;   --domain-craft:   #D6A26A;
}

/* any element can declare its domain; everything inside inherits the accent */
[data-domain="risk"]    { --accent: var(--domain-risk); }
[data-domain="systems"] { --accent: var(--domain-systems); }
[data-domain="ideas"]   { --accent: var(--domain-ideas); }
[data-domain="craft"]   { --accent: var(--domain-craft); }

@theme inline {
  --color-canvas: var(--surface-canvas);  --color-raised: var(--surface-raised);
  --color-rule:   var(--surface-rule);    --color-ink:    var(--ink-primary);
  --color-ink-2:  var(--ink-secondary);   --color-accent: var(--accent, var(--ink-primary));
  --font-serif: var(--font-newsreader);   --font-sans: var(--font-hanken);
  --font-mono:  var(--font-plex-mono);
}
```

The WebGL scene reads the same custom properties once at start and again on theme change, so the graph and the page can never disagree about a colour.

## F3. The auto-graphing MDX pipeline

### Folder structure

```text
content/
  projects/     flagship and featured builds
  research/     whitepapers, model cards, technical notes
  writing/      essays and interdisciplinary notes
  experience/   roles, one file per role
  garden/       the 25%: photo essays, tracks, interface studies, mat and reading notes
  now.mdx       the single "now" status block
  beliefs.mdx   the five beliefs and the nodes each one cites
```

The folder sets `type`. The file name sets `slug`. Neither needs typing.

### Frontmatter schema

```ts
// content/schema.ts
import { z } from "zod";

export const DOMAINS = ["risk", "systems", "ideas", "craft"] as const;
export const CITIES  = ["Abu Dhabi", "New York", "Mumbai", "Frankfurt"] as const;
export const TYPES   = ["project", "research", "writing", "experience", "garden"] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const SYNONYMS: Record<string, string> = { timeseries: "time-series", ml: "machine-learning" };
const tag = z.string().transform((t) => {
  const k = t.trim().toLowerCase().replace(/\s+/g, "-");
  return SYNONYMS[k] ?? k;
});

const Metric = z.object({
  value:    z.string().max(12),              // "0.93%", "-13.6%", "~200k"
  label:    z.string().max(40),              // "99% VaR breaches"
  baseline: z.string().max(40).optional(),   // "target 1%"
  asOf:     z.iso.date().optional(),
  source:   z.url().optional(),              // where a reader can check it
  live: z.object({                           // optional: re-read the number at build time
    url:  z.url(),                           // e.g. Aegis's published metrics.json
    path: z.string(),                        // dot path inside that JSON
    format: z.enum(["percent", "signed-percent", "number"]),
  }).optional(),
});

export const Frontmatter = z.object({
  title:    z.string().min(3).max(80),
  pillar:   z.enum(["core-75", "creative-25"]),
  domain:   z.enum(DOMAINS),
  alsoIn:   z.array(z.enum(DOMAINS)).max(2).default([]),   // cross-domain work is the point
  tier:     z.enum(["flagship", "featured", "archive"]).default("featured"),
  status:   z.enum(["shipped", "in-progress", "learning"]).default("shipped"),
  date:     z.iso.date(),
  endDate:  z.iso.date().optional(),
  city:     z.enum(CITIES).optional(),
  summary:  z.string().min(40).max(220),
  thesis:   z.string().max(140).optional(),                // the one-sentence claim
  metrics:  z.array(Metric).max(4).default([]),
  tags:     z.array(tag).min(2).max(8),
  stack:    z.array(z.string()).max(10).default([]),
  explicitConnections: z.array(z.object({ to: slug, label: z.string().max(90) })).max(6).default([]),
  links:    z.object({ github: z.url(), demo: z.url(), paper: z.url(), slides: z.url() }).partial().default({}),
  widget:   z.enum(["aegis-band", "orderbook-ticks", "anomaly-pulse", "capital-stack"]).optional(),
  team:     z.array(z.string()).default([]),               // credit collaborators
  confidential: z.boolean().default(false),                // client work with no public artifact
  draft:    z.boolean().default(false),
}).superRefine((d, ctx) => {
  if (d.tier === "flagship" && (!d.thesis || d.metrics.length < 2))
    ctx.addIssue({ code: "custom", message: "A flagship needs a thesis and at least two metrics." });
  d.metrics.forEach((m, i) => {
    if (!m.source && !m.live && !d.confidential)
      ctx.addIssue({ code: "custom", path: ["metrics", i],
        message: "Every metric needs a source or live URL, unless the entry is marked confidential." });
  });
});
```

Two guards here answer findings from Section B. The `live` field lets the Aegis figures follow the nightly study instead of drifting from it. The `superRefine` rule makes "no unverified metrics" a build error instead of a promise: a number with no source cannot ship unless the entry is explicitly marked as confidential client work. A third check runs in the graph script, because it needs every document at once: each `explicitConnections.to` must resolve to a real slug, or the build fails with the file name.

### Edge weighting

For two nodes *a* and *b* with tag sets *A* and *B*, out of *N* nodes:

```text
idf(t)        = ln(N / df(t))            df(t) = number of nodes carrying tag t
                0 if df(t) > N/2          a tag on most nodes says nothing

sim(a,b)      = Σ idf(t) for t in A∩B
                ─────────────────────────────────────────
                sqrt( Σ idf(t) for t in A  ×  Σ idf(t) for t in B )

context(a,b)  = 1 + 0.10·[same domain] + 0.05·[same city]

weight(a,b)   = 1.0                                if the connection is hand-written
                min(0.95, sim × context)           otherwise, and only if sim > 0
```

An edge is kept if it is hand-written, or if its weight is in the top 15% of all computed weights and it is among the four strongest for at least one of its two nodes. No node is ever left isolated: a node with no edge keeps its single best candidate.

Three corrections from Opus are built into this version, replacing the formula in my first draft:

- **Cosine instead of Jaccard.** Dividing by the union penalises richly tagged nodes: a 4-tag node fully contained in an 8-tag node scores 0.5 under Jaccard and 0.71 under cosine.
- **Context multiplies; it does not add.** With additive bonuses, two nodes in the same city and domain with one weak shared tag cleared the threshold. Now context can only strengthen a real similarity.
- **The threshold is a percentile, printed at build time,** not a hard-coded 0.18. The build logs a degree histogram so the cut can be tuned on your real tags.

```ts
// scripts/graph/edges.ts
export function computeEdges(nodes: Node[], k = 4, top = 0.15): Edge[] {
  const N = nodes.length, df = new Map<string, number>();
  for (const n of nodes) for (const t of new Set(n.tags)) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => { const d = df.get(t)!; return d > N / 2 ? 0 : Math.log(N / d); };
  const vec  = nodes.map((n) => new Map([...new Set(n.tags)].map((t) => [t, idf(t)] as const)));
  const mass = vec.map((v) => [...v.values()].reduce((a, b) => a + b, 0));
  const key  = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const explicit = new Map<string, Edge>();
  for (const n of nodes) for (const c of n.explicitConnections)
    explicit.set(key(n.slug, c.to), { source: n.slug, target: c.to, weight: 1, kind: "explicit", label: c.label });

  const similar: Edge[] = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const a = nodes[i], b = nodes[j];
    let shared = 0;
    for (const [t, w] of vec[i]) if (vec[j].has(t)) shared += w;
    if (shared === 0 || explicit.has(key(a.slug, b.slug))) continue;
    const context = 1 + (a.domain === b.domain ? 0.10 : 0) + (a.city && a.city === b.city ? 0.05 : 0);
    const weight  = Math.min(0.95, (shared / Math.sqrt(mass[i] * mass[j])) * context);
    similar.push({ source: a.slug, target: b.slug, weight, kind: "similar" });
  }
  similar.sort((x, y) => y.weight - x.weight || key(x.source, x.target).localeCompare(key(y.source, y.target)));
  const tau = similar[Math.floor(similar.length * top)]?.weight ?? 0;

  const out = [...explicit.values()], degree = new Map<string, number>(), simDeg = new Map<string, number>();
  const inc = (m: Map<string, number>, id: string) => m.set(id, (m.get(id) ?? 0) + 1);
  for (const e of out) { inc(degree, e.source); inc(degree, e.target); }
  for (const e of similar) {
    const room   = (simDeg.get(e.source) ?? 0) < k || (simDeg.get(e.target) ?? 0) < k;
    const rescue = !degree.has(e.source) || !degree.has(e.target);       // never isolate a node
    if ((e.weight >= tau && room) || rescue) {
      out.push(e);
      inc(degree, e.source); inc(degree, e.target); inc(simDeg, e.source); inc(simDeg, e.target);
    }
  }
  return out;                                                             // deterministic order
}
```

### Layout, and where "cluster gravity" lives

Shared city and shared domain do two different jobs. In the edge formula they slightly strengthen real similarities. In the layout they act as gravity, which is where the brief's "subtle structural attraction" belongs:

- d3-force-3d runs in Node at build time, in two dimensions, for a fixed 300 ticks with a seeded random source.
- Forces: links (strength = weight; rest length shrinks as weight grows), many-body repulsion, collision by node radius, a pull toward the node's domain anchor (0.06) and a weaker pull toward its city anchor (0.03).
- Depth is assigned, not simulated: flagship nodes on the front plane, featured behind, archive at the back. This gives the 2.5D parallax.
- **Warm start [Opus].** A seed alone is not enough: adding one file would reshuffle the whole map. The script reads the previous `graph-topology.json`, starts existing nodes where they were, and pins them softly. A new entry settles into the map; the map does not rearrange around it.

### Output

```json
{
  "builtAt": "2026-11-16T10:12:00Z",
  "nodes": [
    { "id": "aegis", "title": "Aegis", "type": "project", "domain": "risk", "alsoIn": [],
      "pillar": "core-75", "tier": "flagship", "status": "shipped", "city": "Frankfurt",
      "year": 2026, "x": -0.42, "y": 0.18, "z": 0, "degree": 6, "href": "/work/aegis" }
  ],
  "edges": [
    { "source": "aegis", "target": "naval-telemetry", "weight": 1, "kind": "explicit",
      "label": "The same calibration problem, in a different system." }
  ]
}
```

The file is written to `public/` and fetched by the lazy graph chunk, not imported, so it adds nothing to the page's JavaScript. **[Opus]** At 60 to 120 nodes it is 10 to 40 kB, parses in well under a millisecond, and needs no client-side simulation, which is what makes an instant start possible. The same script writes the command-palette index and a static SVG projection of the graph for phones.

### The two-minute publish

```bash
npm run new -- project apex-arena
```

That command creates `content/projects/apex-arena.mdx` with today's date and every required field stubbed. You fill it in:

```mdx
---
title: "Apex Arena"
pillar: core-75
domain: risk
alsoIn: [systems]
tier: flagship
status: in-progress
date: 2026-11-12
city: Frankfurt
summary: "A deterministic market where AI trading agents are scored on whether they survive conditions they were not trained for."
thesis: "An agent benchmark is only worth trusting if every run can be replayed bit for bit."
metrics:
  - value: "5/5"
    label: "identical SHA-256 digests across runs"
    source: "https://github.com/priyanshu-mishra/Apex-Arena#readme"
  - value: "10 ms"
    label: "fast tick"
    source: "https://github.com/priyanshu-mishra/Apex-Arena#readme"
tags: [order-book, market-microstructure, deterministic-simulation, llm-agents, hawkes-process, rust]
stack: [Rust, revm, PyO3, Python, Next.js]
explicitConnections:
  - to: naval-telemetry
    label: "Real-time event streams, first observed, then simulated deterministically."
  - to: ai-safety-facilitation
    label: "A benchmark for whether agents survive conditions they were not trained on."
links:
  github: "https://github.com/priyanshu-mishra/Apex-Arena"
  demo: "https://priyanshu-mishra.github.io/Apex-Arena/"
---

## Problem

Most agent benchmarks cannot be replayed…
```

```bash
git add content/projects/apex-arena.mdx
```

```bash
git commit -m "Add Apex Arena"
```

```bash
git push
```

What then happens with no further action from you:

1. Vercel builds. Frontmatter is validated; a missing source, a dangling connection or a flagship without a thesis fails the build with the file and field named.
2. The page `/work/apex-arena` is generated with both case-study layers and its own social image.
3. The entry appears in the work index, under the Risk and Systems lenses, on the Frankfurt city filter and in the command palette.
4. The graph script computes its edges (two hand-written, the rest from tags), places it near its neighbours without disturbing the existing map, and regenerates `graph-topology.json` and the phone SVG.
5. Any metric with a `live` source is refreshed. A weeknight scheduled rebuild keeps the Aegis figures in step with the study.

A garden entry is the same file with different fields. A photo essay, for example, is `content/garden/frankfurt-in-fog.mdx` with `pillar: creative-25`, `domain: craft`, three tags and images dropped into a folder beside it. (That example is illustrative; no such essay exists yet.)

The honest time budget: two minutes covers the frontmatter and the push. The body takes as long as the writing takes.

## F4. Runtime architecture: scroll and pointer drive WebGL with no React re-renders

```text
  writers (imperative)                 bridge                          readers
  ─────────────────────                ──────                          ───────
  ScrollTrigger onUpdate ─┐      ┌─ live: plain mutable object ─────▶  WebGL scene, every frame
  pointer handlers ───────┼────▶ │    progress, camera target, focus,   (damps toward targets)
  hero pill hover/focus ──┘      │    hover, lens weights, pointer
                                 │    no subscribers, never read in render
  mode switch, theme,            │
  inspector selection ─────────▶ └─ ui: zustand vanilla store ────────▶ React components
                                      mode, theme, selected node         (re-render only on these)
```

The rules that make it hold, each from Opus's review:

- **Two bridges, not one.** Continuous values go in a plain object with no subscribers. Pushing sixty updates a second through a store would run every selector every frame. Only discrete, rare values (mode, theme, selected node) use the store.
- **One clock.** The canvas runs with `frameloop="never"`, and GSAP's ticker calls React Three Fiber's `advance()` only when the bridge has changed or damping has not settled. This removes the one-frame lag between scroll and render, avoids two animation loops, and means an idle page uses no GPU at all.
- **Clamp the time step** after idle periods, or the first frame back jumps.
- **Never read the mutable bridge during render.** With the React Compiler on, such reads are memoised and go stale. Reads belong in the frame callback, GSAP callbacks and event handlers.
- **The canvas lives in the root layout, behind a client-only gate.** `next/dynamic` with `ssr: false` is not allowed in a server component, and the root layout is one. A small client component renders nothing on the server and on first paint, then, after load and idle, checks viewport width, reduced-motion preference and whether a real GPU context is available, and only then imports the 3D chunk.
- **The canvas takes no pointer events.** It sits behind the text. Picking is a nearest-projected-node search on the CPU, which at 120 nodes is trivial and needs no raycasting.
- **One projection, shared.** Node screen positions are computed once per frame into a shared array. Labels, picking and the Flip targets all read from it, so they cannot disagree by a pixel. The projection function is plain JavaScript in a shared module, so the Flip can compute targets even before the 3D chunk has loaded.
- **Shaders are template strings**, because Turbopack has no built-in raw import for `.glsl` files.
- **Edges are instanced quads, nodes are instanced quads with a signed-distance circle.** WebGL ignores line width, and point sprites are capped as low as 64 px on some drivers.
- **Context loss is handled:** rebuild buffers on restore; after a second loss, fall back to the static SVG.

**GSAP in the App Router:** plugins registered once in a client module; every animation inside `useGSAP` with a scope, so Strict Mode's double mount is safe; pinned sections wrap a stable element React never re-parents; `ScrollTrigger.refresh()` after fonts load and one frame after each route's setup; no view transitions on routes with pins.

**The Flip, which is the riskiest piece:** React owns the DOM, so the order is capture state, then change React state, then `Flip.from` in a layout effect after commit, with the cards memoised under stable keys. The mode is `?view=map` on the same route, pushed with the History API, because a cross-route Flip would unmount the source mid-flight. Reading the search parameter on a static page needs a Suspense boundary.

## F5. The dual-layer case study

```text
 LAYER 1  above the fold, readable in 15 seconds
 ┌──────────────────────────────────────────────────────────────────────────────────────┐
 │ Risk & Markets / 2026 / Frankfurt                                    shipped         │
 │ Aegis                                                                                │
 │ Honest error bars for portfolio risk.                        <- thesis, one sentence │
 │                                                                                      │
 │ 0.93%            98.8%            −13.6%           1,722                             │
 │ 99% VaR breaches Basel green days worst fall       unseen days   <- live, tabular    │
 │ target 1%        vs 56.7%         from −30.2%      as of 13 Nov                      │
 │                                                                                      │
 │ [ scrubbable VaR band, real series ]        Live study   Repository   Model card     │
 │ Python  conformal prediction  GARCH  Astro  Svelte                                   │
 └──────────────────────────────────────────────────────────────────────────────────────┘
 LAYER 2  the document, 68ch with sidenotes
   Problem  ·  Architecture (diagram)  ·  Method (KaTeX, figures)  ·
   Trade-offs and what did not work  ·  Connected nodes (a local graph of this node's edges)
```

Layer 1 is generated entirely from frontmatter, so it is consistent on every page and costs nothing to write. Layer 2 is the MDX body. "What did not work" is a required heading for flagships: it is the section that makes the Aegis study credible, and it should be the house style.

## F6. Performance, accessibility and phones

### Budget

Estimates in gzip kB from Opus's review. They are estimates, to be replaced by measurements in spike 3.

| Item | gzip kB | Loads |
|---|---|---|
| Next 16 + React 19 baseline | 95 to 110 | Every route |
| GSAP core, ScrollTrigger, Flip, SplitText | about 58 | Home; Flip and SplitText only where used |
| three (minimal) + React Three Fiber + bridge | 200 to 220 | Lazy, wide screens only, after idle |
| cmdk + search index | 15 to 27 | When the palette first opens |
| KaTeX CSS and fonts | 47 to 97 | Article routes that contain math |

Home-route first load: about 160 to 170 kB.

| Target from the brief | Verdict |
|---|---|
| LCP under 2.0 s | Achievable in field data on a static CDN |
| CLS under 0.05 | Achievable, with `next/font` fallback metrics and pinned sections below the fold |
| INP under 100 ms | Achievable; the mode switch is the one interaction to watch |
| FCP under 1.2 s | Realistic as a field target; **marginal under Lighthouse's throttled mobile lab profile**. I would rather tell you this now than miss it later |

The three largest risks to these numbers: a hero animation that hides or re-times the LCP text (so the hero never starts at opacity 0 and SplitText runs after paint); layout shift from font swap and pin spacers; and the cost of the first mode switch (so shaders are compiled during idle time).

### Accessibility

- **Reduced motion.** With `prefers-reduced-motion`, the 3D chunk is never requested, the ambient field is a still image, pinned sections become stacked panels, and the mode switch is an instant crossfade. Every piece of content remains.
- **Keyboard and screen-reader parity for the graph.** Every node has a real link in an ordered, visually hidden list over the canvas: Tab moves through clusters, arrow keys follow edges, Enter opens. The command palette reaches every node by name. `/index` presents the same data as a sortable, filterable table. The graph is never the only route to anything.
- **Contrast.** All text colours in the chosen palette are computed to clear WCAG 2.1 AA on both canvas and surface (Section D). Focus rings are 2 px ink with a 2 px offset.

### Phones (under 768 px, or any device that fails the GPU check)

- The 3D chunk is never downloaded.
- The graph is a **static SVG projection generated at build time**, with zero JavaScript, plus the touch-native cluster explorer from the Layout 2 wireframe, loaded on first interaction.
- This departs from the brief's "lightweight 2D ambient canvas" on Opus's advice: a continuously animating canvas costs battery and responsiveness on exactly the devices the fallback exists to protect. If you want movement, a CSS-only drift on the SVG costs nothing.

## F7. Risk register: five half-day spikes before the build

Ordered by risk. Each is a throwaway prototype with a pass condition.

| # | Risk | Spike | Pass when |
|---|---|---|---|
| 1 | Flip handoff between DOM cards and WebGL nodes | Ten cards, an orthographic canvas, the shared projection function, `?view=map` with back and forward | Position error under 1 px at device pixel ratios 1 and 2, mid-scroll |
| 2 | Pinned ScrollTrigger sections with App Router navigation | Two routes, one pin, Strict Mode and React Compiler on; navigate 20 times, resize, delay fonts | No orphan pin spacers, stable trigger count, correct scroll restoration |
| 3 | JavaScript and paint budget | Bare Next 16 + GSAP + the real hero text; Lighthouse mobile and a mid-range Android profile | Numbers recorded; decides whether the FCP target stands and settles Next versus Astro for good |
| 4 | Persistent canvas lifecycle | Canvas in the layout; navigate 50 times; force a context loss | One WebGL context, flat memory, clean recovery, zero GPU use when idle |
| 5 | Content pipeline under Turbopack | content-collections + the graph script; add a file in dev; build on Vercel | Page, search entry and node appear without a restart; the build step runs; TypeScript major settled |

Spike 1 decides whether the signature interaction is feasible as designed. If it fails, the fallback is a crossfade between Read and Map with the cards scaling toward the centre, which is less magical and entirely safe.

---

# Section G: Decision questionnaire

Reply in one message. "All defaults" accepts every recommendation in bold; otherwise list only what you want changed, for example `1: 3, 6: swap the fourth figure, 10: add 7`. Items 14a to 14k are facts only you have, and I need those answered either way.

## Design decisions

| # | Decision | Options | My default |
|---|---|---|---|
| 1 | Aesthetic direction | 1 Contour Monograph · 2 Night-Desk Observatory · 3 Daylight Atelier | **1** |
| 2 | Theme on first visit | Light always · Follow the visitor's system setting | **Light always**, with the dark theme one toggle away. The sheet is the identity |
| 3 | Layout | 1 Split-canvas · 2 Dual-mode Flip · 3 Monograph with portals · Hybrid | **Hybrid: Layout 2, with the flagship-instruments band and the four-city band from Layout 3 in Read mode** |
| 4 | Title system | A Role rotator · B Graph-linked sentence · C 75/25 dial · D Coordinate strip | **B as headline, D as one line above it.** C survives as a lens control; A is dropped |
| 5 | Hero and manifesto voice | 1 Candid · 2 Scannable · 3 Monograph · Remix | **Remix: hook 1, proof 2, closer 1.** Voice 3 opens the map and `/about`; Voice 2's arcs become the timeline |
| 6 | The four hero figures | Any four verified figures | **0.93% · 98.8% · −13.6% · ~200k events a day.** The first three are stable across Aegis snapshots |
| 7 | Beliefs | Wording as drafted, or your edits. Placement 1 Marginalia · 2 Graph anchors · 3 Pinned cards | **Wording as drafted; placements 1 and 2** |
| 8 | Taxonomy | Domain-based · Medium-based · Hybrid | **Hybrid:** nav is Work, Research, Writing, Garden; lenses are domain, city and 75/25 |
| 9 | Domain names | Keep `quant / ai-systems / research / design-craft` · Rename to `risk / systems / ideas / craft` | **Rename.** "Research" is already a folder |
| 10 | Knickknacks at launch | 1 Palette · 2 Live telemetry · 3 Shock test · 4 Marginalia · 5 Now bar · 6 City ribbon · 7 Studio · 8 Print CV · 9 Colophon | **1, 2 (Aegis only), 3, 4, 5, 6.** The rest in a second release |
| 11 | The four flagships | Any four | **Aegis, Apex-Arena, Naval telemetry, Energy finance.** Say if Apex-Arena is not ready to be shown |

## Engineering decisions

| # | Decision | My default |
|---|---|---|
| 12 | Accept the stack as specified in Section F: Next.js 16 static, content-collections with Zod 4, a 2.5D orthographic graph, native scroll with no Lenis, Aceternity as a pattern reference with no `motion` dependency, a static SVG graph on phones | **Accept all six.** Name any you want to reopen |
| 13 | At build kickoff, link the eight official GSAP skills into this project's `.claude/skills/`, and create the project's `CLAUDE.md`, `PRODUCT.md` and `DESIGN.md` | **Yes.** Nothing outside this project folder is modified |
| 15 | Run the five half-day spikes from Section F7 before the full build | **Yes.** Spike 1 decides whether the Read ⇄ Map Flip ships as designed |

## Facts only you can supply

| # | Question | Why I need it |
|---|---|---|
| 14a | What are you looking for next, and from when? (Internship or full-time; quant research, risk, something else; start date) | It sets the hero's call to action and the order of the flagships |
| 14b | Your LinkedIn headline and About text, pasted | LinkedIn blocked the automated read, and the hero has to match what a recruiter just saw |
| 14c | The NYU research role: which lab name is right, and which 25% claim? (Section B4, row 2) | Two sources disagree |
| 14d | The capstone: may I describe it as the design document does (TD3 reinforcement learning for navigation, a team of four, simulated), and drop "RLHF"? (row 3) | The current wording is not supported by the artifact |
| 14e | Edge 2 Systems: which description is accurate, and what may be said publicly about Navy work? (row 4) | Defence work needs your explicit boundary |
| 14f | StartAD, TCS and the 2020 policy internship: your rulings on rows 5 to 7, and whether any of the `Dev`-draft items in row 8 are real | I have excluded every unverified claim until you confirm it |
| 14g | The Klima Tag deck and the Stuttgart whitepaper: can either be linked or excerpted, and what is the whitepaper's status? | They are the evidence for a flagship that has no public artifact |
| 14h | The Python order book and the options-pricing analytics: will you publish repositories, or should they fold into the Apex-Arena story? | Both are currently claims with no link |
| 14i | Creative material: can you supply 10 to 20 photographs and 2 to 3 tracks, and by when? | The studio corner cannot be designed around nothing |
| 14j | A current CV as a PDF | None exists locally, and it is the recruiter's most-used link |
| 14k | The contact email for the site | The old site uses an NYU address and the draft uses a Frankfurt School student address |

## What happens after you reply

1. I write `PRODUCT.md` and `DESIGN.md` from your choices: tokens, type scale, motion tokens, component rules, voice rules. That pair is the contract for everything after.
2. Opus runs the five spikes; Sonnet records the measurements. I report what passed and adjust the design only where a spike forces it.
3. Build, divided as your brief specifies. I take tokens, the hero, the contour shader, the graph's visual language, the Flip choreography and all final copy. Opus takes the Next.js application, the content pipeline and graph compiler, the WebGL engine, the widgets and every page. Sonnet takes type checks, linting, builds, link and asset audits, Lighthouse and WCAG verification, and git hygiene.

Nothing has been scaffolded. The only file added to this folder is this deck.
