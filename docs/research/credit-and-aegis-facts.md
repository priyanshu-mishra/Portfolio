# Facts brief: agentic-credit-platform ("Aegis: credit") and aegis (VaR risk study)

Collected 2026-12-14 with `gh` and curl from the public repos. Quotes are as written in the source; the source file is in brackets. "UNCERTAIN" marks anything I could not confirm.

## 1. Aegis: credit (priyanshu-mishra/agentic-credit-platform)

### 1.1 What it is (README.md)
- Tagline: "Can an AI multi-agent system write an institutional credit memo without inventing a single financial number?" [README.md]
- Two layers: deterministic Python `Decimal` arithmetic, and a LangGraph + Gemini multi-agent runtime. Every ratio carries a content-addressed SHA-256 `calculation_id` linked to its XBRL `evidence_id`. Missing data stays `null` (`n/a`), "never coerced to zero". [README.md]
- Issuers with real SEC EDGAR / ESEF XBRL data: UPS, VOD, CMCSA. [README.md]
- LangGraph stages: Planner, parallel analysts (one lane per issuer via `Send`), synthesizer, "9-check deterministic verifier" with up to 2 repair cycles, then an exact-revision SHA-256 human approval gate. [README.md]
- Analyst tool policy: role allowlist, `extra="forbid"` schemas, injected `as_of`, "hard cap of 4 tool calls per turn". [README.md]
- Approval API: `POST /v1/runs/{run_id}/approvals` needs `Idempotency-Key` and the exact `revision_hash`; a stale revision returns `409 Conflict`. [README.md]
- Gemini harness models named: `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-4-hydrogen`. Failover is off by default (`AEGIS_MODEL_FAILOVER=off`). With `disclosed`, a 429/503 trips a "30-second per-model cooldown circuit breaker". [README.md]
- Offline replay: calls are keyed by canonical request SHA-256 in `data/model-fixtures/demo-flash-lite.json`. [README.md]

### 1.2 Design decisions and reasons (ADRs). All four are "Status: Accepted, 2026-12-08 (owner confirmed text)."
- ADR-001-modular-monolith.md: one Python package `aegis` run as an API process plus a worker, on one PostgreSQL database. Reason given: "single-owner portfolio project with no measured scale requirement"; Postgres is the single state authority; no Redis, Kafka, Kubernetes or microservices "until a measured need is recorded in a new ADR".
- ADR-001: `analytics` and `contracts` never import model, agent, orchestration or API code. Enforced by an AST test (`tests/unit/test_layering.py`), "not by convention".
- ADR-001: Python owns financial calculation, authorization, evidence, execution and persistence; TypeScript owns presentation.
- ADR-002-frontend-runtime-boundary.md: the UI "must never compute financial numbers, hold model credentials, or execute model-generated code". Next.js calls FastAPI server-side; the browser holds no credentials.
- ADR-002: transport is REST plus SSE with the envelope `{schema_version, run_id, seq, type, ts, payload}`; the client dedupes by `seq` and reconnects with `Last-Event-ID`.
- ADR-002: fixture mode and synthetic data are "always visible as text labels, not color alone". The Playwright smoke test fails on any non-localhost request. A second test points the build at a closed port and asserts "MODE UNKNOWN" and "SYNTHETIC DATA (UNVERIFIED)", "never a fabricated status".
- ADR-002: chat primitives (assistant-ui vs plain React) were "not chosen in M0".
- ADR-003-postgres-before-parquet.md: facts, evidence and calculations go in PostgreSQL before Parquet/DuckDB. Reasons: exact `NUMERIC`, immutability, content-addressed keys, one migration owner (Alembic), M1 is "a few tens of thousands of facts".
- ADR-003: row triggers forbid UPDATE/DELETE on every table except `issuer`. Corrections are new rows. Raw SEC bytes are stored as content-addressed gzip, with the sha256 covering "the *uncompressed* bytes exactly as served". Parquet comes only "if measured load or query time" needs it.
- ADR-003 verification: a 34-digit value survives the round trip (`test_metrics_drilldown.py`).
- ADR-004-multi-jurisdiction-scope.md: scope widened from US-only to UK/Germany at the owner's request. Reason: Germany has "no free structured, redistributable feed until ESAP (public from July 2027)"; EU ESEF is annual only; "Issuer IR spreadsheets are issuer copyright".
- ADR-004: "Eight quarters" became "eight periods at native frequency". Cross-issuer comparison only on comparable periods (FY or LTM).
- ADR-004: every debt metric carries a lease basis (`finance_leases_only` for US GAAP; IFRS 16 stays `unverified` until checked). Amounts are never converted or combined across currencies in M1.

### 1.3 Engineering problems and fixes (PROGRESS.md unless noted)
- DB password tail leaked in the live-mode validation error. Reproduced, then fixed with `hide_input_in_errors` and a field validator; the test checks every 4-character fragment. [M0]
- `/readyz` could hang on a stalled peer. Fixed with NullPool, statement_timeout, tcp_user_timeout and keepalives; a silent loopback server gets 503 in about 2 s. [M0]
- The layering scanner missed relative imports and `from aegis import x`. Fixed. [M0]
- Bug found by the known-answer fixtures: for UPS, `DepreciationDepletionAndAmortization` holds a flat 2,300m that is not the cash-flow D&A line (2,930m / 2,774m, tagged `DepreciationAndAmortization`). Fixed with an issuer override. "UPS Q3 FY2026 gross leverage corrected from 2.74x to 2.50x. Synthetic tests could not have caught this." [M1]
- Known answers: "UPS FY2025 and Q3 FY2026, VOD FY2025 and H1 FY2026: all 24 metrics and 32 inputs match". Fixtures were read from EDGAR rendered statements; `reviewed_by: pending-owner`, later owner-reviewed. [M1]
- Vodafone lease basis verified from 20-F note 21: lease liabilities are within borrowings (8,480m + 2,346m at 31 March 2025). Override `lease_basis: all_leases`. Caveat: D&A inputs for Vodafone are XBRL tag values, not cross-checked against a printed line. [M1]
- Vodafone finding: FY2025 operating loss of EUR 411m (impairment-driven) gives negative interest coverage. Owner chose "reported EBITDA" (EBIT + D&A as tagged, no impairment add-backs). Adjusted EBITDA is left as a candidate for `credit-metrics/2`. [M1]
- 601 Vodafone facts rejected as `acceptance_unknown`, all from one 2018 20-F (0001104659-18-039071) absent from SEC submissions history; excluded "(fail closed)". [M1]
- Independent Opus review (no shared context) found "no temporal leakage in metric values: 60 cutoffs on real UPS + VOD gave identical outputs with all facts vs pre-filtered facts". Seven confirmed findings were fixed with regression tests in `tests/unit/test_review_regressions.py`. Examples: calculation id omitted warnings/lease basis/mapping; coverage counts leaked post-cutoff fact totals; an ambiguous fact silently fell back to a nearby fact within the 7-day tolerance (now blocks as `ambiguous_fact`); LTM could mix a recast prior-year comparative with an unrecast prior FY (now `inconsistent_basis`, which made VOD H1 FY2024 and H1 FY2023 LTM metrics null); February fiscal year-ends broke in alternate years; LTM additions ran at caller precision (now 34). [M1]
- M2a review fixes: ESEF re-extraction with a different publication time could leak data early; annual issuers were always flagged stale (now 400 days); coverage labelled ESEF issuers with no data as `sec`. [M2a]
- Demo slice: live run (UPS, VOD, CMCSA, as_of 2026-11-30) passed verification on the first cycle with 48 claims; "8 model calls, 43,156 tokens, ~145 s". Later runs hit the free-tier quota of "20 requests/model/day". "7 live calls recorded, then replayed offline call for call." [Demo slice]
- Phase 0 integrity remediation (PROGRESS.md; docs/handoff/gemini-log.md): benchmarks seeded as `PLACEHOLDER SIMULATION` (`simulated=True`); unknown tickers return HTTP 422 instead of hash-derived metrics; `?? 0` coercions removed (missing is never zero); USD and EUR portfolio totals split; RAG chunks with `score <= 0` dropped; non-persisted SEC fetches relabelled `status="previewed"`.
- Commit message b9caa47 reads "Fix Gemini 400 turn bug, anti-slop institutional redesign, and Multi-Agent Harness Studio GUI". The commit body has no detail on the bug; the cause is UNKNOWN from the sources I read.

### 1.4 Test counts, exactly as written
- README.md: "305 Python unit tests + 59 PostgreSQL integration tests (364 total pytest cases) + 10/10 Playwright E2E browser tests passing".
- PROGRESS.md at M0: pytest "37 passed"; M1: "158 passed (133 offline incl. known answers, 25 Postgres)"; M2a: "257 passed"; demo slice: "327 passed", Playwright "13 passed"; Phase 0: "301 passed (59 db tests deselected)", Playwright "10 passed". These counts differ between entries; I did not reconcile them.
- acceptance.json: 62 entries; `passed: true` on 24 (M0-01..09, M1-01..09, M2A-01, M2A-03, M2A-06, DEMO-01, DEMO-02, DEMO-04), `false` on 38. The original P0/P1 entries (DATA, FIN, RAG, RUN, SAFE, UI, EVAL, API, OPS) are all false.

### 1.5 Explicitly not done (README.md "Known limitations", PROGRESS.md, acceptance.json)
- "`VZ` and `FDX` ... currently have 0/8 complete periods due to unmapped XBRL concept variants." "`ATT`, `DHL`, and `DTE` raw filings are not yet ingested." [README.md]
- Benchmarks on `/harness` are `PLACEHOLDER SIMULATION` (`simulated=true`) "until live paired graph runs are wired". [README.md]
- `/portfolio` uses a 12-bond `[SYNTHETIC PORTFOLIO]` book. `/rag` is in-memory with 3 `[SYNTHETIC SAMPLE]` notes; "persistent `pgvector` indexing is planned". [README.md]
- `/issuers` discovery returns `status="previewed"` and does not persist issuers. [README.md]
- Auth: single reviewer `reviewer="owner"`, no RBAC/SSO. Model prices in `configs/models.yaml` are `null`. RPM pacing locks are process-local. [README.md]
- DEMO-03 (kill -9 a worker mid-run and resume from the checkpoint) is `passed: false`. DEMO-05 (live recording and offline replay) and DEMO-06 (review findings fixed) are `false`. [acceptance.json, PROGRESS.md]
- Open review items (PROGRESS.md): comparison direction not verified; budget deadline and failed calls not restart-safe; lease-basis disclosure per claim; recording and pacing locks per process only.
- M2a: M2A-02, 04, 05, 07, 08 are `false` (SEC ingest of the new issuers, annual and May-year-end calendars, known answers for all issuers, load timings, independent review).
- docs/HARNESS.md specifies an evaluation protocol (variants A to E, "Start 50 cases", Inspect AI, paired bootstrap) and a fault matrix. EVAL-01..03 are `false` in acceptance.json, so it is a specification and not a result.
- docs/ARCHITECTURE.md describes Parquet/DuckDB, Phoenix, QuantLib and pgvector retrieval; ADR-003 defers Parquet; README says pgvector is planned.
- PROGRESS.md carries "No commits yet" in the M0 entry, which was later superseded by commit ab7aeba. The repo was kept private at M0 because `docs/CONTEXT.md` named the target employer; the repo is now public (UNCERTAIN whether that file was scrubbed).

### 1.6 Timeline (GitHub API commits, UTC)
- First commit: 2026-12-08T00:43:19Z (ab7aeba "M0 foundation: FastAPI health/readiness, Next.js shell, Postgres, CI").
- Last commit: 2026-12-09T15:23:04Z (a9176b9, merge).
- Number of commits: 38 (page count with `per_page=1`). 15 of them are merge commits.
- Milestones by commit: M0 2026-12-08 00:43 to 00:46; M1 `6c2fb7f` 2026-12-08 20:02, PR #1 merged 20:09; M2a `4643521` 2026-12-09 02:59, PR #2 merged 03:09; demo slice `f958016` 2026-12-09 03:23; the rest of 2026-12-09 is UI and docs work (3D landing, harness studio, portfolio engine, GitHub Pages site).
- Elapsed from first to last commit: about 39 hours.
- Division of work stated in PROGRESS.md: "Sonnet subagents wrote the SEC client/raw store/ingest (A), schema/repository/loader (B) and API routes (C); Opus wrote normalizer, periods, metrics, pipeline, CLI and the synthetic edge-case tests." UI ownership moved to Gemini on 2026-12-09 (`docs/handoff/GEMINI_UI.md`).

## 2. Aegis (risk): priyanshu-mishra/aegis

### 2.1 Repo facts
- Site: https://priyanshu-mishra.github.io/aegis/ (GitHub Pages enabled).
- 27 commits. First 2026-11-02T11:46:39Z; last 2026-11-04T04:47:27Z (c9fb00f). The dates are as returned by the GitHub API.
- Data on the site carries `meta.json` `git_sha: c9fb00f` and `exported: 2026-12-12T11:58:07+00:00`, which is after the last commit date. README badge: "live study updated nightly". The site is refreshed by a nightly job (`.github/workflows/site.yml`); I did not read that workflow.
- Portfolio: equal-weight SPY, TLT, GLD, USO (meta.json `tickers`; README "Data"). Data source `yfinance`.

### 2.2 Multi-year VaR series: it exists
- URL: https://priyanshu-mishra.github.io/aegis/data/var.json (HTTP 200, `access-control-allow-origin: *`, `last-modified` Sat, 12 Dec 2026 11:59:34 GMT).
- Size: 381,325 bytes uncompressed; 55,954 bytes gzip-encoded (measured with `Accept-Encoding: gzip`).
- Structure: top-level keys `"0.05"` and `"0.01"` (tail probability). Each holds `dates` (array, ISO "YYYY-MM-DD") and `series` (object of arrays).
- Rows: 1,741 per level, no nulls. Dates 2020-01-02 to 2026-12-04. Rows per year: 2020: 253, 2021: 252, 2022: 251, 2023: 250, 2024: 252, 2025: 250, 2026: 233. Years covered: 2020 to 2026. `meta.json` splits: train 2010-02-04 to 2017-12-21, cal 2018-01-02 to 2019-12-23, test 2020-01-02 to 2026-12-04.
- Fields in `series`:
  - `r_next`: next-day portfolio return (fraction, e.g. 0.0124); the exact alignment with `dates` is UNCERTAIN, inferred from the field name.
  - VaR per method (negative fractions): `split_var`, `rolling_var`, `aci_var`, `dtaci_var`, `gaussian_var`, `hist_var`, `garch_var`, `gjr_var`, `fhs_var`.
  - Breach flags (0/1): the same names with the suffix `_breach`.
- Breach counts from my own tally of the live file (1,741 days). Not repo-reported figures; they differ from the README figures because the data now run to 2026-12-04:
  - 99% level (count): split 14, rolling 17, aci 17, dtaci 19, gaussian 34, hist 29, garch 24, gjr 23, fhs 19.
  - 99% rate: gaussian 1.95%, aci 0.98%, hist 1.67%, fhs 1.09%.
  - 95% level (count): split 100, rolling 91, aci 89, dtaci 84, gaussian 90, hist 104, garch 104, gjr 104, fhs 96.
  - ACI 99% breaches by year: 2020: 4, 2021: 2, 2022: 1, 2023: 1, 2024: 3, 2025: 2, 2026: 4. Gaussian: 2020: 9, 2021: 7, 2022: 5, 2023: 3, 2024: 4, 2025: 2, 2026: 4.
  - Worst `r_next`: -0.0786 on row date 2020-03-06.
  - UNCERTAIN: re-deriving flags as `r_next < var` did not match the stored flags on all rows (likely rounding to 4 decimals or a date alignment offset). Use the stored flags.
- Other files at https://priyanshu-mishra.github.io/aegis/data/ (sizes in bytes): `var_long.json` 158,365 (10-day, 99%; 1,736 rows, 2020-01-02 to 2026-11-27; fields `r_fwd_long`, `split`, `rolling`, `aci`, `dtaci`, `gaussian`, `hist`, `garch`, `gjr`, `fhs`); `basel.json` 220,096 (1,491 rows, 2020-12-29 to 2026-12-04; per method `<m>_exceptions`, `<m>_multiplier`, `<m>_capital`); `es.json` 283,078 (1,741 rows; `<m>_var` and `<m>_es`); `metrics.json` 13,853; `prices.json` 34,973; `meta.json` 1,176. Others in the repo: ablation_*, aci_alpha, benchmark, calibration, contrib, extensions, golden, lexicon, news, sensitivity_default, slm_accuracy(_v2), status, strategies, uncertainty, vol.
- Basel traffic-light counts from my tally of `basel.json` (share of days with 4 or fewer exceptions; max exceptions): aci 98.9% (5), gaussian 57.3% (9), hist 66.2% (12), fhs 97.0% (6), split 97.6% (5), rolling 94.6% (6), dtaci 96.4% (6), garch 77.7% (8), gjr 91.1% (7). ACI multipliers in the file: 3.0 and 3.4.

### 2.3 Methodology facts for a VaR-checking essay (as reported by the repo)
- Definitions (README): "A *breach* is a day it did [exceed]." Kupiec "tests whether the breach *rate* is right; Christoffersen tests whether breaches *cluster*." (docs/MODEL_CARD.md: "p below 0.05 rejects".)
- Test window in README: "1,712 trading days the model never saw (January 2020 to October 2026)". The MODEL_CARD Basel columns say "trailing 250-day window from 1,462 scored days". The live JSON has 1,741 and 1,491 rows. The README and MODEL_CARD were generated at an earlier export (MODEL_CARD monitoring table is dated 2026-10-23). UNCERTAIN which export each README figure corresponds to.
- Basel traffic light (README): "99% VaR breaches over the last 250 days: 0-4 green, 5-9 yellow, 10+ red". Conformal models were green on "94-99% of days, against 56% for the bell-curve RiskMetrics model. Historical simulation reached red."
- Capital: "max(10-day VaR, multiplier x 60-day average) as a share of portfolio value". 10-day breaches use non-overlapping windows; MODEL_CARD: "The 10-day regulatory test has only 171 non-overlapping windows."
- README one-day VaR table (breach rate, Kupiec, Christoffersen); 95% | 99%:
  - Split conformal: 5.49% pass fail | 0.82% pass pass
  - Rolling conformal: 5.02% pass fail | 0.99% pass pass
  - ACI: 4.91% pass pass | 0.93% pass fail
  - DtACI: 4.61% pass fail | 1.05% pass fail
  - Gaussian EWMA (RiskMetrics): 4.96% pass fail | 1.93% fail pass
  - Historical simulation (250 days): 5.78% pass fail | 1.69% fail fail
  - GARCH(1,1)-t: 5.72% pass fail | 1.40% pass fail
  - GJR-GARCH-t: 5.78% pass fail | 1.34% pass fail
  - FHS: 5.26% pass fail | 1.05% pass pass
- README on the pattern: "At 95% almost every method fails on clustering"; "No single method passes everything".
- MODEL_CARD section 5 p-values at 99%: ACI Kupiec p 0.783, Christoffersen p 0.008; RiskMetrics Kupiec p "<0.001", Christoffersen 0.160; split conformal 0.434 / 0.102; FHS 0.832 / 0.182. Basel green share: ACI 98.8%, RiskMetrics 56.4%, split 97.5%, FHS 96.9%. Mean capital: ACI 30.6%, RiskMetrics 18.0%, split 21.8%, FHS 19.3%. Max exceptions (README): ACI 5, RiskMetrics 9, historical simulation 12.
- ES: Acerbi-Szekely Z2 at 97.5%: ACI +0.00, RiskMetrics -0.44, historical simulation -0.54, FHS -0.06. "Z2 near 0 means Expected Shortfall ... was right; negative means real tail losses were larger than forecast."
- 10-day 99% VaR breaches: 0.58% (pass) for most methods; RiskMetrics 1.17% (pass); historical simulation 3.51% (fail).
- Block-bootstrap intervals (21-day blocks, 2,000 draws, paired): 99% breach rate, ACI minus RiskMetrics -1.0 points (-1.5 to -0.5) "established"; ACI minus FHS -0.1 (-0.4 to +0.2) "not established"; 95% breach rate ACI minus RiskMetrics -0.1 (-0.6 to +0.4) "not established"; ACI minus FHS -0.4 (-1.1 to +0.3) "not established". [MODEL_CARD section 5]
- Limitations the repo states: 99% ACI breaches cluster (Christoffersen p 0.008); calibration costs capital (30.6% vs 18.0%); FHS is as well calibrated at lower capital; "One four-asset portfolio, one test period with one crash, free data, flat 5 bp trading costs."
- Bugs the author reports in his own pipeline (README, MODEL_CARD section 7): "Metrics silently dropped infinite-VaR days, flattering the breach rate; they now count as days and are reported separately." ACI's working level at 99% could reach zero after a run of misses, giving infinite VaR "for years", fixed by a floor. DtACI under-covered with delayed feedback. The SLM schema invited sign errors (sign agreement 72% to 100%).
- Verification statement (README): "Kupiec, Christoffersen, ES, Z2, the Basel table and the capital formula are checked against hand calculations, numerical integration or simulation." There is also a look-ahead test: perturbing prices after day t must leave every interval and VaR dated on or before t unchanged.
- Monitoring (MODEL_CARD section 8, values on 2026-10-23): trailing 250-day 99% exceptions "5 or more (yellow zone)" trigger, value 3; Kupiec p trigger below 0.05, value 0.758. Over the test period the Basel trigger would have fired on 1.2% of days (in 2025).
- README headline numbers: 95.0% coverage (textbook 93.3%); 94.5% in 2020 (textbook 88.9%); 0.93% 99% breach rate (RiskMetrics 1.93%); worst fall -30.2% to -13.6%; Sharpe 0.75 to 0.97.
- Discrepancy: README says 2020 textbook coverage 88.9% (split conformal); MODEL_CARD shows 89.7% for Gaussian EWMA and 88.9% for split conformal. The "textbook" label in the README refers to split conformal, and "industry-standard" to Gaussian EWMA.
