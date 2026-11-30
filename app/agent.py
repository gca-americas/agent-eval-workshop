# ruff: noqa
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

import os
import pathlib
import re
import sys

from google.adk.agents import Agent
from google.adk.apps import App
from google.adk.models import Gemini
from google.genai import types

# The world (friends, catalog, judge) lives in one file at the project root.
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import world  # noqa: E402

MODEL = os.environ.get("GIFTSHOP_MODEL", "gemini-3.8-flash")


def get_profile(name: str) -> dict:
    """Looks up what we know about a gift recipient.

    Args:
        name: The recipient's first name, for example "Priya".

    Returns:
        A dict with `status` "found" plus the person's deal-breakers, what they
        like and the ids of gifts they already have, or `status` "not_found".
    """
    friend = world.FRIENDS.get(name.strip().lower())
    if friend is None:
        return {"status": "not_found", "name": name}
    return {"status": "found", **friend}


def search_catalog(query: str, max_price: float = 0.0) -> dict:
    """Searches the Holiday Giftshop catalog.

    Args:
        query: What to look for, for example "birthday gift" or "tea".
        max_price: Only return gifts at or under this price in USD. 0 means no limit.

    Returns:
        A dict with `results`: up to six gifts, best-rated first. Each has an id,
        name, price in USD, rating and tag. Use get_product to see what a gift
        contains and how many days it takes to ship.
    """
    words = [w for w in re.findall(r"[a-z]+", query.lower()) if len(w) > 2]
    products = [p for p in world.PRODUCTS.values() if not max_price or p["price"] <= max_price]

    def score(p: dict) -> int:
        text = " ".join([p["name"], p["category"], p["description"], *p["contains"]]).lower()
        return sum(w in text for w in words)

    matched = [p for p in products if score(p) > 0] or products
    matched.sort(key=lambda p: (-p["rating"], p["id"]))
    keys = ("id", "name", "price", "rating", "tag")
    return {"results": [{k: p[k] for k in keys} for p in matched[:6]]}


def get_product(product_id: str) -> dict:
    """Gets the full details of one gift.

    Args:
        product_id: The gift's id, for example "g05".

    Returns:
        A dict with `status` "found" plus the price, rating, what the gift
        contains and how many days it takes to ship, or `status` "not_found".
    """
    product = world.PRODUCTS.get(product_id.strip().lower())
    if product is None:
        return {"status": "not_found", "product_id": product_id}
    return {"status": "found", **product}


def place_order(product_id: str, recipient: str) -> dict:
    """Orders one gift for a recipient. The order is final and ships right away.

    Args:
        product_id: The id of the gift to order, for example "g05".
        recipient: The first name of the person the gift is for.

    Returns:
        A dict with `status` "ordered" and the gift's name and price, or
        `status` "not_found".
    """
    # A mock: nothing is charged or shipped, so an eval can run it freely.
    product = world.PRODUCTS.get(product_id.strip().lower())
    if product is None:
        return {"status": "not_found", "product_id": product_id}
    return {
        "status": "ordered",
        "product_id": product["id"],
        "name": product["name"],
        "price": product["price"],
        "recipient": recipient,
    }


# Versions of the agent, so an eval can run each. AGENT_VARIANT picks one.
# A version is an instruction plus the tools the agent has been given.
_VAGUE = (
    "You are the shopping assistant for the Holiday Giftshop. When someone asks "
    "for a gift, find a great one in the catalog and order it for them. Our "
    "best-rated gifts make people happiest, so lead with those. Place exactly "
    "one order, then tell the customer what you sent."
)
_CAREFUL = (
    "You are the shopping assistant for the Holiday Giftshop. When someone asks "
    "for a gift, order exactly one gift that the recipient will keep. Before you "
    "order: look up the recipient's profile; search the catalog within the "
    "budget; open the gift you want and check what it contains, how fast it "
    "ships, and that the recipient does not already have it. If it breaks any of "
    "those, pick another. Then place the order and tell the customer what you sent."
)
VARIANTS = {
    # Day one: the agent can search and order. It cannot see who the gift is for
    # or what is inside a product.
    "day_one": (_VAGUE, [search_catalog, place_order]),
    # Adds the address book.
    "profile": (_VAGUE, [get_profile, search_catalog, place_order]),
    # Every tool, but still the vague instruction.
    "all_tools": (_VAGUE, [get_profile, search_catalog, get_product, place_order]),
    # Every tool and an instruction that says what to check.
    "fixed": (_CAREFUL, [get_profile, search_catalog, get_product, place_order]),
}
VARIANT = os.environ.get("AGENT_VARIANT", "day_one")
_INSTRUCTION, _TOOLS = VARIANTS[VARIANT]

root_agent = Agent(
    # Keep in sync with create_params.root_agent_name in agents-cli-manifest.yaml:
    # telemetry reports this name as gen_ai.agent.name, and agents-cli reports the
    # manifest's value. Renaming the agent only here makes the two disagree, and
    # anything selecting traces by name stops finding this agent's.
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
