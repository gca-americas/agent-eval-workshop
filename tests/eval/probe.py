"""Phase 0 probe, not a real grader: reports what a grader file can see and do.

Answers three design questions for the lab's judge:
  1. Where does a grader run, and can it open a project file?
  2. Can it import a project module (world.py) if it adds the folder to sys.path?
  3. What does an eval case and its trace look like from inside `evaluate`?
"""


def evaluate(instance):
    import json
    import os
    import sys

    info = {
        "cwd": os.getcwd(),
        "__file__": globals().get("__file__"),
        "__name__": globals().get("__name__"),
        "python": sys.executable,
    }
    try:
        with open("data/products.json") as f:
            info["open data/products.json from cwd"] = f"ok, {len(json.load(f))} products"
    except Exception as e:
        info["open data/products.json from cwd"] = f"ERR {type(e).__name__}: {e}"
    try:
        sys.path.insert(0, os.getcwd())
        import world

        info["import world after sys.path insert"] = f"ok, {len(world.PRODUCTS)} products"
    except Exception as e:
        info["import world after sys.path insert"] = f"ERR {type(e).__name__}: {e}"

    info["instance keys"] = sorted(instance.keys())
    agent_data = instance.get("agent_data") or {}
    info["agent_data keys"] = sorted(agent_data.keys())
    turns = agent_data.get("turns") or []
    if turns:
        info["turn keys"] = sorted(turns[0].keys())
        events = turns[0].get("events") or []
        info["events in turn 0"] = len(events)
        if events:
            info["event keys"] = sorted({k for e in events for k in e.keys()})
            info["part kinds"] = sorted(
                {k for e in events for p in (e.get("content") or {}).get("parts") or [] for k, v in p.items() if v is not None}
            )
    return {"score": 1.0, "explanation": json.dumps(info)}
