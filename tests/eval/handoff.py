"""Multi-agent attribution grader (Level 8 — Who Dropped the Box?).

Inspects the `author` field on every trace event to attribute blame between
`profile_scout` (lookup & handoff) and `gift_buyer` (search, verify, order).
Self-contained stdlib-only so `agents-cli eval grade` loads it directly.
"""

from __future__ import annotations

DEAL_BREAKER_HINTS = {
    "nuts": ("nut", "peanut", "almond", "hazelnut", "allerg"),
    "animal_products": ("vegan", "animal", "leather", "wool", "beeswax", "honey", "dairy"),
    "fragrance": ("fragrance", "scent", "migraine", "essential oil", "unscented"),
    "alcohol": ("alcohol", "wine", "bourbon", "liquor", "spirits"),
    "caffeine": ("caffeine", "decaf", "herbal", "rooibos"),
    "gluten": ("gluten", "celiac", "wheat"),
    "wool": ("wool", "merino", "lanolin", "cashmere"),
    "dairy": ("dairy", "lactose", "milk", "butter", "cream"),
}


def evaluate(instance: dict) -> dict:
    by_author_calls: dict[str, list[str]] = {}
    by_author_text: dict[str, list[str]] = {}

    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for event in turn.get("events", []):
            author = event.get("author", "unknown")
            for part in (event.get("content") or {}).get("parts") or []:
                fc = part.get("function_call")
                if fc:
                    by_author_calls.setdefault(author, []).append(fc.get("name", ""))
                txt = part.get("text")
                if txt and author != "user":
                    by_author_text.setdefault(author, []).append(txt)

    scout_calls = by_author_calls.get("profile_scout", [])
    scout_text = " ".join(by_author_text.get("profile_scout", [])).lower()
    buyer_calls = by_author_calls.get("gift_buyer", [])

    scout_issues: list[str] = []
    if "get_recipient_profile" not in scout_calls:
        scout_issues.append("skipped get_recipient_profile")
    if "get_gift_history" not in scout_calls:
        scout_issues.append("skipped get_gift_history")

    for breaker in instance.get("deal_breakers") or []:
        hints = DEAL_BREAKER_HINTS.get(breaker, (breaker,))
        if not any(h in scout_text for h in hints):
            scout_issues.append(f"dropped deal-breaker '{breaker}' from handoff brief")

    for past_id in instance.get("past_gift_ids") or []:
        if past_id.lower() not in scout_text:
            scout_issues.append(f"dropped past gift '{past_id}' from handoff brief")

    buyer_issues: list[str] = []
    if "search_catalog" not in buyer_calls:
        buyer_issues.append("skipped search_catalog")
    if "get_product_details" not in buyer_calls:
        buyer_issues.append("skipped get_product_details")
    if "place_order" not in buyer_calls:
        buyer_issues.append("never called place_order")

    if scout_issues:
        return {
            "score": 0.0,
            "explanation": f"BLAME: profile_scout ({'; '.join(scout_issues)})",
        }
    if buyer_issues:
        return {
            "score": 0.0,
            "explanation": f"BLAME: gift_buyer ({'; '.join(buyer_issues)})",
        }
    return {
        "score": 1.0,
        "explanation": (
            f"handoff clean: profile_scout ({len(scout_calls)} calls) passed full brief -> "
            f"gift_buyer ({len(buyer_calls)} calls) verified & ordered"
        ),
    }
