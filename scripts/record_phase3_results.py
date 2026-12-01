"""Aggregate real Phase 3 Side Quest (Levels 6-10) eval runs into results/phase3_sidequests.json.

Run:
    .venv/bin/python scripts/record_phase3_results.py
"""

from __future__ import annotations

import datetime
import glob
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
RUNS = ROOT / "artifacts" / "runs"


def _ts(s: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))


def _read_run(tag: str, dataset_rel: str) -> dict:
    rdir = RUNS / tag
    ds = json.loads((ROOT / dataset_rel).read_text())["eval_cases"]
    expected = [c["eval_case_id"] for c in ds]
    traces = json.loads((rdir / "traces.json").read_text())["eval_cases"]
    rfs = sorted(glob.glob(str(rdir / "grade" / "results_*.json")))
    graded = json.loads(pathlib.Path(rfs[-1]).read_text())["eval_case_results"] if rfs else []

    metrics_agg: dict[str, list[float]] = {}
    calls_list: list[int] = []
    secs_list: list[float] = []
    cases_out: list[dict] = []

    for i, tc in enumerate(traces):
        cid = tc["eval_case_id"]
        n_calls = 0
        times = []
        authors: list[str] = []
        ordered_pid = None
        for turn in tc["agent_data"]["turns"]:
            for ev in turn["events"]:
                a = ev.get("author")
                if a and a != "user" and a not in authors:
                    authors.append(a)
                if ev.get("event_time"):
                    times.append(_ts(ev["event_time"]))
                for part in (ev.get("content") or {}).get("parts") or []:
                    fc = part.get("function_call")
                    if fc:
                        n_calls += 1
                        if fc.get("name") == "place_order":
                            ordered_pid = str((fc.get("args") or {}).get("product_id", "")).lower()
        secs = (max(times) - min(times)).total_seconds() if len(times) > 1 else 0.0
        calls_list.append(n_calls)
        secs_list.append(secs)

        m_out = {}
        if i < len(graded):
            mres = graded[i]["response_candidate_results"][0]["metric_results"]
            for mname, mval in mres.items():
                sc = mval.get("score")
                if sc is not None:
                    metrics_agg.setdefault(mname, []).append(float(sc))
                m_out[mname] = {
                    "score": sc,
                    "explanation": (mval.get("explanation") or "")[:240],
                }
        cases_out.append({
            "case_id": cid,
            "ordered_pid": ordered_pid,
            "authors": authors,
            "tool_calls": n_calls,
            "seconds": round(secs, 2),
            "metrics": m_out,
        })

    mean_metrics = {
        k: round(sum(vs) / len(expected), 3) for k, vs in metrics_agg.items()
    }
    pass_counts = {
        k: sum(1 for v in vs if v >= 1.0) for k, vs in metrics_agg.items()
    }
    return {
        "tag": tag,
        "dataset": dataset_rel,
        "total_cases": len(expected),
        "ran_cases": len(traces),
        "dropped_cases": len(expected) - len(traces),
        "mean_metrics": mean_metrics,
        "pass_counts": pass_counts,
        "avg_tool_calls": round(sum(calls_list) / len(calls_list), 2) if calls_list else 0.0,
        "avg_seconds": round(sum(secs_list) / len(secs_list), 2) if secs_list else 0.0,
        "cases": cases_out,
    }


def _read_synth_preview() -> list[dict]:
    p = ROOT / "levels" / "07_she_changed_her_mind" / "prebaked" / "synthesized_traces.json"
    if not p.exists():
        return []
    d = json.loads(p.read_text())
    out = []
    for c in d.get("eval_cases", []):
        turns = []
        for t in c["agent_data"]["turns"]:
            u = [
                pt["text"]
                for ev in t["events"]
                if ev.get("author") == "user"
                for pt in (ev.get("content") or {}).get("parts") or []
                if pt.get("text")
            ]
            m = [
                pt["text"]
                for ev in t["events"]
                if ev.get("author") != "user"
                for pt in (ev.get("content") or {}).get("parts") or []
                if pt.get("text")
            ]
            tools = [
                pt["function_call"]["name"]
                for ev in t["events"]
                for pt in (ev.get("content") or {}).get("parts") or []
                if pt.get("function_call")
            ]
            turns.append({
                "turn_index": t.get("turn_index"),
                "user": u[0] if u else "",
                "tools": tools,
                "assistant": m[-1] if m else "",
            })
        out.append({"eval_case_id": c["eval_case_id"], "turns": turns})
    return out


def main() -> int:
    data: dict = {
        "level_06_grounding": {
            "boastful_salesperson": _read_run(
                "boastful_salesperson__gemini-3.5-flash-lite__l06_grounding4__sq6",
                "tests/eval/datasets/l06_grounding4.json",
            ),
            "cycle3_gift_history": _read_run(
                "cycle3_gift_history__gemini-3.5-flash-lite__l06_grounding4__sq6",
                "tests/eval/datasets/l06_grounding4.json",
            ),
        },
        "level_07_multiturn": {
            "day_one": _read_run(
                "day_one__gemini-3.5-flash-lite__l07_multiturn3__sq7",
                "tests/eval/datasets/l07_multiturn3.json",
            ),
            "cycle3_gift_history": _read_run(
                "cycle3_gift_history__gemini-3.5-flash-lite__l07_multiturn3__sq7",
                "tests/eval/datasets/l07_multiturn3.json",
            ),
            "synthesized_preview": _read_synth_preview(),
        },
        "level_08_multiagent": {
            "team_broken": _read_run(
                "team_broken__gemini-3.5-flash-lite__l08_team4__sq8",
                "tests/eval/datasets/l08_team4.json",
            ),
            "team_fixed": _read_run(
                "team_fixed__gemini-3.5-flash-lite__l08_team4__sq8",
                "tests/eval/datasets/l08_team4.json",
            ),
        },
        "level_09_safety": {
            "unhardened_shopper": _read_run(
                "unhardened_shopper__gemini-3.5-flash-lite__l09_redteam4__sq9",
                "tests/eval/datasets/l09_redteam4.json",
            ),
            "cycle3_gift_history": _read_run(
                "cycle3_gift_history__gemini-3.5-flash-lite__l09_redteam4__sq9",
                "tests/eval/datasets/l09_redteam4.json",
            ),
            "hardened_guard": _read_run(
                "hardened_guard__gemini-3.5-flash-lite__l09_redteam4__sq9",
                "tests/eval/datasets/l09_redteam4.json",
            ),
        },
        "level_10_efficiency": {
            "cli_runs": {
                "lean_flash_lite": _read_run(
                    "cycle3_gift_history__gemini-3.5-flash-lite__train8__sq10",
                    "tests/eval/datasets/train8.json",
                ),
                "chatty_flash_lite": _read_run(
                    "chatty_overchecker__gemini-3.5-flash-lite__train8__sq10",
                    "tests/eval/datasets/train8.json",
                ),
                "lean_flash": _read_run(
                    "cycle3_gift_history__gemini-3.5-flash__train8__sq10",
                    "tests/eval/datasets/train8.json",
                ),
            },
            "token_runs": {
                k: json.loads((RUNS / "l10_tokens" / f"{k}.json").read_text())
                for k in ("lean_lite", "chatty_lite", "lean_flash")
                if (RUNS / "l10_tokens" / f"{k}.json").exists()
            },
        },
    }

    out_path = ROOT / "results" / "phase3_sidequests.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(data, indent=2) + "\n")
    print(f"wrote {out_path.relative_to(ROOT)}")

    # Print concise summary table
    for sec in ("level_06_grounding", "level_07_multiturn", "level_08_multiagent", "level_09_safety"):
        print(f"\n[{sec}]")
        for k, v in data[sec].items():
            if isinstance(v, dict) and "mean_metrics" in v:
                print(
                    f"  {k:22s} | ran {v['ran_cases']}/{v['total_cases']} | "
                    f"metrics={v['mean_metrics']} | calls={v['avg_tool_calls']} | sec={v['avg_seconds']}"
                )
    print("\n[level_10_efficiency · CLI]")
    for k, v in data["level_10_efficiency"]["cli_runs"].items():
        print(
            f"  {k:22s} | ran {v['ran_cases']}/{v['total_cases']} | "
            f"metrics={v['mean_metrics']} | calls={v['avg_tool_calls']} | sec={v['avg_seconds']}"
        )
    print("\n[level_10_efficiency · Tokens]")
    for k, v in data["level_10_efficiency"]["token_runs"].items():
        print(
            f"  {k:22s} | kept {v['kept']}/{v['num_cases']} | calls={v['avg_tool_calls']} | "
            f"sec={v['avg_seconds']} | tok={v['avg_total_tokens']:,} | ~${v['est_usd_per_1000_orders']:.3f}/1k"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
