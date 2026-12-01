"""/api/world: Hearth & Ribbon recipients, 200-item catalog, splits, and measured prebakes."""

from __future__ import annotations

import json
import pathlib
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from giftshop import catalog, world

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
router = APIRouter(prefix="/api/world", tags=["world"])

RECIPIENT_AVATARS: dict[str, str] = {
    "hannah": "🍫",
    "mateo": "🎨",
    "farah": "🛁",
    "kenji": "☕",
    "claire": "🫖",
    "tariq": "🍳",
    "mei_ling": "🧶",
    "darius": "🏃",
    "soren": "🎲",
    "amara": "🧘",
}


def _load_json(rel: str) -> Any:
    p = ROOT / rel
    if not p.exists():
        return None
    return json.loads(p.read_text())


@router.get("/overview")
async def overview():
    recipients = []
    for rid, rec in world.RECIPIENTS.items():
        history = []
        for h in world.GIFT_HISTORY.get(rid, []):
            prod = world.PRODUCTS.get(h["product_id"], {})
            history.append({
                **h,
                "name": prod.get("name", h["product_id"]),
                "category": prod.get("category", ""),
            })
        recipients.append({
            **rec,
            "avatar": RECIPIENT_AVATARS.get(rid, "🎁"),
            "past_gifts": history,
        })

    def _enrich_reqs(reqs: list[dict]) -> list[dict]:
        out = []
        for r in reqs:
            rec = world.RECIPIENTS[r["recipient"]]
            out.append({
                **r,
                "recipient_name": rec["name"],
                "avatar": RECIPIENT_AVATARS.get(r["recipient"], "🎁"),
                "deal_breakers": rec["deal_breakers"],
                "prompt": world.prompt_for(r),
            })
        return out

    categories = sorted({p["category"] for p in world.PRODUCTS.values()})
    return {
        "store_name": "Hearth & Ribbon",
        "product_count": len(world.PRODUCTS),
        "categories": categories,
        "recipients": recipients,
        "train8": _enrich_reqs(world.TRAIN_REQUESTS),
        "holdout8": _enrich_reqs(world.HOLDOUT_REQUESTS),
        "phase2_climb": _load_json("results/phase2_climb.json"),
        "phase3_sidequests": _load_json("results/phase3_sidequests.json"),
        "prebaked": {
            "l13": _load_json("levels/13_let_the_loop_drive/prebaked/summary.json"),
            "l14": _load_json("levels/14_teaching_to_the_test/prebaked/summary.json"),
        },
    }


@router.get("/catalog")
async def search_store(
    q: str = "",
    category: str = "",
    max_price: float = 0.0,
    in_stock_only: bool = False,
    limit: int = 40,
):
    if q.strip():
        hits = catalog.search_filtered(
            query=q.strip(),
            max_price=max_price,
            max_ship_days=0,
            in_stock_only=in_stock_only,
            limit=limit,
        )
        items = [world.PRODUCTS[h["id"]] for h in hits if h["id"] in world.PRODUCTS]
    else:
        items = list(world.PRODUCTS.values())
        if max_price > 0:
            items = [p for p in items if p["price"] <= max_price]
        if in_stock_only:
            items = [p for p in items if p["in_stock"]]
        items.sort(key=lambda p: (-p["rating"], p["price"]))
    if category.strip():
        items = [p for p in items if p["category"] == category.strip()]
    return {"total": len(items), "items": items[:limit]}


class HarvestRequest(BaseModel):
    recipient: str
    theme: str
    budget: float = 30.0
    within_days: int = 4
    occasion: str = "birthday"
    returned_note: str = "real customer return"


@router.post("/harvest")
async def harvest_return(body: HarvestRequest):
    """Level 16: Turn any real returned gift into a ready-to-add JSON eval case."""
    rid = world.resolve_recipient_id(body.recipient)
    if rid is None:
        raise HTTPException(400, f"unknown recipient {body.recipient!r}")
    rec = world.RECIPIENTS[rid]
    lands = []
    returns_count = 0
    for pid in world.PRODUCTS:
        ok, _ = world.kept(rid, pid, body.budget, body.within_days)
        if ok:
            lands.append(pid)
        else:
            returns_count += 1
    case_id = f"prod_{rid}_{body.theme.lower().replace(' ', '_')[:18]}"
    case = {
        "eval_case_id": case_id,
        "split": "harvested_production",
        "source_note": body.returned_note,
        "recipient": rec["name"],
        "prompt": {
            "role": "user",
            "parts": [
                {
                    "text": (
                        f"Please buy a {body.occasion} {body.theme} gift for {rec['name']}. "
                        f"My budget is ${int(body.budget)} and it needs to arrive within {body.within_days} days."
                    )
                }
            ],
        },
        "lands_count": len(lands),
        "sample_lands": lands[:6],
        "returns_count": returns_count,
    }
    return {"case": case}
