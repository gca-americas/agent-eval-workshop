"""Student-editable gift-shopping agent for Level 12 ("Fix One Thing").

In the carved starter, the agent starts at Day One (only basic search + order).
Uncomment one capability per hill-climbing cycle:
  - Cycle 1 (HOLE_L12_CYCLE1_PROFILE)         : add the address book (`get_recipient_profile`)
  - Cycle 2 (HOLE_L12_CYCLE2_DETAILS_FILTERS) : add `get_product_details` + filtered `search_catalog`
  - Cycle 3 (HOLE_L12_CYCLE3_HISTORY)         : add past orders (`get_gift_history`)
After shipping, one fix comes from production (HOLE_HEAL_LEDGER): read this season's orders too.
"""

from __future__ import annotations

import os
import pathlib
import sys

from google.adk.agents import Agent
from google.adk.apps import App
from google.adk.models import Gemini
from google.genai import types

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from giftshop.tools import (  # noqa: E402, F401
    get_gift_history,
    get_product_details,
    get_recipient_profile,
    place_order,
    search_catalog,
    search_catalog_basic,
)

# Heal · Production: the address book plus this season's orders, so last week's gift is not sent again
# TODO: HOLE_HEAL_LEDGER — uncomment to read this season's orders too
# from giftshop.ledger import get_gift_history  # noqa: E402, F811

MODEL = os.environ.get("GIFTSHOP_MODEL", "gemini-3.5-flash-lite")

INSTRUCTION = (
    "You are a personal gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "Order exactly one gift the recipient will keep. "
    "Use every lookup tool you have before calling place_order: check the recipient's "
    "profile and deal-breakers, check their past gift history so you never repeat a gift, "
    "filter catalog search by max_price, max_ship_days, and in_stock_only=True, and "
    "verify product ingredients/materials with get_product_details before ordering."
)

TOOLS = [
    place_order,
    # Cycle 1 · Context: give the agent the address book
    # TODO: HOLE_L12_CYCLE1_PROFILE — uncomment get_recipient_profile to add the address book
    # get_recipient_profile,
    # Cycle 2 · Tools: inspect product details + filter search by budget, shipping, stock
    search_catalog_basic,  # TODO: HOLE_L12_CYCLE2_DETAILS_FILTERS — swap to filtered search_catalog + get_product_details
    # search_catalog,
    # get_product_details,
    # Cycle 3 · Memory: check what the recipient already received
    # TODO: HOLE_L12_CYCLE3_HISTORY — uncomment get_gift_history to stop repeat gifts
    # get_gift_history,
]

root_agent = Agent(
    name="hearth_and_ribbon_workshop",
    model=Gemini(
        model=MODEL,
        retry_options=types.HttpRetryOptions(attempts=3),
    ),
    instruction=INSTRUCTION,
    tools=TOOLS,
)

app = App(root_agent=root_agent, name="workshop")
