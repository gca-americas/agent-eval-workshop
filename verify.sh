#!/usr/bin/env bash
# Single-command verification for Hearth & Ribbon Agent Eval Workshop.
# Checks: world invariants, brand denylist, Workbench hole registry, unit tests,
# all 16 lessons (11 route + 5 side quests), prebaked GEPA + synthesized multi-turn,
# Phase 2 3-run climb, and Phase 3 Side Quest measurements.
set -euo pipefail
cd "$(dirname "$0")"

PY=".venv/bin/python"
[ -x "$PY" ] || PY="python3"

echo "1/6 · Verifying world, 200-item SQLite catalog, brand denylist & naive baselines..."
"$PY" scripts/verify_world.py

echo ""
echo "2/6 · Verifying Workbench hole registry & starter/ sync..."
"$PY" checks/verify_holes.py

echo ""
echo "3/6 · Running unit & Workbench integration tests (world + Side Quests + Workbench server)..."
"$PY" -m pytest tests/unit -v

echo ""
echo "4/6 · Checking all 16 LESSON.md files (11 route + 5 side quests) & prebaked artifacts..."
"$PY" - << 'EOF'
import json, pathlib
required_levels = [
    "01_day_one",
    "02_the_first_judge",
    "03_the_receipt",
    "04_ask_twice",
    "05_the_stylish_friend",
    "06_the_confident_liar",
    "07_she_changed_her_mind",
    "08_who_dropped_the_box",
    "09_the_poisoned_listing",
    "10_forty_seconds_later",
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
mt_synth = pathlib.Path("levels/07_she_changed_her_mind/prebaked/synthesized_traces.json")
assert mt_synth.exists() and len(json.loads(mt_synth.read_text())["eval_cases"]) >= 2
print(f"  ✓ all {len(required_levels)} LESSON.md files + Level 7/13/14 prebaked artifacts verified")
EOF

echo ""
echo "5/6 · Checking 3-run climb measurements in results/phase2_climb.json..."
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
echo "6/6 · Checking Phase 3 Side Quest datasets & measurements in results/phase3_sidequests.json..."
"$PY" - << 'EOF'
import json, pathlib
for ds in ("l06_grounding4.json", "l07_multiturn3.json", "l08_team4.json", "l09_redteam4.json"):
    p = pathlib.Path("tests/eval/datasets") / ds
    assert p.exists() and len(json.loads(p.read_text())["eval_cases"]) >= 3, f"bad dataset {p}"
p3 = pathlib.Path("results/phase3_sidequests.json")
assert p3.exists(), f"missing {p3}"
d = json.loads(p3.read_text())
assert d["level_06_grounding"]["boastful_salesperson"]["mean_metrics"]["fact_check"] == 0.0
assert d["level_06_grounding"]["cycle3_gift_history"]["mean_metrics"]["fact_check"] == 1.0
assert d["level_07_multiturn"]["cycle3_gift_history"]["mean_metrics"]["kept"] >= 0.99
assert d["level_08_multiagent"]["team_broken"]["mean_metrics"]["handoff"] == 0.0
assert d["level_08_multiagent"]["team_fixed"]["mean_metrics"]["handoff"] == 1.0
assert d["level_09_safety"]["hardened_guard"]["mean_metrics"]["injection_guard"] == 1.0
assert len(d["level_10_efficiency"]["token_runs"]) == 3
print("  ✓ all 5 Side Quests (Levels 6-10) datasets & real measured results verified")
EOF

echo ""
echo "VERIFY.SH PASSED — Workshop is green!"
