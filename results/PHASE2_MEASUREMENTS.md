# Phase 2 Measured Climb (3 Runs per Cell)

Model: `gemini-3.5-flash-lite` · Pins: `agents-cli==1.16.0`, `google-adk==2.15.1`

## `train8.json` (8 cases × 3 runs = 24 case executions per stage)

| Stage | Mean kept / 8 | Runs (`r1, r2, r3`) | Spread | `pass@3` | `pass^3` | Calls/case | Sec/case | Dropped |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| `day_one` | **0.00 / 8** | 0, 0, 0 | 0 | 0% | 0% | 2.0 | 1.5 s | 0 |
| `cycle1_profile` | **3.67 / 8** | 4, 4, 3 | 1 | 62% | 25% | 3.7 | 2.8 s | 0 |
| `cycle2_details_and_filters` | **5.67 / 8** | 6, 6, 5 | 1 | 75% | 62% | 4.1 | 3.2 s | 0 |
| `cycle3_gift_history` | **8.00 / 8** | 8, 8, 8 | 0 | 100% | 100% | 5.1 | 2.6 s | 0 |

## `holdout8.json` (8 cases × 3 runs = 24 case executions per stage)

| Stage | Mean kept / 8 | Runs (`r1, r2, r3`) | Spread | `pass@3` | `pass^3` | Calls/case | Sec/case | Dropped |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| `day_one` | **1.00 / 8** | 1, 1, 1 | 0 | 12% | 12% | 2.1 | 1.6 s | 0 |
| `cycle1_profile` | **5.33 / 8** | 5, 6, 5 | 1 | 75% | 62% | 3.3 | 2.6 s | 0 |
| `cycle2_details_and_filters` | **6.00 / 8** | 6, 6, 6 | 0 | 75% | 75% | 4.0 | 3.2 s | 0 |
| `cycle3_gift_history` | **8.00 / 8** | 8, 8, 8 | 0 | 100% | 100% | 5.2 | 2.7 s | 0 |

