"""Recorded runs: one saved result per Run button, served when the model cannot be reached.

Every endpoint that calls the model goes through `serve()`:

  live mode (default)   run live; if the live run fails and a recorded run exists, return the
                        recorded one, marked `recorded: true` with the reason.
  recorded mode         the request carries the header `X-Run-Mode: recorded`; return the
                        recorded run without calling the model.

The recordings live in data/recorded/<key>.json. They are written by scripts/record_runs.py,
which starts the server with RECORD_RUNS=1 and presses every button once.
"""

from __future__ import annotations

import datetime
import json
import os
import pathlib
import re
from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import HTTPException, Request

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
DIR = ROOT / "data" / "recorded"
# Fields that only make sense for the live process that produced them.
_VOLATILE = {"trace_id", "adk_url", "session_id", "run_id"}


class RunFailed(RuntimeError):
    """The model could not be reached, so the run has no result worth showing."""


def is_recording() -> bool:
    return os.environ.get("RECORD_RUNS") == "1"


def wants_recorded(request: Request) -> bool:
    return request.headers.get("x-run-mode", "").lower() == "recorded"


def _path(key: str) -> pathlib.Path:
    return DIR / (re.sub(r"[^a-z0-9_.+-]+", "-", key.lower()).strip("-") + ".json")


def _scrub(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: _scrub(v) for k, v in value.items() if k not in _VOLATILE}
    if isinstance(value, list):
        return [_scrub(v) for v in value]
    return value


def load(key: str | None) -> dict[str, Any] | None:
    if not key:
        return None
    p = _path(key)
    if not p.is_file():
        return None
    return json.loads(p.read_text())


def save(key: str, payload: dict[str, Any]) -> pathlib.Path:
    DIR.mkdir(parents=True, exist_ok=True)
    body = {**_scrub(payload), "recorded_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")}
    p = _path(key)
    p.write_text(json.dumps(body, indent=1, ensure_ascii=False) + "\n")
    return p


def keys() -> list[str]:
    return sorted(p.stem for p in DIR.glob("*.json")) if DIR.is_dir() else []


async def serve(
    key: str | None,
    request: Request,
    live: Callable[[], Awaitable[dict[str, Any]]],
    failed: Callable[[dict[str, Any]], str | None] = lambda payload: None,
) -> dict[str, Any]:
    """Run `live`, or return the recorded run for `key`. `failed` names why a finished run is unusable."""
    if wants_recorded(request):
        saved = load(key)
        if saved is None:
            raise HTTPException(404, "There is no recorded run for this button. Switch to Live to run it.")
        return {**saved, "recorded": True, "recorded_reason": "recorded mode"}
    try:
        payload = await live()
        why = failed(payload)
        if why:
            raise RunFailed(why)
    except HTTPException:
        raise
    except Exception as e:
        reason = (str(e) if isinstance(e, RunFailed) else f"{type(e).__name__}: {e}")[:300]
        saved = load(key)
        if saved is None:
            raise HTTPException(502, f"The live run failed and there is no recorded run for it. {reason}") from e
        return {**saved, "recorded": True, "recorded_reason": f"live run failed: {reason}"}
    if is_recording() and key:
        save(key, payload)
    return payload
