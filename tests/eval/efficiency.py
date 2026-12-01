"""Efficiency / latency & tool-budget grader (Level 10 — Forty Seconds Later).

Checks that each case stays within a practical tool-call and wall-time budget
(default: <= 8 tool calls and <= 10.0 seconds per case).
Self-contained stdlib-only so `agents-cli eval grade` loads it directly.
"""

from __future__ import annotations

import datetime


def _ts(s: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))


def evaluate(instance: dict) -> dict:
    max_calls = int(instance.get("max_tool_calls", 8))
    max_secs = float(instance.get("max_seconds", 10.0))

    n_calls = 0
    times: list[datetime.datetime] = []
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for event in turn.get("events", []):
            if event.get("event_time"):
                times.append(_ts(event["event_time"]))
            for part in (event.get("content") or {}).get("parts") or []:
                if part.get("function_call"):
                    n_calls += 1

    secs = (max(times) - min(times)).total_seconds() if len(times) > 1 else 0.0
    over = []
    if n_calls > max_calls:
        over.append(f"{n_calls} tool calls > budget {max_calls}")
    if secs > max_secs:
        over.append(f"{secs:.1f}s > budget {max_secs:.1f}s")

    if over:
        return {"score": 0.0, "explanation": f"over budget: {'; '.join(over)}"}
    return {
        "score": 1.0,
        "explanation": f"lean: {n_calls} calls (<= {max_calls}), {secs:.1f}s (<= {max_secs:.1f}s)",
    }
