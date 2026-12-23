# Ledger: the history of one number

Checked 23 December 2026 against the text of each file. "Holton" is a secondary history; its 4:15 account rests on Guldimann (2000) and correspondence with him, neither of which I opened.

Sources: H https://econwpa.ub.uni-muenchen.de/econ-wp/mhet/papers/0207/0207001.pdf · RM https://hpirotte.ulb.be/library/PROVIDERS,%20REPORTS%20&%20TECHNIQUES/RiskMetrics/RiskMetrics%20before%202006/RiskMetrics_-_Technical_Document.PDF · AM https://www.bis.org/publications/199601-standards-amendment-capital-accord-incorporate-market-risks.pdf · BT https://www.bis.org/publications/199601-standards-supervisory-framework-use-backtesting-conjunction-internal-models-approach-market-risk-capital.pdf · C1 https://www.bis.org/publications/201205-consultation-fundamental-review-trading-book.pdf · C2 https://www.bis.org/publications/201310-consultation-fundamental-review-trading-book.pdf · MAR https://www.bis.org/committees/bcbs/basel-framework/MAR/standard.pdf

| Claim | Src | What the source says |
|---|---|---|
| Firm-wide VaR system, late 1980s; several hundred factors; exposures by e-mail; standard deviation from a covariance matrix; one metric one-day 95% USD, normal | H p.20 | Same; matrix updated quarterly |
| VaR limits replaced notional limits; from 1990 in a report with P&L for the 4:15 Treasury meeting; forwarded to Weatherstone with comments | H p.20 | Same |
| Weatherstone asked in 1992 to lead the G30 study; published July 1993; daily marking, VaR and stress testing; perhaps first published "value-at-risk" | H p.18–19 | Asked by Volcker that summer; "may be" the first |
| Guldimann an architect; 1993 research conference; clients asked to buy; method and data published, vendors encouraged; October 1994; free | H p.20 | Same |
| Launched October 1994 | RM preface | Same |
| 1.65 standard deviations, 5%; 5% a choice that differs between institutions | RM ch.1 | Same |
| RiskMetrics mostly described existing practice; its contribution was publicity | H p.21 | Same, in my words |
| 1993 proposal did not allow own models; banks had better ones; April 1995 allowed them; adopted January 1996 | H p.21–22; AM | Building-block measure in 1993; proprietary measures allowed 1995 |
| 99th percentile, one-tailed, ten days, square-root scaling allowed, at least a year of data; higher of previous day and 60-day average times factor of at least 3; plus 0 to 1 | AM B.4 | Same |
| "about 4.5 times", "more than 13 times" | computed | 2.326 × √10 / 1.645 = 4.47; × 3 = 13.4. Assumes normal, independent days, average equal to the day |
| Quarterly count over twelve months, about 250 days, one-day 99% | BT II | Same |
| Zones 0–4, 5–9, 10+; plus factors 0.40, 0.50, 0.65, 0.75, 0.85, 1.00; thresholds 95% and 99.99% cumulative | BT III, table 2 | Same |
| Quotation "limited in their power to distinguish..." | BT II | Exact words |
| Accurate model outside green about 1 in 9 (10.8%); 97% model inside about 1 in 8 (12.8%) | computed; BT table 1 | Matches table 1; `check.mjs` |
| Supervisors to weigh size of exceptions | BT III(e) | "another relevant piece of information" |
| 2012: VaR cannot capture tail risk; ES proposed as expected loss beyond the level | C1 | Same |
| 2013: 97.5%; "broadly similar level of risk capture"; more stable, often less sensitive to outliers | C2 annex | Same |
| Current-conditions calibration left banks short and was procyclical; Basel 2.5 added stressed VaR | C1 3.2.2, C2 | Same |
| Normal: 2.33 and 2.34; t(4): 3.75 and 3.99, 6.6% apart | computed | `figures/math.ts`, `check.mjs` |
| ES from the worst 12-month stress back to at least 2007; 10-day base scaled by liquidity horizon | MAR33.4–33.7 | Same |
| Basel standard effective 1 January 2023 | MAR chapter headers | Version effective date |
| EU: now 1 January 2027, postponed twice | [Commission, 12 June 2025](https://finance.ec.europa.eu/news/commission-proposes-postpone-one-additional-year-market-risk-prudential-requirements-under-basel-iii-2025-06-12_en) | 2025 to 2026, then 2027. The page announces a proposal; I did not open the adopted act |
| UK internal model approach 1 January 2028 | [PS1/26](https://www.bankofengland.co.uk/prudential-regulation/publication/2026/january/implementation-of-the-basel-3-1-final-rules-policy-statement) | Same (page read through a fetch tool) |
| Bank-wide backtest one-day 99% VaR; desks 97.5% and 99%; more than 12 or 30 exceptions moves the desk to the standardised approach | MAR32.5, 32.18–19 | Same |
| Expected 2.5 and 6 | computed | 250 × 0.01; 250 × 0.025 |
| Zones now green, amber, red; multiplier 1.50 to 2.00 | MAR32.9 | 1.50; 1.70 to 1.92; 2.00; qualitative add-on on top |
| ES alone not elicitable; jointly with VaR it is | [Gneiting](https://arxiv.org/abs/0912.0902), [Fissler and others](https://arxiv.org/abs/1507.00244) | Same |
