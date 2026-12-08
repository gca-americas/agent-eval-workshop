# Agent Eval Workshop: Holiday Giftshop (Hearth & Ribbon)

A brand-new hands-on lab on evaluating an agent end to end with `agents-cli eval` and ADK (`google-adk==2.15.1`).
Your personal shopping agent buys gifts for ten friends and family members from **Hearth & Ribbon**, a made-up 200-item boutique giftshop backed by SQLite FTS5. Every level tells one simple story and asks one question: **how many of the gifts get kept?**

**Status: Phases 0–4 complete (Visual Workbench on ADK 2.15.1, 15 levels: a 10-level workshop route + 5 Side Quests 6–10, 3-run measured climb, prebaked GEPA & synthesized multi-turn runs, Workbench hole registry, and `verify.sh`).**

- Codelab (the text that goes with the workbench, session by session): [codelab/instructions.lab.md](codelab/instructions.lab.md)
- Recorded runs: the top bar switches every Run button between **Live** and **Recorded** (`data/recorded/`, rebuilt by `scripts/record_runs.py`); a failed live run falls back to the recording by itself
- The gift team is an ADK `Workflow` of four nodes, two Python function nodes and two agent nodes: `team_workflow/agent.py`
- Self-healing runs on real orders: the live agent's orders go to `data/production/ledger.json`, returns are harvested into `tests/eval/datasets/harvested.json`, and the gate re-runs with them
- adk web: every agent version is its own app (`versions/<name>` → `versions.<name>` in the app list), and any result row can be opened there
- Visual Workbench (one server, one port): `scripts/workbench.sh` → `http://localhost:4700` (with mounted ADK Inspector at `/inspector/dev-ui/`)
- Full level map: [levels/README.md](levels/README.md)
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
| `server/` & `web/` | Visual-first React + FastAPI Workbench (`scripts/workbench.sh`) with big scoreboard, live gift cards, inline hole editor, Side Quests hub, Storefront browser, and mounted ADK 2.15.1 Inspector. |
| `levels/` | All 15 visual-first lessons (10 route + 5 Side Quests) + prebaked GEPA (L13/L14) & synthesized multi-turn (L7). |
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
