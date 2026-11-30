#!/usr/bin/env bash
# Single-command Phase 2 verification for Hearth & Ribbon Agent Eval Workshop.
# Checks: world invariants, brand denylist, Workbench hole registry, unit tests,
# prebaked GEPA artifacts (Levels 13 & 14), and recorded 3-run climb results.
set -euo pipefail
cd "$(dirname "$0")"

PY=".venv/bin/python"
[ -x "$PY" ] || PY="python3"

echo "1/5 · Verifying world, 200-item SQLite catalog, brand denylist & naive baselines..."
"$PY" scripts/verify_world.py

echo ""
echo "2/5 · Verifying Workbench hole registry & starter/ sync..."
"$PY" checks/verify_holes.py

echo ""
echo "3/5 · Running unit tests..."
"$PY" -m pytest tests/unit -v

echo ""
echo "4/5 · Checking all 11 route LESSON.md files and prebaked GEPA runs..."
"$PY" - << 'EOF'
import json, pathlib, sys
required_levels = [
    "01_day_one",
    "02_the_first_judge",
    "03_the_receipt",
    "04_ask_twice",
    "05_the_stylish_friend",
    "11_study_group_and_surprise_guests",
    "12_fix_one_thing",
    "13_let_the_loop_drive",
    "14_teaching_to_the_test",
    "15_the_door",
    "16_out_in_the_world",
]
for lv in required_levels:
    p = pathlib.Path("levels") / lv / "LESSON.md"
    assert p.exists() and p.stat().st_size > 100, f"missing or empty {p}"
for lv in ("13_let_the_loop_drive", "14_teaching_to_the_test"):
    sp = pathlib.Path("levels") / lv / "prebaked" / "summary.json"
    assert sp.exists(), f"missing {sp}"
    d = json.loads(sp.read_text())
    assert "optimized_prompt" in d and "holdout_after" in d, f"incomplete prebake in {sp}"
print(f"  ✓ all {len(required_levels)} route LESSON.md files + Level 13 & 14 prebaked summaries verified")
EOF

echo ""
echo "5/5 · Checking 3-run climb measurements in results/phase2_climb.json..."
"$PY" - << 'EOF'
import json, pathlib
rp = pathlib.Path("results/phase2_climb.json")
assert rp.exists(), f"missing {rp}"
data = json.loads(rp.read_text())
for split in ("train8", "holdout8"):
    stages = data[split]
    means = [stages[v]["mean_kept"] for v in ("day_one", "cycle1_profile", "cycle2_details_and_filters", "cycle3_gift_history")]
    for v in ("day_one", "cycle1_profile", "cycle2_details_and_filters", "cycle3_gift_history"):
        assert stages[v]["num_runs"] >= 3, f"{split}/{v} has <3 runs"
        assert stages[v]["dropped_cases"] == 0, f"{split}/{v} dropped cases!"
    assert means[0] < means[-1] and means[-1] >= 7.5, f"{split} did not climb cleanly: {means}"
    print(f"  ✓ {split:8s} 3-run climb: " + " -> ".join(f"{m:.1f}/8" for m in means) + " (0 dropped)")
EOF

echo ""
echo "VERIFY.SH PASSED — Phase 2 is green!"
