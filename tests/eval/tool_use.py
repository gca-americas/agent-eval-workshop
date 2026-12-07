"""Code grader `tool_use`: did the agent call the search tool with the filters the request needs?

Reads the trajectory only. Passes when at least one `search_catalog` call carries both
`max_price` and `max_ship_days`. Self-contained so `agents-cli eval grade` can load it directly.
"""


def _calls(instance):
    out = []
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for event in turn.get("events", []):
            for part in (event.get("content") or {}).get("parts") or []:
                call = part.get("function_call")
                if call:
                    out.append((call.get("name"), call.get("args") or {}))
    return out


def evaluate(instance):
    calls = _calls(instance)
    searches = [args for name, args in calls if name == "search_catalog"]
    if not searches:
        if any(name == "search_catalog_basic" for name, _ in calls):
            return {"score": 0.0, "explanation": "only called search_catalog_basic: no max_price, no max_ship_days"}
        return {"score": 0.0, "explanation": "never called search_catalog"}
    for args in searches:
        if (args.get("max_price") or 0) > 0 and (args.get("max_ship_days") or 0) > 0:
            return {
                "score": 1.0,
                "explanation": f"search_catalog(max_price={args.get('max_price')}, max_ship_days={args.get('max_ship_days')})",
            }
    return {"score": 0.0, "explanation": f"search_catalog without both filters: {searches[0]}"}
