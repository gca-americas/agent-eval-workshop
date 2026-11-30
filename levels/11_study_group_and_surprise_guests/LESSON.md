# Level 11 · Study Group and Surprise Guests

> **Big idea:** *Practice on the study group. Save the surprise guests for the exam.*

## The Disaster

You fix every bug you saw on your 8 test friends — by writing rules tailored to Hannah and Mateo.
Then Aunt Mei-Ling (wool allergy) and Soren (nuts **and** caffeine) arrive, and the agent fails again.

```mermaid
flowchart LR
    A["16 Gift Requests"] --> B["train8.json (Study Group — inspect & iterate)"]
    A --> C["holdout8.json (Surprise Guests — NEVER peek!)"]
```

## Hill-Climbing vs. Gatekeeping

| | **Hill-Climbing** (`train8.json`) | **Gatekeeping** (`holdout8.json`) |
|---|---|---|
| **Goal** | Make *this* agent better today | Prove it still generalizes before shipping |
| **Can you read failures?** | **Yes** — read every failure reason | **No** — touch only at release gates |
| **What it catches** | Missing tools, broken prompts, bad data | Overfitting & reward hacking |

## One Small Edit (Hole: `HOLE_L11_SPLIT`)

Open `workshop/split_config.py` and uncomment the `HOLDOUT_DATASET` split, then check both splits exist:

```bash
python3 scripts/verify_world.py
```
