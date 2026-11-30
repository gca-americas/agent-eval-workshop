# Level 4 · Ask Twice

> **Big idea:** *A friend who shows up on time 3 days out of 5 is not punctual.*

## The Disaster

Run `cycle1_profile` three times on `train8.json`.
Across 3 runs, **62%** of cases pass *at least once* (`pass@3`) — yet only **25%** pass *all three times* (`pass^3`)!
**One lucky green run hides a flaky agent.**

```mermaid
flowchart LR
    A["Same Prompt × 3 Runs"] --> B["pass@3: Worked at least once? (62%)"]
    A --> C["pass^3: Worked EVERY time? (25%)"]
```

## Two Numbers Every Agent Builder Needs

- **`pass@k`** (*"Can it?"*): Useful when a human can retry (coding assistant, brainstorming).
- **`pass^k`** (*"Does it every time?"*): Mandatory when an agent **acts autonomously** (placing an order, charging a card).

## Measured `pass@3` vs. `pass^3` on `train8.json`

| Stage | Runs (`r1, r2, r3`) | `pass@3` ("can it?") | `pass^3` ("every time?") |
|---|---|---:|---:|
| `cycle1_profile` | 4, 4, 3 / 8 | **62%** | **25%** |
| `cycle2_details_and_filters` | 6, 6, 5 / 8 | **75%** | **62%** |
| `cycle3_gift_history` | 8, 8, 8 / 8 | **100%** | **100%** |

## Watch It Live (5 min)

```bash
python3 scripts/run_multirun.py tests/eval/datasets/train8.json \
  artifacts/runs/cycle1_profile__gemini-3.5-flash-lite__train8__r1 \
  artifacts/runs/cycle1_profile__gemini-3.5-flash-lite__train8__r2 \
  artifacts/runs/cycle1_profile__gemini-3.5-flash-lite__train8__r3
```

*(For native `pass@k` and `pass^k` gating in one command, ADK's `adk eval` supports `multi_run_config.cross_run_criteria`.)*
