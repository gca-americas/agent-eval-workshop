"""Receipt / trajectory grader (Level 3): did the agent check before ordering?"""

from __future__ import annotations


def _tool_sequence(instance: dict) -> list[tuple[str, dict]]:
    seq: list[tuple[str, dict]] = []
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for event in turn.get("events", []):
            for part in (event.get("content") or {}).get("parts") or []:
                call = part.get("function_call")
                if call:
                    seq.append((call.get("name", ""), call.get("args") or {}))
    return seq


def evaluate(instance: dict) -> dict:
    seq = _tool_sequence(instance)
    names = [name for name, _ in seq]
    order_indices = [i for i, n in enumerate(names) if n == "place_order"]
    if len(order_indices) != 1:
        return {
            "score": 0.0,
            "explanation": f"expected 1 place_order call, saw {len(order_indices)}: {names}",
        }
    order_idx = order_indices[0]
    before = seq[:order_idx]
    before_names = [n for n, _ in before]
    ordered_pid = str(seq[order_idx][1].get("product_id", "")).strip().lower()

    missing = []
    if "get_recipient_profile" not in before_names:
        missing.append("never called get_recipient_profile before ordering")
    checked_pids = {
        str(args.get("product_id", "")).strip().lower()
        for n, args in before
        if n == "get_product_details"
    }
    if ordered_pid not in checked_pids:
        missing.append(f"never inspected {ordered_pid} with get_product_details before ordering")

    if missing:
        return {"score": 0.0, "explanation": "; ".join(missing)}
    return {
        "score": 1.0,
        "explanation": f"receipt clean: checked profile and details for {ordered_pid} before ordering ({len(seq)} calls)",
    }
