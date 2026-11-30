# Level 2 · The First Judge

> **Big idea:** *The allergy list has no opinions.*

## The Disaster

Checking 8 gift orders by hand takes 10 minutes — and nobody wants to do it after every edit.

```mermaid
flowchart LR
    A["8 Gift Requests (train8.json)"] --> B["Agent places 8 orders"]
    B --> C["Code Judge: kept.py"]
    C --> D["Gifts Kept: 0 of 8 (EXIT 1)"]
```

## Simple Rules for Your First Eval

- **Code graders first:** allergies, budget, delivery date, stock, and repeats are **facts**, not opinions.
- **Binary verdicts:** `1` (kept) or `0` (returned), with a plain-English reason.
- **Watch the denominator:** `agents-cli eval generate` drops crashed cases and exits `0`. Always count against **all cases in the dataset** (`scripts/summarize_run.py`).

## One Small Edit (Hole: `HOLE_L2_KEPT`)

Open `workshop/kept_grader.py` and uncomment the `gift in lands` check, then run:

```bash
scripts/run_variant.sh day_one
```

## Scoreboard

| Metric | Day One Baseline | Target |
|---|---:|---:|
| **Gifts Kept (`kept`)** | **0 / 8 (0%)** | **8 / 8 (100%)** |
