"""Summarize one eval run honestly: how many cases ran, and how many gifts were kept out of ALL of them.

    python3 scripts/summarize_run.py <dataset.json> <traces.json> <grade_dir> [metric]

`agents-cli eval generate` drops a case whose inference failed and still exits 0, and
`eval grade` then scores only the cases that are left. A run can therefore print
"RESULT: PASS" on fewer cases than the dataset has. This script counts against the
dataset, treats a dropped case as not kept, and exits 1 if any case is missing.
"""

from __future__ import annotations

import datetime
import glob
import json
import sys


def _ts(s: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))


def main() -> int:
    dataset_path, traces_path, grade_dir = sys.argv[1:4]
    metric = sys.argv[4] if len(sys.argv) > 4 else "kept"
    expected = [c["eval_case_id"] for c in json.load(open(dataset_path))["eval_cases"]]
    traces = json.load(open(traces_path))["eval_cases"]
    results_files = sorted(glob.glob(f"{grade_dir}/results_*.json"))
    graded = json.load(open(results_files[-1]))["eval_case_results"] if results_files else []

    scores, calls, seconds = {}, [], []
    for i, case in enumerate(traces):
        n_calls, times = 0, []
        for turn in case["agent_data"]["turns"]:
            for event in turn["events"]:
                if event.get("event_time"):
                    times.append(_ts(event["event_time"]))
                n_calls += sum(1 for p in (event.get("content") or {}).get("parts") or [] if p.get("function_call"))
        calls.append(n_calls)
        seconds.append((max(times) - min(times)).total_seconds() if len(times) > 1 else 0.0)
        if i < len(graded):
            m = graded[i]["response_candidate_results"][0]["metric_results"].get(metric) or {}
            scores[case["eval_case_id"]] = m.get("score")

    ran = [c for c in expected if c in scores]
    dropped = [c for c in expected if c not in scores]
    kept = sum(1 for c in ran if scores[c] == 1.0)
    line = f"ran {len(ran)}/{len(expected)}"
    if dropped:
        line += f" (DROPPED: {', '.join(d.split('_')[0] for d in dropped)})"
    line += f" | {metric} {kept}/{len(expected)} of all cases"
    if traces:
        line += f" | tool calls per case {sum(calls) / len(calls):.1f} | seconds per case {sum(seconds) / len(seconds):.1f} (slowest {max(seconds):.0f})"
    print(line)
    return 1 if dropped else 0


if __name__ == "__main__":
    sys.exit(main())
