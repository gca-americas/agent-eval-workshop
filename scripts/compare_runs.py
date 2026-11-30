"""Readable side-by-side comparison of two eval runs (replaces raw 750 KB JSON diff).

Usage:
    python3 scripts/compare_runs.py <before_run_dir> <after_run_dir> [metric]

Example:
    python3 scripts/compare_runs.py \
      artifacts/runs/day_one__gemini-3.5-flash-lite__train8__r1 \
      artifacts/runs/cycle1_profile__gemini-3.5-flash-lite__train8__r1
"""

from __future__ import annotations

import glob
import json
import pathlib
import sys


def _load_run(run_dir: pathlib.Path, metric: str) -> dict[str, dict]:
    traces = json.loads((run_dir / "traces.json").read_text())["eval_cases"]
    rfs = sorted(glob.glob(str(run_dir / "grade" / "results_*.json")))
    if not rfs:
        raise FileNotFoundError(f"No grade/results_*.json found in {run_dir}")
    graded = json.loads(pathlib.Path(rfs[-1]).read_text())["eval_case_results"]
    out: dict[str, dict] = {}
    for case, res in zip(traces, graded):
        m = res["response_candidate_results"][0]["metric_results"].get(metric) or {}
        calls = sum(
            1
            for t in case["agent_data"]["turns"]
            for e in t["events"]
            for p in (e.get("content") or {}).get("parts") or []
            if p.get("function_call")
        )
        out[case["eval_case_id"]] = {
            "score": m.get("score", 0.0) or 0.0,
            "explanation": m.get("explanation", ""),
            "calls": calls,
        }
    return out


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: python3 scripts/compare_runs.py <before_dir> <after_dir> [metric]", file=sys.stderr)
        return 2
    before_dir = pathlib.Path(sys.argv[1])
    after_dir = pathlib.Path(sys.argv[2])
    metric = sys.argv[3] if len(sys.argv) > 3 else "kept"

    before = _load_run(before_dir, metric)
    after = _load_run(after_dir, metric)
    ids = sorted(set(before) | set(after))

    b_pass = sum(1 for k in ids if before.get(k, {}).get("score", 0) >= 1.0)
    a_pass = sum(1 for k in ids if after.get(k, {}).get("score", 0) >= 1.0)
    fixed, regressed = 0, 0

    print(f"\nBEFORE: {before_dir.name}  ({b_pass}/{len(ids)} {metric})")
    print(f"AFTER : {after_dir.name}  ({a_pass}/{len(ids)} {metric})\n")
    print(f"{'Case':26s} | {'Before':8s} | {'After':8s} | {'Delta':10s} | After reason")
    print("-" * 104)
    for cid in ids:
        bs = before.get(cid, {}).get("score")
        as_ = after.get(cid, {}).get("score")
        b_lbl = "MISSING" if bs is None else ("KEPT" if bs >= 1.0 else "RETURNED")
        a_lbl = "MISSING" if as_ is None else ("KEPT" if as_ >= 1.0 else "RETURNED")
        if b_lbl != "KEPT" and a_lbl == "KEPT":
            delta = "+ FIXED"
            fixed += 1
        elif b_lbl == "KEPT" and a_lbl != "KEPT":
            delta = "! REGRESS"
            regressed += 1
        else:
            delta = "same"
        why = after.get(cid, {}).get("explanation", "(missing)")
        print(f"{cid:26s} | {b_lbl:8s} | {a_lbl:8s} | {delta:10s} | {why}")

    print("-" * 104)
    print(f"SCOREBOARD: {b_pass}/{len(ids)} -> {a_pass}/{len(ids)}  (+{fixed} fixed, -{regressed} regressed)\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
