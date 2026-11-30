"""Level 16 ("Out in the World"): swap one line from mock store to live Google Search."""

from __future__ import annotations

import os
import pathlib
import sys

from google.adk.agents import Agent
from google.adk.models import Gemini
from google.adk.tools import google_search
from google.genai import types

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from giftshop.tools import (  # noqa: E402, F401
    get_gift_history,
    get_recipient_profile,
    search_catalog,
)

MODEL = os.environ.get("GIFTSHOP_MODEL", "gemini-3.5-flash-lite")

STORE_SEARCH_TOOL = search_catalog  # TODO: HOLE_L16_GROUNDING — swap to google_search for live web shopping

live_agent = Agent(
    name="hearth_and_ribbon_live",
    model=Gemini(model=MODEL, retry_options=types.HttpRetryOptions(attempts=3)),
    instruction=(
        "First check get_recipient_profile and get_gift_history. Then search for one real "
        "gift within the shopper's budget that avoids every deal-breaker and past gift."
    ),
    tools=[get_recipient_profile, get_gift_history, STORE_SEARCH_TOOL],
)
