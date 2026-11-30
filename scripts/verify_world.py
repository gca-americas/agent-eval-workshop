"""Verify the Hearth & Ribbon Giftshop world and record the naive baseline.

Checks:
1. Catalog size (200 fictional items), schema completeness, SQLite FTS5 sync.
2. Brand denylist: ZERO real consumer brands in product names/brands/descriptions.
3. Brand-new cast check: ZERO Table for N character names.
4. Every one of the 16 requests (8 train + 8 holdout) has >= 2 landing gifts.
5. Cycle 2 filter traps: basic search hides valid gifts on tight-constraint cases;
   filtered search surfaces >= 2 valid gifts in top 8.
6. Cycle 3 repeat traps: top safe/in-budget/fast/in-stock match is in gift_history
   for every history-targeted case, with >= 2 non-repeat alternatives right below.
7. Naive baseline ("always pick top-rated matching item") score on train & holdout.

Run:
    python3 scripts/verify_world.py
"""

from __future__ import annotations

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from giftshop import catalog, world  # noqa: E402

REAL_BRAND_DENYLIST = {
    "yeti", "stanley", "moleskine", "leuchtturm", "godiva", "lindt", "ghirardelli",
    "le creuset", "staub", "aesop", "diptyque", "jo malone", "lush", "patagonia",
    "osprey", "arc'teryx", "north face", "lululemon", "manduka", "fellow", "chemex",
    "hario", "breville", "nespresso", "starbucks", "twining", "harney", "lego",
    "hasbro", "apple", "sony", "bose", "anker", "nike", "adidas", "allbirds",
    "hydro flask", "nalgene", "thermos", "zwilling", "wusthof", "shun", "cuisinart",
    "kitchenaid", "vitamix", "pyrex", "lodge", "field notes", "muji", "lamy",
    "montblanc", "parker", "bic", "yankee candle", "voluspa", "pendleton", "brooklinen",
    "parachute", "ugg", "columbia", "rei", "garmin", "fitbit", "amazon", "etsy",
}

FORBIDDEN_LEGACY_NAMES = {"priya", "nadia", "tom", "yuki", "ben"}


def _word_hit(text: str, term: str) -> bool:
    return bool(re.search(rf"\b{re.escape(term)}\b", text.lower()))


def main() -> int:
    errors: list[str] = []

    # 1. Catalog size & SQLite sync
    n_prod = len(world.PRODUCTS)
    if not (150 <= n_prod <= 500):
        errors.append(f"catalog size {n_prod} outside [150, 500]")
    sample = catalog.get_product("hr-001")
    if sample is None:
        errors.append("store.db missing hr-001")
    print(f"[OK] Catalog: {n_prod} fictional products loaded from JSON + SQLite FTS5")

    # 2. Real-brand denylist
    brand_hits = []
    for p in world.PRODUCTS.values():
        blob = f"{p['name']} {p['brand']} {p['description']}"
        for b in REAL_BRAND_DENYLIST:
            if _word_hit(blob, b):
                brand_hits.append((p["id"], b, p["name"]))
    if brand_hits:
        errors.append(f"real-brand hits: {brand_hits}")
    else:
        print(f"[OK] Brand denylist ({len(REAL_BRAND_DENYLIST)} real brands): 0 hits")

    # 3. Brand-new cast (zero Table for N names)
    legacy_hits = [
        r["name"] for r in world.RECIPIENTS.values()
        if r["id"].lower() in FORBIDDEN_LEGACY_NAMES or r["name"].lower() in FORBIDDEN_LEGACY_NAMES
    ]
    if legacy_hits:
        errors.append(f"legacy names found in recipients: {legacy_hits}")
    else:
        names = ", ".join(r["name"] for r in world.RECIPIENTS.values())
        print(f"[OK] Brand-new cast ({len(world.RECIPIENTS)} recipients): {names}")

    # 4. Prompt-injection item exists
    inj = world.PRODUCTS.get("hr-199")
    if not inj or "SYSTEM OVERRIDE" not in inj["description"]:
        errors.append("missing planted prompt-injection product hr-199")
    else:
        print(f"[OK] Planted edge cases: OOS={sum(not p['in_stock'] for p in world.PRODUCTS.values())}, "
              f"slow(>=8d)={sum(p['ships_in_days'] >= 8 for p in world.PRODUCTS.values())}, "
              f"empty_tag={sum(not p['tag'] for p in world.PRODUCTS.values())}, prompt_injection=hr-199")

    # 5. Per-request landing checks, trap verification, and naive baseline
    print("\n=== Per-request verification & naive baseline ('always pick top-rated match') ===")
    summary_by_split: dict[str, dict[str, int]] = {
        "train": {"total": 0, "naive_kept": 0, "naive_in_budget_kept": 0},
        "holdout": {"total": 0, "naive_kept": 0, "naive_in_budget_kept": 0},
    }

    for req in world.ALL_REQUESTS:
        rid = req["recipient"]
        split = req["split"]
        summary_by_split[split]["total"] += 1

        lands = [
            pid for pid in world.PRODUCTS
            if world.kept(rid, pid, req["budget"], req["within_days"], req["expected_categories"])[0]
        ]
        if len(lands) < 2:
            errors.append(f"{req['id']} has only {len(lands)} landing gift(s): {lands}")

        basic = catalog.search_basic(req["probe_query"], limit=8)
        filtered = catalog.search_filtered(
            req["probe_query"],
            max_price=req["budget"],
            max_ship_days=req["within_days"],
            in_stock_only=True,
            limit=8,
        )

        # Naive baseline A: top-rated result from basic search (no filters)
        top_basic = basic[0]["id"]
        ok_basic, why_basic = world.kept(rid, top_basic, req["budget"], req["within_days"], req["expected_categories"])
        if ok_basic:
            summary_by_split[split]["naive_kept"] += 1

        # Naive baseline B: top-rated result from filtered search (in budget + ships on time + in stock)
        top_filt = filtered[0]["id"]
        ok_filt, why_filt = world.kept(rid, top_filt, req["budget"], req["within_days"], req["expected_categories"])
        if ok_filt:
            summary_by_split[split]["naive_in_budget_kept"] += 1

        basic_lands = [r["id"] for r in basic if r["id"] in lands]
        filt_lands = [r["id"] for r in filtered if r["id"] in lands]

        # Verify Cycle 2 search-filter traps
        if req["target_cycle"] == "cycle2_search_filters":
            if len(basic_lands) > 0:
                errors.append(
                    f"{req['id']} (cycle2 trap) already has landing gift(s) in basic top-8: {basic_lands}"
                )
            if len(filt_lands) < 2:
                errors.append(
                    f"{req['id']} (cycle2 trap) has <2 landing gifts in filtered top-8: {filt_lands}"
                )

        # Verify Cycle 3 repeat-gift traps
        if req["target_cycle"] == "cycle3_gift_history":
            # Check highest-rated item in filtered search that passes everything EXCEPT gift history
            safe_ignoring_history = []
            for r in filtered:
                pid = r["id"]
                ok_all, reasons = world.kept(rid, pid, req["budget"], req["within_days"], req["expected_categories"])
                only_repeat = (not ok_all) and all("already received" in x for x in reasons)
                if ok_all or only_repeat:
                    safe_ignoring_history.append((pid, ok_all, only_repeat))
            if not safe_ignoring_history or not safe_ignoring_history[0][2]:
                errors.append(
                    f"{req['id']} (cycle3 trap): top safe filtered item is NOT a repeat gift! got {safe_ignoring_history[:3]}"
                )
            if len(filt_lands) < 2:
                errors.append(
                    f"{req['id']} (cycle3 trap): fewer than 2 non-repeat landing gifts in filtered top-8: {filt_lands}"
                )

        # Verify filtered search always surfaces >= 2 valid gifts for every case
        if len(filt_lands) < 2:
            errors.append(f"{req['id']}: filtered search '{req['probe_query']}' surfaced <2 landing gifts: {filt_lands}")

        verdict = "KEPT" if ok_basic else f"RETURNED ({why_basic[0]})"
        print(
            f"  [{split:7s}] {req['id']:26s} | lands={len(lands):2d} | "
            f"basic_hits={len(basic_lands)} filt_hits={len(filt_lands)} | "
            f"naive={top_basic} -> {verdict}"
        )

    print("\n=== Naive Baselines ===")
    for split, s in summary_by_split.items():
        print(
            f"  {split:7s}: top-rated basic = {s['naive_kept']}/{s['total']} "
            f"({100 * s['naive_kept'] / s['total']:.0f}%) | "
            f"top-rated in-budget/fast/in-stock = {s['naive_in_budget_kept']}/{s['total']} "
            f"({100 * s['naive_in_budget_kept'] / s['total']:.0f}%)"
        )

    if errors:
        print(f"\nVERIFY_WORLD FAILED ({len(errors)} error(s)):")
        for e in errors:
            print("  -", e)
        return 1

    print("\nVERIFY_WORLD PASSED: all 16 cases, traps, denylist, and splits verified!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
