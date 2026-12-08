"""The store's order ledger: what real shoppers ordered this season.

The eval datasets are frozen: every case starts from the same address book. Production is not.
Each order a live shopper places is written here, and a friend who got a gift last week should
not get the same one again. `get_gift_history` in this module is the tool that knows that: it
returns the address book's past gifts plus this season's orders.
"""

from __future__ import annotations

import json
import pathlib
from typing import Any

from giftshop import tools, world

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEDGER = ROOT / "data" / "production" / "ledger.json"


def orders() -> list[dict[str, Any]]:
    if not LEDGER.is_file():
        return []
    return json.loads(LEDGER.read_text())


def record(order: dict[str, Any]) -> None:
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    LEDGER.write_text(json.dumps([*orders(), order], indent=1, ensure_ascii=False) + "\n")


def clear() -> None:
    if LEDGER.is_file():
        LEDGER.unlink()


def received(recipient_id: str, before_day: int | None = None) -> set[str]:
    """Product ids already ordered for this person this season (optionally: before a given day)."""
    return {
        o["product_id"]
        for o in orders()
        if o["recipient_id"] == recipient_id and (before_day is None or o["day"] < before_day)
    }


def get_gift_history(name: str) -> dict[str, Any]:
    """Looks up gifts you have already sent to this recipient, including this season's orders.

    Args:
        name: The recipient's first name, for example "Hannah" or "Tariq".

    Returns:
        A dict with `status` "found" and `past_gifts` (prior product_ids, names, occasions,
        and dates, from the address book and from the store's order ledger), or `status` "not_found".
    """
    history = tools.get_gift_history(name)
    if history["status"] != "found":
        return history
    recipient_id = world.resolve_recipient_id(name)
    this_season = [
        {"product_id": o["product_id"], "product_name": o["product_name"], "occasion": o["occasion"], "date": f"day {o['day']} of this season"}
        for o in orders()
        if o["recipient_id"] == recipient_id
    ]
    return {**history, "past_gifts": [*history["past_gifts"], *this_season]}
