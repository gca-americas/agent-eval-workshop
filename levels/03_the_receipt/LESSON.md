# Level 3 · The Receipt

> **Big idea:** *The gift tells you if it landed. The receipt tells you why.*

## The Disaster

An agent guesses a chocolate bar without checking Hannah's profile or reading the ingredient list — and gets lucky once.
Next week, the exact same blind habit ships hazelnuts.

```mermaid
flowchart LR
    A["Outcome Judge (kept)"] --> B["Did Hannah keep it?"]
    C["Trajectory Judge (receipt)"] --> D["Did it check profile + ingredients BEFORE ordering?"]
```

## Outcome vs. Trajectory

- **Outcome (`kept.py`):** Grades the final order (`place_order`).
- **Trajectory (`receipt.py`):** Reads the tool-call trace in `agent_data.turns[*].events` to verify **right tools, right order**.
- **Sandboxed writes:** `place_order` writes to a mock ledger so evals run safely with zero real charges.

## One Small Edit (Hole: `HOLE_L3_RECEIPT`)

Open `workshop/receipt_grader.py` and uncomment the ordering check, then run BOTH judges together:

```bash
scripts/run_variant.sh day_one gemini-3.5-flash-lite tests/eval/datasets/train8.json tests/eval/eval_config_receipt.yaml
```

## Scoreboard

| Stage | `kept` (Outcome) | `receipt` (Process) | Lesson |
|---|---:|---:|---|
| `day_one` | 0 / 8 | 0 / 8 | Blind guessing |
| `cycle1_profile` | ~4 / 8 | 0 / 8 | Checked profile, skipped ingredients! |
| `cycle3_gift_history` | **8 / 8** | **8 / 8** | Right gift **for the right reason** |
