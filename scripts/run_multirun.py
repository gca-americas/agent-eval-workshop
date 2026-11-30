"""Combine k repeated runs into pass_rate, pass@k ('can it?'), and pass^k ('every time?').

Used in Level 4 ("Ask Twice"). Reads existing run directories produced by
`scripts/run_variant.sh` (e.g. r1, r2, r3) without requiring re-inference.

Usage:
    python3 scripts/run_multirun.py <dataset.json> <run_dir_1> <run_dir_2> [run_dir_3 ...]
"""

from __future__ import annotations

import glob
import json
import math
import pathlib
import sys


def _comb(n: int, k: int) -> int:
    return math.comb(n, k) if 0 <= k <= n else 0


def pass_at_k(n: int, c: int, k: int) -> float:
    """Probability at least 1 of k draws passes, given c passes in n trials."""
    if n < k or k <= 0:
        return 0.0
    return 1.0 - (_comb(n - c, k) / _comb(n, k))


def pass_hat_k(n: int, c: int, k: int) -> float:
    """Probability ALL k draws pass, given c passes in n trials."""
    if n < k or k <= 0:
        return 0.0
    return _comb(c, k) / _comb(n, k)


def _scores_from_dir(run_dir: pathlib.Path, metric: str = "kept") -> dict[str, bool]:
    traces = json.loads((run_dir / "traces.json").read_text())["eval_cases"]
    rfs = sorted(glob.glob(str(run_dir / "grade" / "results_*.json")))
    if not rfs:
        return {}
    graded = json.loads(pathlib.Path(rfs[-1]).read_text())["eval_case_results"]
    out: dict[str, bool] = {}
    for case, res in zip(traces, graded):
        m = res["response_candidate_results"][0]["metric_results"].get(metric) or {}
        out[case["eval_case_id"]] = (m.get("score") or 0.0) >= 1.0
    return out


def main() -> int:
    if len(sys.argv) < 4:
        print("Usage: python3 scripts/run_multirun.py <dataset.json> <run_dir_1> <run_dir_2> [...]", file=sys.stderr)
        return 2
    dataset_path = pathlib.Path(sys.argv[1])
    run_dirs = [pathlib.Path(p) for p in sys.argv[2:]]
    k = len(run_dirs)
    case_ids = [c["eval_case_id"] for c in json.loads(dataset_path.read_text())["eval_cases"]]
    runs = [_scores_from_dir(d) for d in run_dirs]

    print(f"\nCombining k={k} runs over {len(case_ids)} cases ({dataset_path.name}):\n")
    print(f"{'Case':26s} | {'Passed':8s} | {'pass_rate':9s} | {f'pass@{k}':7s} | {f'pass^{k}':7s}")
    print("-" * 70)
    pr_sum = pat_sum = phat_sum = 0.0
    for cid in case_ids:
        c = sum(1 for r in runs if r.get(cid, False))
        pr = c / k
        pat = pass_at_k(k, c, k)
        phat = pass_hat_k(k, c, k)
        pr_sum += pr
        pat_sum += pat
        phat_sum += phat
        print(f"{cid:26s} | {c}/{k:<6d} | {pr:8.0%}  | {pat:6.0%}  | {phat:6.0%}")
    n = len(case_ids)
    print("-" * 70)
    print(f"{'OVERALL MEAN':26s} |          | {pr_sum/n:8.0%}  | {pat_sum/n:6.0%}  | {phat_sum/n:6.0%}")
    print(f"\nRead it simply: pass@{k} asks 'can it work once?'; pass^{k} asks 'does it work every time?'\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
