# Level 7 · Actually, She Changed Her Mind *(Side Quest)*

> **Big idea:** *A great shopper listens when you say "wait, scratch that!" — and doesn't order before you confirm.*

## The Disaster

Real shoppers don't hand over a neat one-sentence spec. Halfway through the chat they say:
- *"Wait — scratch leather, Mateo is strictly vegan and my budget dropped to \$26!"*
- *"Actually hold on — Claire avoids all caffeine!"*

Even more eye-opening: when we ran **`agents-cli eval dataset synthesize`** (an LLM User Simulator against our own 8/8 agent!), the simulated shopper immediately caught a real bug single-turn evals missed: our agent called `place_order` on Turn 0 before the shopper confirmed, prompting `"You ordered it already? Please cancel that order!"` — revealing we don't even have a `cancel_order` tool yet!

```mermaid
flowchart LR
    T0["Turn 1: 'Maybe leather journal around $35...'"] --> T1["Turn 2: 'Wait — vegan + $26 max + 3 days!'"]
    T1 --> B["day_one: orders out-of-stock bonsai (0.67 / 0.72 FAIL)"]
    T1 --> G["cycle3_gift_history: adapts cleanly (1.00 / 1.00 PASS)"]
```

## Two Ways to Test Multi-Turn Conversations

1. **Continued-conversation cases (`l07_multiturn3.json`)** — deterministic "N+1" transcripts where Turn 1 pivots on budget, allergies, or theme, graded by `kept` + Vertex built-in `multi_turn_task_success_v1`.
2. **User Simulation (`eval dataset synthesize`)** — lets a simulated shopper push back dynamically; a prebaked 2-case transcript is saved in `prebaked/synthesized_traces.json`.

## Run It Yourself

```bash
# 1. Deterministic 2-turn mind-change eval (N+1 pattern):
scripts/run_variant.sh day_one gemini-3.5-flash-lite \
  tests/eval/datasets/l07_multiturn3.json tests/eval/eval_config_l07_multiturn.yaml
scripts/run_variant.sh cycle3_gift_history gemini-3.5-flash-lite \
  tests/eval/datasets/l07_multiturn3.json tests/eval/eval_config_l07_multiturn.yaml

# 2. Optional (~3 min): generate live simulated shopper transcripts:
AGENT_VARIANT=cycle3_gift_history agents-cli eval dataset synthesize \
  -n 2 --max-turns 4 --model gemini-3.5-flash \
  --instruction "Shoppers change budget, deadline, or allergy halfway through."
```

## Measured Scoreboard (`l07_multiturn3.json`, `gemini-3.5-flash-lite`)

| Agent Variant | `kept` (Outcome) | `multi_turn_task_success_v1` | Gate |
|---|---:|---:|---|
| `day_one` | **2 / 3 (`0.67`)** | **0.72** *(FAIL < 0.80)* | ❌ FAIL |
| **`cycle3_gift_history`** | **3 / 3 (`1.00`)** | **1.00** *(PASS)* | ✅ PASS |
