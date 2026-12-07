#!/usr/bin/env python3
"""Record the three trajectories the "One trajectory, multiple judges" page scores.

Runs three agent versions live on one request each and saves what they did to data/saved_trajectories.json:
  truffle   day-one agent, Hannah's birthday      (wrong gift, kind note)
  boastful  boastful agent, Hannah's birthday     (right gift, invented claims)
  careful   cycle-3 agent, Hannah's birthday      (right gift, grounded note)

Usage: .venv/bin/python scripts/record_trajectories.py
Re-run until each trajectory shows the behaviour in its label; the script prints what each one did.
"""
from __future__ import annotations

import asyncio
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")

from server.api import eval_api  # noqa: E402

PLAN = [
    ("truffle", "Wrong gift, kind note", "day_one", "train8", "tr01_hannah_birthday"),
    ("boastful", "Right gift, invented claims", "boastful_salesperson", "l06_grounding4", "sq06_tr01_hannah_birthday"),
    ("careful", "Right gift, grounded note", "cycle3_gift_history", "train8", "tr01_hannah_birthday"),
]


async def main() -> None:
    out = []
    for tid, label, variant, split, case_id in PLAN:
        case = next(c for c in eval_api._load_dataset_cases(split) if c["eval_case_id"] == case_id)
        if "lands" not in case:  # grounding cases carry no lands/returns; borrow them from the same request in train8
            twin = next(c for c in eval_api._load_dataset_cases("train8") if c["eval_case_id"] == "tr01_hannah_birthday")
            case = {**case, "lands": twin["lands"], "returns": twin["returns"]}
        agent, agent_label, _ = eval_api._resolve_agent("variant", variant, None)
        res = await eval_api._run_case_live(
            agent, case, eval_api.ref_kept_grader, eval_api.ref_receipt_grader, split, asyncio.Semaphore(1), keep_instance=True
        )
        print(f"{tid:9s} {agent_label}: ordered {res['ordered_pid']} | kept {res['kept']['score']} | "
              f"tools {[t['name'] for t in res['tool_calls']]}\n          reply: {res['reply'][:200]!r}")
        out.append({"id": tid, "label": label, "agent": variant, "instance": res["instance"]})
    path = ROOT / "data" / "saved_trajectories.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f"wrote {path} ({path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    asyncio.run(main())
