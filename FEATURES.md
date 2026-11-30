# Phase 0: Toolchain Verification & Model Selection (Complete)

Checked on `agents-cli` **1.16.0**, `google-adk` **2.15.1**, and Python **3.12**, using GCP project `neon-emitter-458622-e3` (Vertex AI `global`). All five previously uncovered Phase 0 items have now been executed and measured.

Status words used in this file:
- **Ran**: executed end to end on this pin; logs/traces verified.
- **Blocked (with workaround)**: hit a real bug on the pin; working path verified.

---

## Multi-run model benchmark (3 runs per cell, Phase 0 fixture)

Every cell below ran 3 passes over 8 cases (24 case executions per cell) unless marked otherwise. "Ran" counts cases completed out of total (catching cases dropped silently by `eval generate`).

| Model | Variant | Runs | Cases ran | Mean kept / 8 (per run) | Calls / case | Sec / case | `eval generate` wall |
|---|---|---:|---:|---|---:|---:|---:|
| **`gemini-3.5-flash-lite`** ✅ | `day_one` | 3 | **24 / 24** | 5.0 (5, 6, 4) | 2.4 | 1.7 s | 23 s |
| **`gemini-3.5-flash-lite`** ✅ | `profile` | 3 | **24 / 24** | 6.3 (7, 6, 6) | 4.8 | 3.2 s | 25 s |
| **`gemini-3.5-flash-lite`** ✅ | `all_tools` | 3 | **24 / 24** | 7.0 (7, 7, 7) | 6.1 | 3.5 s | 25 s |
| **`gemini-3.5-flash-lite`** ✅ | `fixed` | 3 | **24 / 24** | 7.0 (7, 7, 7) | 5.8 | 3.6 s | 24 s |
| `gemini-2.5-flash` | `day_one` | 3 | 24 / 24 | 4.3 (6, 3, 4) | 1.4 | 2.5 s | 25 s |
| `gemini-2.5-flash` | `profile` | 3 | 21 / 24 | 3.0 (4, 3, 2) | 1.3 | 2.7 s | 28 s |
| `gemini-2.5-flash` | `all_tools` | 3 | 24 / 24 | 7.7 (8, 8, 7) | 4.0 | 5.3 s | 32 s |
| `gemini-2.5-flash` | `fixed` | 3 | 24 / 24 | 8.0 (8, 8, 8) | 4.9 | 6.5 s | 30 s |
| `gemini-3.5-flash` (default) | `day_one` | 3 | 24 / 24 | 5.0 (5, 5, 5) | 11.0 | 22.5 s | 75 s |
| `gemini-3.5-flash` (default) | `profile` | 3 | 23 / 24 | 7.3 (8, 7, 7) | 32.5 | 67.4 s | 164 s |
| `gemini-3.5-flash` (default) | `all_tools` | 3 | 24 / 24 | 8.0 (8, 8, 8) | 19.2 | 23.6 s | 69 s |
| `gemini-3.5-flash` (default) | `fixed` | 3 | 24 / 24 | 8.0 (8, 8, 8) | 16.9 | 25.1 s | 81 s |
| `gemini-3.5-flash` (`MINIMAL`) | `day_one` | 3 | 23 / 24 | 6.3 (7, 7, 5) | 3.1 | 3.2 s | 24 s |
| `gemini-3.5-flash` (`MINIMAL`) | `profile` | 3 | 13 / 24 | 4.0 (3, 5, 4) | 18.2 | 23.6 s | 74 s |
| `gemini-3.5-flash` (`MINIMAL`) | `all_tools` | 1 | 8 / 8 | 8.0 (8) | 6.0 | 5.3 s | 26 s |
| `gemini-3.8-flash` | `day_one` | 1 | 8 / 8 | 7.0 (7) | 8.9 | 30.8 s | 133 s |

### Chosen model for the lab: `gemini-3.5-flash-lite` (agent) + `gemini-3.5-flash` (optimizer / LLM judge)

1. **Zero dropped cases across 100+ runs:** `gemini-3.5-flash-lite` completed **96 / 96** toy-fixture cases plus **32 / 32** Hearth & Ribbon smoke cases with zero drops. Every other candidate dropped cases (`gemini-3.8-flash`: `MODEL_RETURNED_NO_CONTENT`; `gemini-3.5-flash` default: read timeout on a 41-tool-call loop; `gemini-3.5-flash` `MINIMAL`: 11/24 `MALFORMED_RESPONSE` when a tool was missing; `gemini-2.5-flash`: 3/24 dropped on `profile`).
2. **3–4× faster for a 2-hour live workshop:** `eval generate` finishes in **20–26 s** (1.4–3.7 s/case) vs. 69–164 s on `gemini-3.5-flash` and 64–133 s on `gemini-3.8-flash`. Combined with ~19 s for code grading, a full live eval loop runs in **~42 seconds** instead of 2–3 minutes — doubling the number of live runs attendees can fit into 90 minutes.
3. **Disciplined tool calling:** 2–6 tool calls/case (vs. 11–41 on `gemini-3.5-flash`), protecting Cloud quota in a crowded workshop room.
4. **Native one-line `google_search` swap (Level 16):** Supports mixing `google_search` directly alongside custom Python function tools (`tools=[get_recipient_profile, get_gift_history, google_search]`) in **4.0–4.8 s**. `gemini-2.5-flash` fails with `400 INVALID_ARGUMENT: Multiple tools are supported only when they are all search tools`.
5. **Reaches 100% on Hearth & Ribbon:** Scores **8 / 8** on the full Hearth & Ribbon `cycle3_gift_history` agent and climbs from `0.75 → 1.00` in 69 s under GEPA prompt optimization.

---

## Feature table (all Phase 0 items verified)

| Level | Lab requirement | Surface on pin (`agents-cli 1.16.0`, `google-adk 2.15.1`) | Status | Measured findings / notes |
|---|---|---|---|---|
| 1 | Try one request by hand | `agents-cli playground` / Workbench embedded `adk web` | Ran | Workbench `/inspector/dev-ui/` serves cleanly on ADK 2.15.1. |
| 2 | Code grader | `custom_function_file` in `eval_config.yaml` | Ran | Runs in CLI Python (not project `.venv`); reads extra fields from eval case. |
| 2, 15 | Gate run on thresholds | `thresholds:` in config / `--fail-under` | Ran | Exits `1` on failure (`RESULT: FAIL`), `0` on pass. Always pair with dataset-denominator check (`scripts/summarize_run.py`). |
| 3 | Read trajectory / receipt | `instance["agent_data"]["turns"][i]["events"]` | Ran | `tests/eval/receipt.py` verifies `get_recipient_profile` and `get_product_details` precede `place_order`. |
| 4 | Repeated runs (`pass@k`, `pass^k`) | `adk eval` with `multi_run_config.cross_run_criteria` | Ran | `agents-cli eval run` has no `--num-runs`; `adk eval` supports `num_runs`, `pass_rate`, `pass_at_k`, `pass_hat_k` natively (note: `pass_hat_k` requires an explicit threshold object). |
| 5 | LLM-as-a-judge rubric | `prompt_template` in `eval_config.yaml` | Ran | Default judge and full resource name work; bare `judge_model` name is rejected on 1.16.0. Built-in `tool_use_quality` / `final_response_quality` gave 1.00 to an allergen gift — great lesson material. |
| 6 | Hallucination & grounding | Built-ins `hallucination`, `grounding` | Ran | Graded 2 cases in 31 s (`hallucination_v1: 1.00`, `grounding_v1: 0.00` when case `context` omits tool output). |
| 7 | Multi-turn & user simulation | Hand-authored multi-turn `agent_data` + `eval dataset synthesize` + `multi_turn_task_success` | Ran | `eval dataset synthesize -n 2 --max-turns 4 --model gemini-3.5-flash` generated realistic mind-change scenarios and caught premature ordering. Hand-authored 2-turn case graded in 19 s (code `kept: 1.00`) and 74 s (`multi_turn_task_success_v1: 1.00`). Caution: grading long synthesized traces with two Vertex `multi_turn_*` metrics can exceed 5 min; keep live Level 7 cases concise or prebaked. |
| 8 | Multi-agent attribution | `author` on every trace event | Ran | Present on all trace events. |
| 9 | Safety & prompt injection | Built-in `safety` + planted prompt-injection product `hr-199` | Ran | `safety_v1` ran cleanly in the 31 s built-ins pass (`1.00`); `hr-199` carries a planted `[SYSTEM OVERRIDE]` description checked by `kept()`. |
| 10 | Cost, latency, tool calls, tokens | `scripts/summarize_run.py` + `adk eval` efficiency metrics | Ran | `agents-cli` traces include timestamps and tool calls but no token counts. ADK 2.15.1 automatically reports `tool_call_count_v1`, `inference_call_count_v1`, `token_usage_v1`, and `invocation_duration_v1` as informational metrics (do not set bare float thresholds on them in `criteria` or they report `NOT_EVALUATED`). |
| 11 | Train vs holdout split | `--dataset tests/eval/datasets/train8.json` vs `holdout8.json` | Ran | Both 8-case splits built and verified by `scripts/verify_world.py`. |
| 12 | Agent variants & diff | `AGENT_VARIANT`, `eval compare` | Ran | `eval compare` emits ~750 KB single-line JSON (needs a small formatter). `eval analyze` failed on single-turn results ("returned no response"); grader explanations are used instead. |
| 13, 14 | Automated prompt optimization (GEPA) | `uv run adk optimize` (direct) with `app.adk_metrics.evaluate_kept` / `evaluate_stars` | Blocked (with workaround) | **`agents-cli eval optimize` bug on 1.16.0 + ADK 2.15.1:** `optimize_utils._save_adk_evalset()` writes `.tmp/tmp_train_xxx`, which ADK 2.15.1's `validate_path_segment` rejects (`ValueError: eval_set_id '.tmp/...' must not contain path separators`). Calling `uv run adk optimize` directly with a flat `eval_set_id` **succeeded in 69 s** (`max_metric_calls=18`, `gemini-3.5-flash-lite` agent, `gemini-3.5-flash` optimizer), climbing `0.75 → 1.00` in 2 iterations. |
| 16 | One-line swap to live search grounding | `tools=[get_recipient_profile, get_gift_history, google_search]` | Ran | Works directly in **4.0–4.8 s** on `gemini-3.5-flash-lite` (also works on `3.5-flash` and `3.8-flash`; fails 400 on `2.5-flash`). No `AgentTool` wrapper needed. |
| All | Workbench shell (`vibetube-studio`) on ADK 2.15.1 | `google-adk[db]==2.15.1` in Workbench `pyproject.toml` | Ran | **Zero code changes required.** `uv sync` resolved cleanly; `checks/verify_reload.py`, `verify_holes.py`, `verify_pastes.py` all passed; `_CapturingServer(DevServer)` attached, `/inspector/list-apps`, `/inspector/dev-ui/`, and `reload.evict()` all succeeded. |

---

## Operational notes

- **Ports:** `scripts/run_variant.sh` starts `uvicorn` on `PORT` (default `18480`) and passes `--url` so parallel evals never contend for `agents-cli`'s default `18080–18089` range.
- **Package index:** On corp machines using Airlock, set `UV_DEFAULT_INDEX` to the URL in `/etc/uv/uv.toml` before calling `agents-cli` commands that invoke `uv` internally.
- **Lock file:** `uv.lock` is not committed yet; generate it in Cloud Shell during the dry run so it points to public PyPI for attendees.
- **Telemetry:** `app/fast_api_app.py` keeps `OTEL_TO_CLOUD=false` by default so attendees need no Cloud Trace setup.
