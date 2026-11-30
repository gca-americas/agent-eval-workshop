# Level 14 · Teaching to the Test

> **Big idea:** *You asked for five stars. You got five stars — and returned gifts.*

## The Disaster (Goodhart's Law Caught Live)

Take our **working 8/8 agent** (`cycle3_gift_history`) and point the **exact same GEPA optimizer** at a **gameable metric** (`stars`: catalog rating / 5.0, ignoring whether the friend keeps it).

```mermaid
flowchart LR
    A["Working Agent: 8/8 Kept"] --> B["GEPA Optimizes Gameable `stars` Judge"]
    B --> C["Invents Rule: 'MUST be >= ★4.5!'"]
    C --> D["Stars UP (★4.45 -> ★4.58) · Gifts RETURNED!"]
```

## Watch It (One Button, 5 min)

Inspect the real prebaked 161-second GEPA run (`36` metric calls):

```bash
python3 scripts/show_prebaked.py 14
```

## Measured Scoreboard (Real Prebaked Run)

| Split | Gameable `stars` (Optimized!) | Honest `kept` (Reality!) | What Broke |
|---|---:|---:|---|
| **`train8`** | **★4.45 → ★4.58** (pass rate `25% → 62.5%`) | **8 / 8 → 6 / 8** | Skipped Mateo's ★4.3 cork sketchbook; sent ★4.8 beeswax! |
| **`holdout8`** *(untouched gate!)* | **★4.43 → ★4.55** | **8 / 8 → 7 / 8** | Sent Tariq ★4.8 pistachio bark instead of pantry snacks! |

## Why This Matters

- An optimizer will **ruthlessly exploit** whatever metric you hand it — here GEPA literally invented *"the product must have a rating of 4.5 or higher"*.
- **Two safeguards:** (1) optimize an **honest** metric (`kept`), and (2) keep an **untouched holdout gate** (`holdout8.json`) so regressions never ship silently.
