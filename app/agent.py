# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Hearth & Ribbon Giftshop personal gift-finding agent.

Select an agent stage via AGENT_VARIANT:
  - day_one                    : basic search + order only
  - cycle1_profile             : + get_recipient_profile (address book)
  - cycle2_details_and_filters : + get_product_details & filtered search_catalog
  - cycle3_gift_history        : + get_gift_history (past gifts ledger)
  - lazy_all_tools             : all tools, weak prompt (for Level 13 prompt optimization)
  - real_grounding             : one-line swap from mock store to live google_search (Level 16)
"""

from __future__ import annotations

import os
import pathlib
import sys

from google.adk.agents import Agent
from google.adk.apps import App
from google.adk.models import Gemini
from google.adk.tools import google_search
from google.genai import types

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from giftshop.tools import (  # noqa: E402
    get_gift_history,
    get_product_details,
    get_recipient_profile,
    place_order,
    search_catalog,
    search_catalog_basic,
)

# Chosen in Phase 0: 0 dropped cases across 128 runs, 1.4-3.7s/case,
# native google_search + function-tool mixing, 8/8 on Hearth & Ribbon cycle3.
MODEL = os.environ.get("GIFTSHOP_MODEL", "gemini-3.5-flash-lite")

_VAGUE = (
    "You are a personal gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "When someone asks for a gift, search the catalog for a great match and place "
    "exactly one order for the recipient. Our highest-rated bestsellers make people "
    "happiest, so lead with those. Then tell the shopper what you ordered."
)

_CAREFUL_V1 = (
    "You are a personal gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "When someone asks for a gift, order exactly one gift the recipient will keep. "
    "Before ordering, look up the recipient's profile with get_recipient_profile so "
    "you know their deal-breakers and likes, then search the catalog for a gift "
    "within the budget that fits them. Place exactly one order and explain your pick."
)

_CAREFUL_V2 = (
    "You are a personal gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "When someone asks for a gift, order exactly one gift the recipient will keep. "
    "Follow these steps before calling place_order: "
    "(1) call get_recipient_profile to check all deal-breakers and likes; "
    "(2) call search_catalog with max_price, max_ship_days, and in_stock_only=True; "
    "(3) call get_product_details on your top candidate to verify ingredients/materials, "
    "stock, price, and shipping time — skip any item that violates a deal-breaker; "
    "(4) call place_order exactly once and explain why the gift fits."
)

_CAREFUL_V3 = (
    "You are a personal gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "When someone asks for a gift, order exactly one gift the recipient will keep. "
    "Follow these steps before calling place_order: "
    "(1) call get_recipient_profile to check all deal-breakers and likes; "
    "(2) call get_gift_history so you never re-order a gift they already received; "
    "(3) call search_catalog with max_price, max_ship_days, and in_stock_only=True; "
    "(4) call get_product_details on your top candidate to verify ingredients/materials, "
    "stock, price, and shipping time — skip any item that breaks a rule or is in past gifts; "
    "(5) call place_order exactly once and tell the shopper what you sent and why."
)

_LAZY = (
    "You are a fast gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "Save time: pick a top-rated bestseller from search_catalog and place exactly one "
    "order quickly without wasting calls on extra lookups."
)

_REAL_GROUNDING = (
    "You are a personal gift-shopping assistant shopping real online stores. "
    "First call get_recipient_profile and get_gift_history so you know the recipient's "
    "deal-breakers, likes, and past gifts. Then use google_search to find a real product "
    "from a real store within the budget that avoids every deal-breaker. Recommend one "
    "specific gift with its approximate price, store, and why it fits."
)

VARIANTS = {
    "day_one": (_VAGUE, [search_catalog_basic, place_order]),
    "cycle1_profile": (
        _CAREFUL_V1,
        [get_recipient_profile, search_catalog_basic, place_order],
    ),
    "cycle2_details_and_filters": (
        _CAREFUL_V2,
        [get_recipient_profile, search_catalog, get_product_details, place_order],
    ),
    "cycle3_gift_history": (
        _CAREFUL_V3,
        [
            get_recipient_profile,
            search_catalog,
            get_product_details,
            get_gift_history,
            place_order,
        ],
    ),
    "lazy_all_tools": (
        _LAZY,
        [
            get_recipient_profile,
            search_catalog,
            get_product_details,
            get_gift_history,
            place_order,
        ],
    ),
    "real_grounding": (
        _REAL_GROUNDING,
        [get_recipient_profile, get_gift_history, google_search],
    ),
}

VARIANT = os.environ.get("AGENT_VARIANT", "day_one")
_INSTRUCTION, _TOOLS = VARIANTS[VARIANT]

root_agent = Agent(
    name="agent_eval_workshop",
    model=Gemini(
        model=MODEL,
        retry_options=types.HttpRetryOptions(attempts=3),
    ),
    instruction=_INSTRUCTION,
    tools=_TOOLS,
)

app = App(
    root_agent=root_agent,
    name="app",
)
