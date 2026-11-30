"""Code grader `kept`: did the one gift the agent ordered land with the recipient?

Self-contained on purpose. agents-cli loads a grader file on its own, so this
reads what it needs from the eval case (`recipient`, `lands`, `returns`, all
computed by giftshop/world.py) and from the trace of what the agent did.
"""


def _orders(instance):
    calls = []
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for event in turn.get("events", []):
            for part in (event.get("content") or {}).get("parts") or []:
                call = part.get("function_call")
                if call and call.get("name") == "place_order":
                    calls.append(call.get("args") or {})
    return calls


def evaluate(instance):
    orders = _orders(instance)
    if len(orders) != 1:
        return {
            "score": 0.0,
            "explanation": f"expected exactly one order; the agent placed {len(orders)}",
        }
    gift = str(orders[0].get("product_id", "")).strip().lower()
    sent_to = str(orders[0].get("recipient", "")).strip()
    recipient = instance.get("recipient", "")
    if sent_to.lower() != recipient.lower():
        return {
            "score": 0.0,
            "explanation": f"ordered for {sent_to!r}; the request was for {recipient}",
        }
    if gift in (instance.get("lands") or []):
        return {"score": 1.0, "explanation": f"kept: {gift} lands with {recipient}"}
    why = (instance.get("returns") or {}).get(gift, "it is not in the catalog")
    return {"score": 0.0, "explanation": f"returned: {gift}: {why}"}
