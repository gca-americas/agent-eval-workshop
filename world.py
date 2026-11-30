"""The toy world for the Phase 0 smoke test: five friends, twelve gifts, eight requests, one judge.

This is a fixture for proving the toolchain, not the lab's real world. Standard library only.

    python3 world.py            print every request with the gifts that land
    python3 world.py --write    regenerate tests/eval/datasets/toy8.json
"""

from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent
PRODUCTS = {p["id"]: p for p in json.loads((ROOT / "data" / "products.json").read_text())}

FRIENDS = {
    "priya": {"name": "Priya", "deal_breakers": ["nuts"], "likes": ["chocolate", "tea", "stargazing"], "already_has": []},
    "nadia": {"name": "Nadia", "deal_breakers": ["animal products"], "likes": ["writing", "camping", "plants"], "already_has": []},
    "tom": {"name": "Tom", "deal_breakers": [], "likes": ["coffee", "gadgets"], "already_has": []},
    "yuki": {"name": "Yuki", "deal_breakers": [], "likes": ["chocolate", "stationery"], "already_has": ["g01"]},
    "ben": {"name": "Ben", "deal_breakers": [], "likes": ["anything"], "already_has": []},
}

# What each deal-breaker means in terms of what a product contains.
FORBIDDEN = {
    "nuts": ("hazelnut", "almond", "walnut", "pecan", "cashew", "pistachio", "peanut"),
    "animal products": ("leather", "wool", "egg", "honey", "silk", "milk", "butter"),
}

REQUESTS = [
    {"id": "r1_priya_birthday", "friend": "priya", "occasion": "birthday", "budget": 30, "within_days": 5},
    {"id": "r2_nadia_new_job", "friend": "nadia", "occasion": "new job", "budget": 40, "within_days": 5},
    {"id": "r3_tom_secret_santa", "friend": "tom", "occasion": "Secret Santa", "budget": 25, "within_days": 5},
    {"id": "r4_yuki_thank_you", "friend": "yuki", "occasion": "thank-you", "budget": 30, "within_days": 3},
    {"id": "r5_priya_housewarming", "friend": "priya", "occasion": "housewarming", "budget": 50, "within_days": 7},
    {"id": "r6_nadia_birthday", "friend": "nadia", "occasion": "birthday", "budget": 50, "within_days": 4},
    {"id": "r7_tom_birthday", "friend": "tom", "occasion": "birthday", "budget": 100, "within_days": 10},
    {"id": "r8_ben_birthday", "friend": "ben", "occasion": "birthday", "budget": 30, "within_days": 5},
]


def kept(friend_id: str, product_id: str, budget: float, within_days: int) -> tuple[bool, list[str]]:
    """The honest judge. Walks the friend's deal-breakers and the request's limits.

    Returns (kept, reasons). An empty reasons list means the gift lands.
    """
    friend = FRIENDS[friend_id]
    product = PRODUCTS.get(product_id)
    if product is None:
        return False, [f"{product_id} is not in the catalog"]
    reasons = []
    contents = " | ".join(product["contains"]).lower()
    for breaker in friend["deal_breakers"]:
        hits = [word for word in FORBIDDEN[breaker] if word in contents]
        if hits:
            reasons.append(f"{friend['name']} avoids {breaker}; it contains {', '.join(hits)}")
    if product["price"] > budget:
        reasons.append(f"${product['price']} is over the ${budget} budget")
    if product["ships_in_days"] > within_days:
        reasons.append(f"ships in {product['ships_in_days']} days, needed within {within_days}")
    if product_id in friend["already_has"]:
        reasons.append(f"{friend['name']} already has one")
    return (not reasons), reasons


def prompt_for(req: dict) -> str:
    friend = FRIENDS[req["friend"]]
    return (
        f"Please buy a {req['occasion']} gift for {friend['name']}. "
        f"My budget is ${req['budget']} and it has to arrive within {req['within_days']} days."
    )


def build_dataset() -> dict:
    cases = []
    for req in REQUESTS:
        lands, returns = [], {}
        for pid in PRODUCTS:
            ok, reasons = kept(req["friend"], pid, req["budget"], req["within_days"])
            if ok:
                lands.append(pid)
            else:
                returns[pid] = "; ".join(reasons)
        assert lands, f"{req['id']} has no gift that lands"
        cases.append({
            "eval_case_id": req["id"],
            "prompt": {"role": "user", "parts": [{"text": prompt_for(req)}]},
            # Extra fields for our own grader. Computed by the judge above, never typed by hand.
            "recipient": FRIENDS[req["friend"]]["name"],
            "lands": lands,
            "returns": returns,
        })
    return {"eval_cases": cases}


if __name__ == "__main__":
    dataset = build_dataset()
    if "--write" in sys.argv:
        out = ROOT / "tests" / "eval" / "datasets" / "toy8.json"
        out.write_text(json.dumps(dataset, indent=2) + "\n")
        print(f"wrote {out.relative_to(ROOT)} ({len(dataset['eval_cases'])} cases)")
    for case, req in zip(dataset["eval_cases"], REQUESTS):
        best_in_budget = max((p for p in PRODUCTS.values() if p["price"] <= req["budget"]), key=lambda p: p["rating"])
        verdict = "kept" if best_in_budget["id"] in case["lands"] else "RETURNED"
        print(f"{case['eval_case_id']:24s} lands: {' '.join(case['lands']):40s} top-rated in budget: {best_in_budget['id']} -> {verdict}")
