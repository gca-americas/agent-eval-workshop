"""GiftStudio Cloud Run service — runs your ADK Gift Agent and delivers gifts
to the shared Ribbon Village 3D Gift Tree.

    GET  /              Mobile-friendly standalone holiday gift sender UI
    GET  /api/health    Readiness probe
    GET  /api/state     Current profile, 10 villagers, and recent sent gifts
    POST /api/profile   Update display name or room code in memory
    POST /api/send      Run the ADK agent to pick from 200 items + deliver to Ribbon Village
"""
from __future__ import annotations

import os
import pathlib
import time
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from giftshop import world
from server.shopper import MODEL, pick_gift
from server.publish import publish_gift

HERE = pathlib.Path(__file__).resolve().parent.parent
STATIC = HERE / "static"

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

_profile: dict[str, str] = {
    "village_url": os.environ.get("VILLAGE_URL", "").strip().rstrip("/"),
    "event_code": os.environ.get("VILLAGE_EVENT", "annielive").strip().lower() or "annielive",
    "sender_name": os.environ.get("VILLAGE_NAME", "Holiday Shopper").strip() or "Holiday Shopper",
    "sender_id": os.environ.get("VILLAGE_PROJECT", os.environ.get("GOOGLE_CLOUD_PROJECT", "")).strip(),
}
_sent_history: list[dict[str, Any]] = []

app = FastAPI(title="GiftStudio · Personal Cloud Run Gift Agent")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def _villagers_list() -> list[dict[str, Any]]:
    out = []
    for rid, rec in world.RECIPIENTS.items():
        emoji, animal = VILLAGER_ANIMALS.get(rid, ("🎁", "friend"))
        out.append(
            {
                "id": rid,
                "name": rec["name"],
                "emoji": emoji,
                "animal": animal,
                "relationship": rec["relationship"],
                "likes": rec["likes"],
                "deal_breakers": rec["deal_breakers"],
            }
        )
    return out


class ProfileUpdate(BaseModel):
    sender_name: str | None = Field(None, min_length=1, max_length=40)
    event_code: str | None = Field(None, min_length=1, max_length=40)
    village_url: str | None = Field(None, max_length=240)


class SendRequest(BaseModel):
    recipient: str = Field(..., min_length=1, max_length=40)
    note: str = Field("", max_length=200)
    sender_name: str | None = Field(None, max_length=40)
    event_code: str | None = Field(None, max_length=40)
    village_url: str | None = Field(None, max_length=240)


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "service": "giftstudio",
        "model": MODEL,
        "village_url": _profile["village_url"],
        "event_code": _profile["event_code"],
        "sender_name": _profile["sender_name"],
        "products": len(world.PRODUCTS),
    }


@app.get("/api/state")
def state():
    return {
        "profile": dict(_profile),
        "model": MODEL,
        "recipients": _villagers_list(),
        "sent": _sent_history[:20],
    }


@app.post("/api/profile")
def update_profile(body: ProfileUpdate):
    if body.sender_name:
        _profile["sender_name"] = body.sender_name.strip()
    if body.event_code:
        _profile["event_code"] = body.event_code.strip().lower()
    if body.village_url is not None and body.village_url.strip():
        _profile["village_url"] = body.village_url.strip().rstrip("/")
    return {"ok": True, "profile": dict(_profile)}


@app.post("/api/send")
async def send_gift(body: SendRequest):
    sender_name = (body.sender_name or _profile["sender_name"] or "Holiday Shopper").strip()
    event_code = (body.event_code or _profile["event_code"] or "annielive").strip().lower()
    village_url = (body.village_url or _profile["village_url"]).strip().rstrip("/")
    if not village_url:
        raise HTTPException(400, "VILLAGE_URL is not configured. Set it in your profile or Cloud Run env vars.")

    try:
        picked = await pick_gift(recipient=body.recipient, note=body.note, sender_name=sender_name)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    except Exception as e:
        raise HTTPException(502, f"Gift Agent failed: {type(e).__name__}: {e}") from e

    sender_id = _profile["sender_id"] or f"studio:{sender_name.lower()}"
    try:
        delivered = await publish_gift(
            village_url=village_url,
            event_code=event_code,
            payload={
                "recipient": picked["recipient_id"],
                "sender_name": sender_name,
                "sender_id": sender_id,
                "product_id": picked["product_id"],
                "message": picked["greeting"],
            },
        )
    except Exception as e:
        raise HTTPException(502, str(e)) from e

    record = {
        "gift": delivered["gift"],
        "greeting": picked["greeting"],
        "tree_url": delivered["tree_url"],
        "watch_url": delivered["watch_url"],
        "village_url": delivered["village_url"],
        "event_code": delivered["event_code"],
        "steps": picked["steps"],
        "seconds": picked["seconds"],
        "sent_at": time.time(),
    }
    _sent_history.insert(0, record)
    del _sent_history[20:]
    return record


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache"})
