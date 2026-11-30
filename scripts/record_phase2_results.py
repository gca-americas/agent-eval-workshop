"""Aggregate 3-run Phase 2 measurements from artifacts/runs/ into results/phase2_climb.json
and results/PHASE2_MEASUREMENTS.md.

Usage:
    python3 scripts/record_phase2_results.py
"""

from __future__ import annotations

import datetime
import glob
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
VARIANTS = [
    "day_one",
    "cycle1_profile",
    "cycle2_details_and_filters",
    "cycle3_gift_history",
]
SPLITS = ["train8", "holdout8"]
RUNS = ["r1", "r2", "r3"]
MODEL = "gemini-3.5-flash-lite"


def _ts(s: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))


def _read_run(dataset_path: pathlib.Path, run_dir: pathlib.Path) -> dict:
    expected = [c["eval_case_id"] for c in json.loads(dataset_path.read_text())["eval_cases"]]
    traces = json.loads((run_dir / "traces.json").read_text())["eval_cases"]
    rfs = sorted(glob.glob(str(run_dir / "grade" / "results_*.json")))
    graded = json.loads(pathlib.Path(rfs[-1]).read_text())["eval_case_results"] if rfs else []

    scores, calls, secs = {}, [], []
    for i, case in enumerate(traces):
        n_calls, times = 0, []
        for turn in case["agent_data"]["turns"]:
            for ev in turn["events"]:
                if ev.get("event_time"):
                    times.append(_ts(ev["event_time"]))
                n_calls += sum(
                    1 for p in (ev.get("content") or {}).get("parts") or [] if p.get("function_call")
                )
        calls.append(n_calls)
        secs.append((max(times) - min(times)).total_seconds() if len(times) > 1 else 0.0)
        if i < len(graded):
            m = graded[i]["response_candidate_results"][0]["metric_results"].get("kept") or {}
            scores[case["eval_case_id"]] = float(m.get("score") or 0.0)

    ran = [c for c in expected if c in scores]
    dropped = [c for c in expected if c not in scores]
    kept_n = sum(1 for c in ran if scores[c] >= 1.0)
    return {
        "run_dir": str(run_dir.relative_to(ROOT)),
        "expected": len(expected),
        "ran": len(ran),
        "dropped": dropped,
        "kept": kept_n,
        "mean_calls": round(sum(calls) / len(calls), 2) if calls else 0.0,
        "mean_sec": round(sum(secs) / len(secs), 2) if secs else 0.0,
        "per_case": {cid: scores.get(cid, 0.0) >= 1.0 for cid in expected},
    }


def main() -> int:
    out: dict = {"model": MODEL, "recorded_at": datetime.datetime.now(datetime.UTC).isoformat()}
    for split in SPLITS:
        ds_path = ROOT / "tests" / "eval" / "datasets" / f"{split}.json"
        out[split] = {}
        for variant in VARIANTS:
            run_stats = []
            for r in RUNS:
                rd = ROOT / "artifacts" / "runs" / f"{variant}__{MODEL}__{split}__{r}"
                if not (rd / "traces.json").exists():
                    raise FileNotFoundError(f"Missing run: {rd}")
                run_stats.append(_read_run(ds_path, rd))
            kepts = [x["kept"] for x in run_stats]
            case_ids = list(run_stats[0]["per_case"].keys())
            pass_at_3 = sum(
                1 for cid in case_ids if any(x["per_case"][cid] for x in run_stats)
            ) / len(case_ids)
            pass_hat_3 = sum(
                1 for cid in case_ids if all(x["per_case"][cid] for x in run_stats)
            ) / len(case_ids)
            out[split][variant] = {
                "num_runs": len(run_stats),
                "dropped_cases": sum(len(x["dropped"]) for x in run_stats),
                "kept_per_run": kepts,
                "mean_kept": round(sum(kepts) / len(kepts), 2),
                "min_kept": min(kepts),
                "max_kept": max(kepts),
                "spread": max(kepts) - min(kepts),
                "pass_at_3": round(pass_at_3, 4),
                "pass_hat_3": round(pass_hat_3, 4),
                "mean_calls": round(sum(x["mean_calls"] for x in run_stats) / len(run_stats), 2),
                "mean_sec": round(sum(x["mean_sec"] for x in run_stats) / len(run_stats), 2),
                "runs": run_stats,
            }

    res_dir = ROOT / "results"
    res_dir.mkdir(exist_ok=True)
    (res_dir / "phase2_climb.json").write_text(json.dumps(out, indent=2) + "\n")

    lines = [
        "# Phase 2 Measured Climb (3 Runs per Cell)",
        "",
        f"Model: `{MODEL}` · Pins: `agents-cli==1.16.0`, `google-adk==2.15.1`",
        "",
    ]
    for split in SPLITS:
        lines.append(f"## `{split}.json` (8 cases × 3 runs = 24 case executions per stage)")
        lines.append("")
        lines.append("| Stage | Mean kept / 8 | Runs (`r1, r2, r3`) | Spread | `pass@3` | `pass^3` | Calls/case | Sec/case | Dropped |")
        lines.append("|---|---:|---|---:|---:|---:|---:|---:|---:|")
        for v in VARIANTS:
            s = out[split][v]
            rstr = ", ".join(str(x) for x in s["kept_per_run"])
            lines.append(
                f"| `{v}` | **{s['mean_kept']:.2f} / 8** | {rstr} | {s['spread']} | "
                f"{s['pass_at_3']:.0%} | {s['pass_hat_3']:.0%} | {s['mean_calls']:.1f} | {s['mean_sec']:.1f} s | {s['dropped_cases']} |"
            )
        lines.append("")

    (res_dir / "PHASE2_MEASUREMENTS.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    sys.exit(main())
