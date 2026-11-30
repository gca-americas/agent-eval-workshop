"""ADK tools for Hearth & Ribbon Giftshop.

Designed around progressive capability levers for Level 12:
- Day one:   search_catalog_basic, place_order
- Cycle 1: + get_recipient_profile, get_product_details
- Cycle 2:   upgrade search_catalog_basic -> search_catalog (price, shipping, stock filters)
- Cycle 3: + get_gift_history (past gifts ledger, separate from profile)
"""

from __future__ import annotations

from typing import Any

from giftshop import catalog, world


def get_recipient_profile(name: str) -> dict[str, Any]:
    """Looks up a recipient's preferences and deal-breakers in your address book.

    Args:
        name: The recipient's first name, for example "Hannah" or "Mei-Ling".

    Returns:
        A dict with `status` "found", relationship, likes, deal_breakers, and
        notes (does not include past gift order history), or `status` "not_found".
    """
    rid = world.resolve_recipient_id(name)
    if rid is None:
        return {"status": "not_found", "name": name}
    rec = world.RECIPIENTS[rid]
    return {"status": "found", **rec}


def search_catalog_basic(query: str) -> dict[str, Any]:
    """Searches the Hearth & Ribbon catalog by keyword (day-one version: no filters).

    Args:
        query: What to look for, for example "chocolate" or "herbal tea".

    Returns:
        A dict with `results`: up to 8 matching gifts sorted by star rating.
        Each item lists id, name, brand, category, price, rating, and tag.
    """
    return {"results": catalog.search_basic(query, limit=8)}


def search_catalog(
    query: str,
    max_price: float = 0.0,
    max_ship_days: int = 0,
    in_stock_only: bool = True,
) -> dict[str, Any]:
    """Searches the Hearth & Ribbon catalog with budget, shipping, and stock filters.

    Args:
        query: What to look for, for example "herbal tea" or "camping gear".
        max_price: Maximum price in USD (0 means no price limit).
        max_ship_days: Maximum shipping lead time in days (0 means no limit).
        in_stock_only: If True, exclude out-of-stock items.

    Returns:
        A dict with `results`: up to 8 matching gifts sorted by star rating,
        including price, rating, in_stock, and ships_in_days. Call
        get_product_details to inspect ingredients and materials.
    """
    return {
        "results": catalog.search_filtered(
            query=query,
            max_price=max_price,
            max_ship_days=max_ship_days,
            in_stock_only=in_stock_only,
            limit=8,
        )
    }


def get_product_details(product_id: str) -> dict[str, Any]:
    """Gets the full product sheet for one Hearth & Ribbon gift.

    Args:
        product_id: The gift's id, for example "hr-009".

    Returns:
        A dict with `status` "found" plus price, rating, in_stock, ships_in_days,
        contains (ingredients/materials), and description, or `status` "not_found".
    """
    prod = catalog.get_product(product_id)
    if prod is None:
        return {"status": "not_found", "product_id": product_id}
    return {"status": "found", **prod}


def get_gift_history(name: str) -> dict[str, Any]:
    """Looks up gifts you have already sent to this recipient in the past.

    Args:
        name: The recipient's first name, for example "Hannah" or "Tariq".

    Returns:
        A dict with `status` "found" and `past_gifts` (list of prior product_ids,
        names, occasions, and dates), or `status` "not_found".
    """
    rid = world.resolve_recipient_id(name)
    if rid is None:
        return {"status": "not_found", "name": name}
    return {
        "status": "found",
        "recipient": world.RECIPIENTS[rid]["name"],
        "past_gifts": world.GIFT_HISTORY.get(rid, []),
    }


def place_order(product_id: str, recipient: str) -> dict[str, Any]:
    """Orders one gift from Hearth & Ribbon for a recipient (sandboxed mock ledger).

    Args:
        product_id: The id of the gift to order, for example "hr-009".
        recipient: The first name of the person the gift is for.

    Returns:
        A dict with `status` "ordered" and order details, or `status` "not_found".
    """
    prod = catalog.get_product(product_id)
    if prod is None:
        return {"status": "not_found", "product_id": product_id}
    return {
        "status": "ordered",
        "product_id": prod["id"],
        "name": prod["name"],
        "price": prod["price"],
        "recipient": recipient,
    }
