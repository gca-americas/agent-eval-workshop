# Level 5 · The Stylish Friend

> **Big idea:** *Before you trust a judge's taste, check it against your own labels.*

## The Disaster

*"Was the gift note warm and thoughtful?"* — plain code cannot grade tone.
So we try an LLM judge. Surprise from Phase 0: **the built-in model judges (`tool_use_quality` and `final_response_quality`) scored the hazelnut-truffle allergy disaster `1.00`!**

```mermaid
flowchart LR
    A["Hazelnut Truffles -> Hannah"] --> B["Generic Built-in Judge: 1.00!"]
    A --> C["Our Code Judge (kept): 0.00"]
    A --> D["Custom Binary Rubric: checks facts + tone"]
```

## Why Generic Judges Fail (and How to Fix Them)

- Generic judges only see what the agent was told — **not your business rules**.
- Always **pair** your deterministic code judge (`kept`) with a focused **binary (0/1) rubric** for subjective quality (`thoughtful_gift_note`).
- **Calibrate first:** check the LLM judge against hand-labeled good & bad replies before relying on its score.

## One Small Edit (Hole: `HOLE_L5_JUDGE`)

Open `workshop/judge_config.yaml` and uncomment the binary rubric, then grade an existing trace:

```bash
scripts/run_variant.sh cycle3_gift_history gemini-3.5-flash-lite tests/eval/datasets/train8.json tests/eval/eval_config_judge.yaml
```

## Scoreboard

| Judge | Grades What? | Allergen Truffles Score |
|---|---|---:|
| Built-in `final_response_quality` | Fluency only | **1.00** (misleading!) |
| Code judge `kept` | Real gift outcome | **0.00** (honest) |
| Custom rubric `thoughtful_gift_note` | Names gift + reason + tone | **0 or 1** (calibrated) |
