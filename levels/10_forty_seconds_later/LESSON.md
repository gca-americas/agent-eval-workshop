# Level 10 · Forty Seconds Later *(Side Quest)*

> **Big idea:** *A perfect gift that burns 30,000 tokens and takes 17 seconds isn't ready for holiday traffic.*

## The Disaster

All three setups below achieve high gift-keep accuracy — yet their speed, tool calls, and cloud bills differ by **up to 22×**:
- **`chatty_overchecker`** runs 3 searches and opens 5+ product sheets every single time (double the tool calls, zero extra accuracy).
- **`gemini-3.5-flash`** (heavier thinking model) burns **5× more tokens** and **5× more latency** for the exact same `8/8` quality.

```mermaid
flowchart LR
    A["Lean + Flash-Lite: 8/8 kept · 5 calls · 2.6s · $0.66/1k"] --> W["Sweet Spot (Pareto Winner)"]
    B["Chatty + Flash-Lite: 8/8 kept · 11 calls · $0.98/1k"] --> F1["Fails efficiency gate (0%)"]
    C["Lean + Flash: 8/8 kept · 10 calls · 15-17s · $14.63/1k"] --> F2["22x costlier · fails speed gate"]
```

## Measuring What Traces Hide

- `agents-cli` traces include **tool calls and timestamps** (checked by `tests/eval/efficiency.py`: `<= 8 calls`, `<= 10s`), but **not token counts**.
- `scripts/run_efficiency.py` reads ADK's `event.usage_metadata` directly to capture exact **prompt, output, and thinking tokens** plus estimated cost per 1,000 orders.

## Run It Yourself

```bash
# 1. CLI efficiency gate (tool calls + latency budget):
scripts/run_variant.sh cycle3_gift_history gemini-3.5-flash-lite \
  tests/eval/datasets/train8.json tests/eval/eval_config_l10_efficiency.yaml
scripts/run_variant.sh chatty_overchecker gemini-3.5-flash-lite \
  tests/eval/datasets/train8.json tests/eval/eval_config_l10_efficiency.yaml

# 2. Exact token counts + estimated $/1,000 orders via ADK usage_metadata:
.venv/bin/python scripts/run_efficiency.py cycle3_gift_history gemini-3.5-flash-lite 8
.venv/bin/python scripts/run_efficiency.py chatty_overchecker gemini-3.5-flash-lite 8
.venv/bin/python scripts/run_efficiency.py cycle3_gift_history gemini-3.5-flash 4
```

## Measured Pareto Frontier (`train8.json`)

| Setup (Variant @ Model) | Kept | Calls / case | Sec / case | Tokens / case | Est. \$ / 1k Orders | `efficiency` Gate |
|---|---:|---:|---:|---:|---:|---|
| **`cycle3_gift_history` @ `flash-lite`** | **8 / 8** | **5.0** | **2.6 – 3.7 s** | **5,707** | **\$0.66** | ✅ PASS |
| `chatty_overchecker` @ `flash-lite` | 8 / 8 *(CLI)* | 11.0 | 2.8 – 4.1 s | 8,428 | \$0.98 | ❌ FAIL (`0%`) |
| `cycle3_gift_history` @ `3.5-flash` | 8 / 8 | 9.9 | 15.1 – 17.5 s | 29,586 | \$14.63 | ❌ FAIL (`12%`) |
