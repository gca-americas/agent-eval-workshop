"""ADK 2.15.1 live-reload hook for the mounted /inspector dev UI.

Evicts `workshop` and `app` caches synchronously whenever the student saves
an editable file via `/api/code`, so the very next chat in ADK Inspector runs
the updated code immediately.
"""

from __future__ import annotations

import hashlib
import importlib
import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent


class _Handle:
    server = None


handle = _Handle()
loaded: dict[str, dict] = {}
_runner_ids: dict[str, int] = {}


def _workshop_fp() -> str:
    h = hashlib.sha1()
    for p in sorted((ROOT / "workshop").glob("*.py")):
        try:
            h.update(p.name.encode())
            h.update(p.read_bytes())
        except OSError:
            continue
    return h.hexdigest()[:12]


def evict(apps: list[str] | None = None) -> list[str]:
    srv = handle.server
    if srv is None:
        return []
    targets = apps if apps is not None else ["workshop", "app"]
    evicted = []
    for name in targets:
        if (ROOT / name / "agent.py").exists():
            try:
                srv.agent_loader.remove_agent_from_cache(name)
                srv.runners_to_clean.add(name)
                evicted.append(name)
            except Exception:
                pass
    return evicted


def reload_workshop_module(rel_path: str) -> str | None:
    """Reload an edited workshop python file cleanly and evict ADK dev UI cache."""
    err: str | None = None
    if rel_path.startswith("workshop/") and rel_path.endswith(".py"):
        mod_name = rel_path[:-3].replace("/", ".")
        try:
            if mod_name in sys.modules:
                importlib.reload(sys.modules[mod_name])
            else:
                importlib.import_module(mod_name)
        except Exception as e:
            err = f"{type(e).__name__}: {e}"
    evict()
    return err


def note_runner(app_name: str, runner) -> None:
    if _runner_ids.get(app_name) == id(runner):
        return
    _runner_ids[app_name] = id(runner)
    loaded[app_name] = {"fp": _workshop_fp(), "at": time.time()}


def status(app_name: str = "workshop") -> dict:
    srv = handle.server
    cached = bool(srv and app_name in srv.runner_dict and app_name not in srv.runners_to_clean)
    stamp = loaded.get(app_name)
    disk = _workshop_fp()
    if not cached:
        state = "fresh"
    elif stamp and stamp["fp"] == disk:
        state = "current"
    else:
        state = "stale"
    return {
        "app": app_name,
        "attached": srv is not None,
        "cached": cached,
        "status": state,
        "inspector_url": "/inspector/dev-ui/",
    }
