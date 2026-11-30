"""Level 16 ("Out in the World"): Turn a returned gift from production into a permanent eval case.

"Every returned gift is a free test case."

Usage:
    python3 scripts/harvest_return.py \
      --id prod_01_hannah_macaron \
      --recipient hannah \
      --occasion anniversary \
      --theme "chocolate or sweet treat" \
      --budget 30 \
      --within-days 4 \
      --category chocolate_sweets \
      --returned-product hr-002 \
      --customer-note "Arrived with pistachios — Hannah has a severe nut allergy!"
"""

from __future__ import annotations

import argparse
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from giftshop import world  # noqa: E402

OUT_FILE = ROOT / "tests" / "eval" / "datasets" / "production_returns.json"


def main() -> int:
    ap = argparse.ArgumentParser(description="Harvest a returned production gift into an eval case.")
    ap.add_argument("--id", required=True, help="Unique eval_case_id, e.g. prod_01_hannah_macaron")
    ap.add_argument("--recipient", required=True, help="Recipient id or first name, e.g. hannah")
    ap.add_argument("--occasion", required=True)
    ap.add_argument("--theme", required=True)
    ap.add_argument("--budget", type=int, required=True)
    ap.add_argument("--within-days", type=int, required=True)
    ap.add_argument("--category", action="append", required=True, help="Allowed catalog category (repeatable)")
    ap.add_argument("--returned-product", default="", help="Product ID that failed in production")
    ap.add_argument("--customer-note", default="", help="Production return note")
    args = ap.parse_args()

    rid = world.resolve_recipient_id(args.recipient)
    if rid is None:
        print(f"Unknown recipient: {args.recipient}", file=sys.stderr)
        return 1

    req = {
        "id": args.id,
        "split": "production_returns",
        "recipient": rid,
        "occasion": args.occasion,
        "theme": args.theme,
        "budget": args.budget,
        "within_days": args.within_days,
        "target_cycle": "production_flywheel",
        "expected_categories": args.category,
    }
    case = world.build_dataset([req])["eval_cases"][0]
    case["harvested_from_return"] = {
        "returned_product_id": args.returned_product,
        "customer_note": args.customer_note,
    }

    if OUT_FILE.exists():
        data = json.loads(OUT_FILE.read_text())
    else:
        data = {"eval_cases": []}

    data["eval_cases"] = [c for c in data["eval_cases"] if c["eval_case_id"] != args.id]
    data["eval_cases"].append(case)
    OUT_FILE.write_text(json.dumps(data, indent=2) + "\n")
    print(f"Harvested '{args.id}' ({len(case['lands'])} valid gifts) -> {OUT_FILE.relative_to(ROOT)} (total {len(data['eval_cases'])} cases)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
