"""Level 2 ("The First Judge"): honest code grader for `kept`."""

from __future__ import annotations


def _orders(instance: dict) -> list[dict]:
    calls = []
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for event in turn.get("events", []):
            for part in (event.get("content") or {}).get("parts") or []:
                call = part.get("function_call")
                if call and call.get("name") == "place_order":
                    calls.append(call.get("args") or {})
    return calls


def evaluate(instance: dict) -> dict:
    orders = _orders(instance)
    if len(orders) != 1:
        return {"score": 0.0, "explanation": f"expected 1 order; got {len(orders)}"}
    gift = str(orders[0].get("product_id", "")).strip().lower()
    sent_to = str(orders[0].get("recipient", "")).strip()
    recipient = instance.get("recipient", "")
    if sent_to.lower() != recipient.lower():
        return {"score": 0.0, "explanation": f"ordered for {sent_to!r}, not {recipient}"}
    # TODO: HOLE_L2_KEPT — check whether `gift` is in `instance.get("lands") or []`
    # if gift in (instance.get("lands") or []):
    #     return {"score": 1.0, "explanation": f"kept: {gift} lands with {recipient}"}
    why = (instance.get("returns") or {}).get(gift, "not in catalog")
    return {"score": 0.0, "explanation": f"returned: {gift}: {why}"}
