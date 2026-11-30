# Level 13 · Let the Loop Drive

> **Big idea:** *You drove by hand in Level 12. Now hand over the steering wheel.*

## The Story

With all 5 tools wired up, a short bestseller-first prompt still misses gifts (`7/8` train, `6/8` holdout).
Instead of rewriting the prompt by hand, we point **GEPA** (`adk optimize`) at our **honest `kept` judge**.

```mermaid
flowchart LR
    A["Short Prompt (6/8 holdout)"] --> B["GEPA Reads Failures on train8"]
    B --> C["Rewrites 5-Step Workflow Prompt"]
    C --> D["train8: 8/8 · Untouched holdout8: 8/8!"]
```

## Watch It (One Button, 5 min)

Inspect the real prebaked 74-second GEPA run (`gemini-3.5-flash-lite` agent, `gemini-3.5-flash` optimizer, 40 metric calls):

```bash
python3 scripts/show_prebaked.py 13
```

## Measured Scoreboard (Real Prebaked Run)

| Split | `kept` (Before → After) | Avg Stars (Before → After) |
|---|---:|---:|
| **`train8`** *(seen by optimizer)* | **7 / 8 → 8 / 8** (100%) | ★4.49 → ★4.47 |
| **`holdout8`** *(never seen!)* | **6 / 8 → 8 / 8** (100%) | ★4.64 → ★4.46 |

- Notice what happened to **star ratings**: they went **down** (`★4.64 → ★4.46`) while **kept gifts jumped to 100%** — because the honest judge rewarded *fit*, not hype.
- *(Toolchain note: on `agents-cli 1.16.0` + `google-adk 2.15.1`, `agents-cli eval optimize` hits a `.tmp/` path-separator bug, so this level invokes `uv run adk optimize` directly.)*
