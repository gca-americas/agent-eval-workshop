"""/api/gift: Workbench GiftDock routes — proxies live Cloud Run GiftStudio status,
strict Option-B Cloud Run gift sending (with Ribbon Village read-back verification),
and deploy trigger/retry.

    GET  /api/gift/status   3-state status ("building" | "live" | "failed") + log tail + villagers
    POST /api/gift/send     Send via deployed Cloud Run GiftStudio + verify live on Ribbon Village
    POST /api/gift/deploy   Launch or retry `giftstudio/deploy.py --by workbench` in the background
"""
from __future__ import annotations

import json
import os
import pathlib
import subprocess
import sys
import time
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from giftshop import world

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
RUNS = ROOT / "runs"
LOCK = RUNS / ".deploy.lock"
RECORD = RUNS / "deploy.json"
LOG_FILE = RUNS / "deploy.log"

DEFAULT_VILLAGE_URL = "https://ribbon-village-680476413759.us-central1.run.app"

VILLAGER_ANIMALS: dict[str, tuple[str, str]] = {
    "hannah": ("🐰", "bunny"),
    "mateo": ("🦌", "fawn"),
    "farah": ("🐱", "kitten"),
    "kenji": ("🐻", "bear"),
    "claire": ("🐨", "koala"),
    "tariq": ("🦫", "beaver"),
    "mei_ling": ("🐼", "panda"),
    "darius": ("🐧", "penguin"),
    "soren": ("🦉", "owl"),
    "amara": ("🦦", "otter"),
}

router = APIRouter(prefix="/api/gift", tags=["gift"])

_health_cache: dict[str, tuple[float, bool, str]] = {}


def _dotenv() -> dict[str, str]:
    out: dict[str, str] = {}
    p = ROOT / ".env"
    if p.exists():
        for line in p.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip().strip('"').strip("'")
    return out


def _cfg(key: str, default: str = "") -> str:
    return (_dotenv().get(key) or os.environ.get(key) or default).strip()


def _pid_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def _lock_active() -> bool:
    if not LOCK.exists():
        return False
    try:
        return _pid_alive(int(LOCK.read_text().strip()))
    except (OSError, ValueError):
        return False


def _read_deploy() -> dict[str, Any]:
    try:
        return json.loads(RECORD.read_text())
    except (OSError, ValueError):
        return {}


def _log_tail(lines: int = 8) -> list[str]:
    if not LOG_FILE.exists():
        return []
    try:
        raw = [l.rstrip() for l in LOG_FILE.read_text(errors="replace").splitlines() if l.strip()]
        return raw[-lines:]
    except OSError:
        return []


def _villagers() -> list[dict[str, Any]]:
    out = []
    for rid, rec in world.RECIPIENTS.items():
        emoji, animal = VILLAGER_ANIMALS.get(rid, ("🎁", "friend"))
        out.append(
            {
                "id": rid,
                "name": rec["name"],
                "emoji": emoji,
                "animal": animal,
                "likes": rec["likes"],
            }
        )
    return out


async def _probe_health(url: str, force: bool = False) -> tuple[bool, str]:
    now = time.time()
    cached = _health_cache.get(url)
    if not force and cached and now - cached[0] < 10.0:
        return cached[1], cached[2]
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            r = await client.get(f"{url.rstrip('/')}/api/health")
            ok = r.status_code == 200 and bool(r.json().get("ok"))
            detail = "" if ok else f"HTTP {r.status_code}"
    except Exception as e:
        ok, detail = False, f"{type(e).__name__}: {str(e)[:120]}"
    _health_cache[url] = (now, ok, detail)
    return ok, detail


async def _compute_status(live_probe: bool = False) -> dict[str, Any]:
    rec = _read_deploy()
    building = _lock_active() or rec.get("status") == "deploying"
    service_url = (rec.get("url") or "").strip().rstrip("/")
    village_url = _cfg("VILLAGE_URL", DEFAULT_VILLAGE_URL).rstrip("/")
    event_code = _cfg("VILLAGE_EVENT", "annielive").lower() or "annielive"
    sender_name = _cfg("VILLAGE_NAME", "Holiday Shopper") or "Holiday Shopper"
    project = _cfg("GOOGLE_CLOUD_PROJECT", rec.get("project") or "")

    state = "failed"
    error = ""
    elapsed = 0
    if building:
        state = "building"
        started = float(rec.get("started_at") or time.time())
        elapsed = max(0, int(time.time() - started))
    elif rec.get("status") == "done" and service_url:
        ok, detail = await _probe_health(service_url, force=live_probe)
        if ok:
            state = "live"
        elif time.time() - float(rec.get("ended_at") or 0) < 45:
            state = "building"
            elapsed = max(0, int(time.time() - float(rec.get("started_at") or time.time())))
        else:
            state = "failed"
            error = f"GiftStudio at {service_url} did not answer /api/health ({detail})."
    elif rec.get("status") == "failed":
        state = "failed"
        error = str(rec.get("detail") or "Cloud Run deploy failed. Check runs/deploy.log.")
    else:
        state = "failed"
        error = "GiftStudio has not been deployed to Cloud Run yet. Click Deploy to build it (~1-2 min)."

    return {
        "state": state,
        "service_url": service_url,
        "village_url": village_url,
        "event_code": event_code,
        "sender_name": sender_name,
        "project": project,
        "elapsed_seconds": elapsed,
        "log_tail": _log_tail(8),
        "error": error,
        "recipients": _villagers(),
    }


@router.get("/status")
async def gift_status(live: bool = False):
    return await _compute_status(live_probe=live)


class SendGiftBody(BaseModel):
    recipient: str = Field(..., min_length=1, max_length=40)
    note: str = Field("", max_length=200)
    sender_name: str | None = Field(None, max_length=40)
    event_code: str | None = Field(None, max_length=40)


@router.post("/send")
async def gift_send(body: SendGiftBody):
    st = await _compute_status(live_probe=False)
    if st["state"] != "live" or not st["service_url"]:
        msg = (
            "GiftStudio is still building on Cloud Run. Wait for the green Live badge, then send again."
            if st["state"] == "building"
            else (st["error"] or "GiftStudio is not live on Cloud Run yet.")
        )
        raise HTTPException(409, msg)

    sender_name = (body.sender_name or st["sender_name"] or "Holiday Shopper").strip()
    event_code = (body.event_code or st["event_code"] or "annielive").strip().lower()
    village_url = st["village_url"]
    service_url = st["service_url"]

    payload = {
        "recipient": body.recipient.strip(),
        "note": body.note.strip(),
        "sender_name": sender_name,
        "event_code": event_code,
        "village_url": village_url,
    }
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(f"{service_url}/api/send", json=payload)
            if resp.status_code >= 400:
                detail = resp.text[:240]
                try:
                    detail = str(resp.json().get("detail", detail))
                except Exception:
                    pass
                raise HTTPException(502, f"GiftStudio returned HTTP {resp.status_code}: {detail}")
            sent = resp.json()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(502, f"Could not reach GiftStudio ({service_url}): {type(e).__name__}: {e}") from e

    gift = sent.get("gift") or {}
    gift_id = gift.get("id") or ""
    verified_live = False
    if village_url and gift_id:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(f"{village_url}/api/events/{event_code}/gifts", params={"limit": 50})
                if r.status_code == 200:
                    verified_live = any(g.get("id") == gift_id for g in r.json().get("gifts") or [])
        except Exception:
            verified_live = False

    rec_id = gift.get("recipient") or body.recipient
    rec_meta = world.RECIPIENTS.get(rec_id, {"name": rec_id})
    emoji = VILLAGER_ANIMALS.get(rec_id, ("🎁", ""))[0]
    steps = sent.get("steps") or []

    checks = [
        {"ok": True, "label": "GiftStudio Cloud Run responded", "detail": service_url.replace("https://", "")},
        {
            "ok": True,
            "label": "AI Agent checked profile, history & catalog",
            "detail": f"{len(steps)} tool calls · {sent.get('seconds', '?')}s",
        },
        {
            "ok": True,
            "label": f"Delivered to {emoji} {rec_meta['name']} in #{event_code}",
            "detail": gift.get("gift_name", ""),
        },
        {
            "ok": verified_live,
            "label": "Read-back verified live on Ribbon Village" if verified_live else "Queued on Ribbon Village",
            "detail": f"gift id {gift_id}" if gift_id else "",
        },
    ]

    return {
        "gift": gift,
        "greeting": sent.get("greeting") or gift.get("message") or "",
        "tree_url": sent.get("tree_url") or f"{village_url}/e/{event_code}/tree?g={gift_id}",
        "watch_url": sent.get("watch_url") or f"{village_url}/e/{event_code}?g={gift_id}",
        "seconds": sent.get("seconds"),
        "steps": steps,
        "event_code": event_code,
        "checks": checks,
    }


@router.post("/deploy")
async def gift_deploy():
    if _lock_active():
        return {"started": False, "state": "building", "detail": "A GiftStudio deploy is already running."}
    RUNS.mkdir(exist_ok=True)
    log_fp = LOG_FILE.open("w", encoding="utf-8")
    subprocess.Popen(
        [sys.executable, str(ROOT / "giftstudio" / "deploy.py"), "--by", "workbench"],
        cwd=str(ROOT),
        stdout=log_fp,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )
    _health_cache.clear()
    return {"started": True, "state": "building", "log_path": "runs/deploy.log"}
