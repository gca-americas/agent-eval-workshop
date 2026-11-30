# Level 15 · The Door

> **Big idea:** *Hill-climbing gets you up. The door keeps you there.*

## The Disaster

Friday afternoon: a teammate upgrades the model or tweaks a tool docstring.
Everything looks fine on one manual test — until Monday morning's returns pile up.

```mermaid
flowchart LR
    A["Any Code / Model Change"] --> B["Release Gate: scripts/gate.sh"]
    B -->|"8/8 holdout kept + 8/8 receipt + 0 dropped"| C["EXIT 0 — Ship It"]
    B -->|"Any failure or dropped case"| D["EXIT 1 — Door Locked"]
```

## What Makes a Real Release Gate

- Runs on the **untouched holdout set** (`holdout8.json`), never just the training cases.
- Gates **both** outcome (`kept: 1.0`) and process (`receipt: 1.0`).
- **Enforces the full denominator:** `scripts/summarize_run.py` exits non-zero if inference silently drops any case.

## One Small Edit (Hole: `HOLE_L15_GATE`)

Open `workshop/gate_config.yaml` and uncomment the `thresholds` block, then run the gate:

```bash
scripts/gate.sh day_one              # EXIT 1 — Door Locked
scripts/gate.sh cycle3_gift_history  # EXIT 0 — Door Open
```
