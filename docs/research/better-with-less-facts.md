# Better with Less: where each number comes from

Source: https://github.com/priyanshu-mishra/better-with-less-demo (commits dated 28 November 2026). Read on 23 December 2026. Nothing from it was run.
"Ours" means the four-person group's numbers on synthetic data. "Paper" means Ding et al. 2025. They are never mixed.

## Paper (`shared/paper_data.json`)
| Number | Field |
|---|---|
| September 2025; arXiv 2509.25803 | `meta.date` (2025-09-30), `meta.arxiv_id` |
| 100 ms budget | `meta.production_scale.latency_sla_ms` |
| 1.72M, 72.07% weighted | `table_2_speed_cost[id=prop_decoder].params_m`, `.weighted_acc` |
| Llama 3 8B fine-tuned, 72.89% | `table_2_speed_cost[id=llama3_ft]` |
| Writer beats Translator on the hard split (72% v 66%) | `table_3_proprietary[].acc_raw` |

## Ours
| Number | File and field |
|---|---|
| Parameters 11.07M, 1.72M, 1.53M, 1.46M, 0.01M, 0, 494.03M | `artifacts/results/eval_metrics.json`, `models[].params_m` |
| Hard split: 84.0, 78.0, 65.0, 26.0, 5.33, 0, 51.0, 58.33, 85.67% | same, `models[].acc_raw` |
| Weighted: 94.1 (Writer), 96.0 (Translator), 95.8 (tuned Qwen) | same, `models[].weighted_acc` |
| Median 43.8 ms (Writer), 56.2 ms (tuned Qwen) | same, `models[].infer_ms_p50`; Apple M4 Pro, batch 1 (`README.md`) |
| 300 receipts per split; about 2.5 points standard error | `README.md`; `artifacts/results/rescoring_eval.json`, `meta.rows_per_split` |
| Error bars in the figure | computed: sqrt(p(1 − p) / 300) |
| "About 290 times the size" | 494.03 / 1.72 = 287; `README.md` says 290 |
| Exact match before the snap: untuned 0%, tuned 24% | `eval_metrics.json`, `acc_raw_exact` |
| 8.7 merchants a ZIP on average, at most 21 | `rescoring_eval.json`, `meta.avg_catalog_size`, `.max_catalog_size` |
| 78.0 to 89.0% with constrained decoding | `rescoring_eval.json`, `methods[greedy_snap, greedy_trie].acc_raw` |
| Whole-name scoring: fixes 26, breaks 48; faster | `rescoring_eval.json`, `flips`, `methods[].infer_ms_p50` |
| 5,000-merchant registry; one seed (42) | `artifacts/manifest.json`, `catalog_size`, `seed` |
| 22-character cut-off, prefixes, dropped vowels, receipt codes | `ml/data/pos_noise_engine.py` |
| 99.6% of variation in two directions | `shared/precomputed_traces.json`, `embedding_space.explained_variance` (0.8269 + 0.1693); "near-collapsed" is `claude_handoff/05_V2_RESULTS.md` |
| "google boomb" to Bloomberg Terminal | `precomputed_traces.json`, preset `quiz_blmgrb`, `models[prop_decoder]` |
| SWVC: Southwest Airlines, passes gate | same, preset `quiz_swvc`, `matched_merchant_name`, `passed_gate` |
| Notebook not re-run | `README.md` |

## Not on record
Who in the group did what. The same pre-snap exact-match figure for the three small models.
