# Agent Eval Workshop: Holiday Giftshop (Hearth & Ribbon)

A brand-new hands-on lab on evaluating an agent end to end with `agents-cli eval` and ADK (`google-adk==2.15.1`).
Your personal shopping agent buys gifts for ten friends and family members from **Hearth & Ribbon**, a made-up 200-item boutique giftshop backed by SQLite FTS5. Every level tells one simple story and asks one question: **how many of the gifts get kept?**

**Status: Phase 0–3 complete (all 16 levels: 11-level 2-hour workshop route + 5 Side Quests 6–10, 3-run measured climb, prebaked GEPA & synthesized multi-turn runs, Workbench hole registry, and `verify.sh`).**

- Full 16-level map: [levels/README.md](levels/README.md)
- 3-run climb measurements (Phase 2): [results/PHASE2_MEASUREMENTS.md](results/PHASE2_MEASUREMENTS.md)
- Side Quest measurements (Phase 3): [results/phase3_sidequests.json](results/phase3_sidequests.json)
- Phase 0 toolchain & model benchmarks: [FEATURES.md](FEATURES.md)

## Quick Verify

```bash
./verify.sh
```

## Layout

| Path | What it is |
|---|---|
| `levels/` | 11 visual-first route lessons (`01_day_one` → `16_out_in_the_world`) + prebaked GEPA runs for Levels 13 & 14. |
| `workshop/` & `starter/` | Student-editable sandbox + carved starter files (`checks/holes.py`, `scripts/carve.py`, `scripts/rescue.py`). |
| `checks/` | Workbench-compatible hole registry (`holes.py`) and byte-for-byte round-trip proof (`verify_holes.py`). |
| `results/` | Measured 3-run climb across all 4 stages on both `train8` and `holdout8` (`phase2_climb.json`, `PHASE2_MEASUREMENTS.md`). |
| `data/` | 200 original fictional products (`products.json`), 10 recipients (`recipients.json`), `gift_history.json`, SQLite FTS5 `store.db`. |
| `giftshop/` | Deterministic SQLite FTS5 store (`catalog.py`), splits & judges (`world.py`), ADK tools (`tools.py`). |
| `app/` | Reference multi-variant agent (`agent.py`, `AGENT_VARIANT=...`) and ADK `adk optimize` metric adapters (`adk_metrics.py`). |
| `tests/eval/` | Code graders (`kept.py`, `stars.py`, `receipt.py`), LLM rubric (`eval_config_judge.yaml`), datasets (`train8.json`, `holdout8.json`). |
| `scripts/` | `run_variant.sh`, `compare_runs.py`, `run_multirun.py`, `show_prebaked.py`, `gate.sh`, `harvest_return.py`, `verify_world.py`. |

## Run the Workshop Route

Needs `uv`, a Google Cloud project, and `agents-cli==1.16.0`. Default model: `gemini-3.5-flash-lite`.

```bash
uv sync --dev --extra eval
cp .env.example .env                       # set GOOGLE_CLOUD_PROJECT
./verify.sh                                # verify world, holes, unit tests, prebakes, and results

# Run the 3-cycle hill-climbing progression on train8:
scripts/run_variant.sh day_one
scripts/run_variant.sh cycle1_profile
scripts/run_variant.sh cycle2_details_and_filters
scripts/run_variant.sh cycle3_gift_history

# View prebaked GEPA loops (Levels 13 & 14) and run the holdout release gate (Level 15):
python3 scripts/show_prebaked.py 13
python3 scripts/show_prebaked.py 14
scripts/gate.sh cycle3_gift_history
```
