# Level 12 · Fix One Thing

> **Big idea:** *Fix one thing. Re-run. Diff. Keep what moves the scoreboard.*

## The Loop (Heart of the Lab)

Improving an agent is **not** just prompt tweaking. Here, three cycles pull **three different levers** — **Context**, **Tools**, and **Memory** — one change per run.

```mermaid
flowchart LR
    D["Day One: 0/8"] -->|"+ Address Book (Context)"| C1["Cycle 1: 3.7/8"]
    C1 -->|"+ Product Sheet & Filters (Tools)"| C2["Cycle 2: 5.7/8"]
    C2 -->|"+ Past Gift History (Memory)"| C3["Cycle 3: 8.0/8"]
```

## Three Cycles (Hands-On, 25 min)

| Cycle | Lever | One Small Edit (`workshop/agent.py`) | What It Fixes |
|---|---|---|---|
| **1** | **Context** | Uncomment `get_recipient_profile` (`HOLE_L12_CYCLE1_PROFILE`) | Allergies, vegan, fragrance, alcohol, caffeine |
| **2** | **Tools** | Swap `search_catalog_basic` → `search_catalog` + `get_product_details` (`HOLE_L12_CYCLE2_DETAILS_FILTERS`) | Hidden ingredients, out-of-stock, slow shipping, over-budget |
| **3** | **Memory** | Uncomment `get_gift_history` (`HOLE_L12_CYCLE3_HISTORY`) | Repeat gifts Hannah & Tariq already own |

## Run & Diff After Each Cycle

```bash
scripts/run_variant.sh day_one
scripts/run_variant.sh cycle1_profile
scripts/run_variant.sh cycle2_details_and_filters
scripts/run_variant.sh cycle3_gift_history

# Human-readable case-by-case diff:
python3 scripts/compare_runs.py \
  artifacts/runs/day_one__gemini-3.5-flash-lite__train8__r1 \
  artifacts/runs/cycle1_profile__gemini-3.5-flash-lite__train8__r1
```

## Measured Scoreboard (3 Runs per Stage, `gemini-3.5-flash-lite`)

| Stage | `train8` Mean (runs) | `holdout8` Mean (runs) | `pass^3` (train / holdout) | Calls / case | Sec / case |
|---|---:|---:|---:|---:|---:|
| `day_one` | **0.00 / 8** (0, 0, 0) | **1.00 / 8** (1, 1, 1) | 0% / 12% | 2.0 | 1.5 s |
| `cycle1_profile` | **3.67 / 8** (4, 4, 3) | **5.33 / 8** (5, 6, 5) | 25% / 62% | 3.7 | 2.8 s |
| `cycle2_details_and_filters` | **5.67 / 8** (6, 6, 5) | **6.00 / 8** (6, 6, 6) | 62% / 75% | 4.1 | 3.2 s |
| `cycle3_gift_history` | **8.00 / 8** (8, 8, 8) | **8.00 / 8** (8, 8, 8) | **100% / 100%** | 5.1 | 2.6 s |

*(Every cycle's jump — +3.7, +2.0, +2.3 — is 2× to 3.7× larger than the run-to-run spread of 1, and generalizes cleanly to the untouched holdout set.)*
