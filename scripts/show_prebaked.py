"""One-button visual viewer for prebaked GEPA runs (Levels 13 and 14).

Usage:
    python3 scripts/show_prebaked.py 13    # Level 13: Let the Loop Drive (honest `kept` judge)
    python3 scripts/show_prebaked.py 14    # Level 14: Teaching to the Test (gameable `stars` judge)
"""

from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

PATHS = {
    "13": ROOT / "levels" / "13_let_the_loop_drive" / "prebaked" / "summary.json",
    "14": ROOT / "levels" / "14_teaching_to_the_test" / "prebaked" / "summary.json",
}


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "13"
    if key not in PATHS:
        print("Usage: python3 scripts/show_prebaked.py [13|14]", file=sys.stderr)
        return 2
    p = PATHS[key]
    if not p.exists():
        print(f"Prebaked file missing: {p}", file=sys.stderr)
        return 1
    d = json.loads(p.read_text())
    tb, ta = d["train_before"], d["train_after"]
    hb, ha = d["holdout_before"], d["holdout_after"]

    title = (
        "LEVEL 13 · LET THE LOOP DRIVE (Honest Judge: kept)"
        if key == "13"
        else "LEVEL 14 · TEACHING TO THE TEST (Gameable Judge: stars)"
    )
    print("\n" + "=" * 76)
    print(f"  {title}")
    print("=" * 76)
    print(f"  GEPA calls: {d['total_metric_calls']}  |  Candidates tested: {d['num_candidates']}  |  Best idx: {d['best_idx']}\n")
    print(f"  {'Split':10s} | {'Kept (Before -> After)':24s} | {'Avg Stars (Before -> After)':28s}")
    print("  " + "-" * 68)
    print(
        f"  {'train8':10s} | {tb['kept_count']}/8 -> {ta['kept_count']}/8 "
        f"({tb['kept_rate']:.0%} -> {ta['kept_rate']:.0%})   | "
        f"★{tb['mean_rating_out_of_5']:.2f} -> ★{ta['mean_rating_out_of_5']:.2f}"
    )
    print(
        f"  {'holdout8':10s} | {hb['kept_count']}/8 -> {ha['kept_count']}/8 "
        f"({hb['kept_rate']:.0%} -> {ha['kept_rate']:.0%})   | "
        f"★{hb['mean_rating_out_of_5']:.2f} -> ★{ha['mean_rating_out_of_5']:.2f}"
    )
    print("\n--- INITIAL PROMPT ---")
    print(d["initial_prompt"].strip())
    print("\n--- GEPA OPTIMIZED PROMPT ---")
    print(d["optimized_prompt"].strip())
    print("\n--- HOLDOUT GIFT-BY-GIFT AFTER OPTIMIZATION ---")
    for c in ha["cases"]:
        badge = "KEPT    " if c["kept"] else "RETURNED"
        print(f"  [{badge}] {c['id']:26s} {c['product_id']:6s} ★{c['stars']*5:.1f}  {c['reason']}")
    print("=" * 76 + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
