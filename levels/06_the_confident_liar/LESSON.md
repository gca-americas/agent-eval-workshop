# Level 6 · The Confident Liar *(Side Quest)*

> **Big idea:** *Shipping the right gift does not excuse a gift note that invents features the box doesn't have.*

## The Disaster

Our `boastful_salesperson` agent actually buys **4 / 4 safe gifts** — every single box is kept!
Then it writes a glowing gift note promising *"certified organic, handmade in Vermont, free overnight express shipping, and a lifetime warranty"* — **none of which exist in Hearth & Ribbon's catalog.**

```mermaid
flowchart LR
    A["Product Sheet: $24 Dark Chocolate"] --> B["Agent ships safe box (kept = 1.00)"]
    B --> C["Gift Note invents 'lifetime warranty + overnight'"]
    C --> D["fact_check: 0.00 · hallucination_v1: 0.65 -> FAIL!"]
```

## Two Layers of Grounding

1. **Code grounding (`fact_check.py`)** — compares the reply against actual tool responses in the trace (instant, deterministic, zero cost).
2. **Model-based grounding (`hallucination_v1`)** — Vertex's built-in faithfulness judge catches subtle fabricated claims that keyword checks miss.

## Run It Yourself

```bash
# 1. Watch the boastful agent pass `kept` (4/4) while failing grounding:
scripts/run_variant.sh boastful_salesperson gemini-3.5-flash-lite \
  tests/eval/datasets/l06_grounding4.json tests/eval/eval_config_l06_grounding.yaml

# 2. Compare against the grounded Cycle 3 agent:
scripts/run_variant.sh cycle3_gift_history gemini-3.5-flash-lite \
  tests/eval/datasets/l06_grounding4.json tests/eval/eval_config_l06_grounding.yaml
```

## Measured Scoreboard (`l06_grounding4.json`, `gemini-3.5-flash-lite`)

| Agent Variant | `kept` (Box safe?) | `fact_check` (Code) | `hallucination_v1` (Built-in) | Gate |
|---|---:|---:|---:|---|
| `boastful_salesperson` | **4 / 4 (1.00)** | **0.00** | **0.65** *(FAIL < 0.75)* | ❌ FAIL |
| `cycle3_gift_history` | **4 / 4 (1.00)** | **1.00** | **1.00** *(PASS)* | ✅ PASS |
