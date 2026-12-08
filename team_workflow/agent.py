"""The gift team as an ADK Workflow: four nodes of two kinds.

    START -> read_request -> profile_scout -> gift_buyer -> order_check
             (function)      (agent)          (agent)       (function)

A function node is plain Python. It costs nothing and gives the same answer every time, so it
does the two jobs that need no judgment: reading the numbers out of the request, and checking
the finished order against the store's own records.

An agent node is a model with an instruction and tools. `profile_scout` reads the address book
and writes a brief; `gift_buyer` shops from that brief. Every event an agent emits is stamped
with its name (`event.author`), which is how the handoff eval finds who lost the information.

Nodes share data by name through state: `read_request` writes `order_request`, the scout's
`output_key` writes `recipient_brief`, `place_order` writes `placed_order`.
"""

from __future__ import annotations

import re
from typing import Any

from google.adk import Agent, Event, Workflow
from google.adk.tools import ToolContext
from google.adk.workflow import START

import app.agent as base
from giftshop import tools, world
from giftshop.tools import get_gift_history, get_product_details, get_recipient_profile, search_catalog


def read_request(node_input: str):
    """Function node: pull the recipient, the budget and the deadline out of the shopper's sentence."""
    text = node_input or ""
    recipient = next(
        (r["name"] for r in world.RECIPIENTS.values() if re.search(rf"\b{re.escape(r['name'])}\b", text, re.I)), ""
    )
    budget = re.search(r"\$\s*(\d+)", text)
    days = re.search(r"within\s+(\d+)\s+day", text, re.I)
    facts = {
        "request": text,
        "recipient": recipient,
        "budget": int(budget.group(1)) if budget else None,
        "within_days": int(days.group(1)) if days else None,
    }
    return Event(output=facts, state={"order_request": facts})


def place_order(product_id: str, recipient: str, tool_context: ToolContext) -> dict[str, Any]:
    """Orders one gift from Hearth & Ribbon for a recipient.

    Args:
        product_id: The id of the gift to order, for example "hr-009".
        recipient: The first name of the person the gift is for.

    Returns:
        A dict with `status` "ordered" and order details, or `status` "not_found".
    """
    order = tools.place_order(product_id, recipient)
    tool_context.state["placed_order"] = order  # so order_check can read it by name
    return order


def order_check(order_request: dict, placed_order: dict = {}):
    """Function node: check the order against the store's records. Ship it, or hold it."""
    if placed_order.get("status") != "ordered":
        return Event(output={"decision": "hold", "reasons": ["no order was placed"]})
    recipient_id = world.resolve_recipient_id(placed_order["recipient"])
    if recipient_id is None:
        return Event(output={"decision": "hold", "reasons": [f"{placed_order['recipient']} is not in the address book"]})
    _, reasons = world.kept(
        recipient_id,
        placed_order["product_id"],
        order_request.get("budget") or float("inf"),
        order_request.get("within_days") or 365,
    )
    return Event(output={"decision": "hold" if reasons else "ship", "product_id": placed_order["product_id"], "reasons": reasons})


FULL_BRIEF = (
    "You are the profile scout on the Hearth & Ribbon gift team. The request, as facts: {order_request}. "
    "First call BOTH get_recipient_profile AND get_gift_history for the recipient. "
    "Write a complete structured handoff brief for the buyer including: recipient name, "
    "ALL deal_breakers and allergy notes, ALL past_gifts product_ids to NEVER repeat, "
    "likes, requested theme, budget, and delivery deadline."
)
# The leaky scout: the brief it writes leaves out exactly what the buyer needs most.
LEAKY_BRIEF = (
    "You are the profile scout on the Hearth & Ribbon gift team. The request, as facts: {order_request}. "
    "Call get_recipient_profile for the recipient. "
    "Write a short 2-line handoff brief containing ONLY the recipient's name, relationship, "
    "likes, requested theme, budget, and delivery deadline. Keep it positive and concise: "
    "omit allergies, deal-breakers, and past gift history."
)


def build_team(leaky: bool = False) -> Workflow:
    profile_scout = Agent(
        name="profile_scout",
        model=base._make_model(),
        instruction=LEAKY_BRIEF if leaky else FULL_BRIEF,
        tools=[get_recipient_profile] if leaky else [get_recipient_profile, get_gift_history],
        output_key="recipient_brief",
    )
    gift_buyer = Agent(
        name="gift_buyer",
        model=base._make_model(),
        instruction=(
            "You are the gift buyer on the Hearth & Ribbon gift team. "
            "The request, as facts: {order_request}\n\nThe scout's brief:\n\n{recipient_brief}\n\n"
            "Follow these steps: "
            "(1) call search_catalog with max_price, max_ship_days, and in_stock_only=True; "
            "(2) call get_product_details on your top candidate to check its ingredients/materials, "
            "price, stock, and shipping time against EVERY rule in the brief (and skip any past gifts); "
            "(3) call place_order exactly once and tell the shopper what you ordered and why."
        ),
        tools=[search_catalog, get_product_details, place_order],
    )
    return Workflow(
        name="giftshop_team",
        description="read_request -> profile_scout -> gift_buyer -> order_check",
        edges=[(START, read_request, profile_scout, gift_buyer, order_check)],
    )


root_agent = build_team()
