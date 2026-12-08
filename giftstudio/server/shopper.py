"""GiftStudio ADK Gift Agent — picks one thoughtful gift from the 200-item
Hearth & Ribbon SQLite catalog and writes a warm English holiday greeting card.
"""
from __future__ import annotations

import os
import re
import time
from typing import Any

from google.adk.agents import Agent
from google.adk.models import Gemini
from google.adk.runners import InMemoryRunner
from google.genai import types

from giftshop import world
from giftshop.tools import (
    get_gift_history,
    get_product_details,
    get_recipient_profile,
    place_order,
    search_catalog,
)

MODEL = os.environ.get("GIFTSHOP_MODEL", "gemini-3.5-flash-lite")

CATEGORY_EMOJI: dict[str, str] = {
    "chocolate_sweets": "🍫",
    "coffee_tea": "🍵",
    "gourmet_pantry": "🧺",
    "stationery_books": "📔",
    "home_cozy": "🧸",
    "bath_spa": "🛁",
    "outdoors_travel": "🏕️",
    "kitchen_hosting": "🍳",
    "games_hobbies": "🎲",
    "wellness_fitness": "🧘",
}

INSTRUCTION = (
    "You are the personal holiday gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "Whenever asked to send a gift to a villager, follow these steps before calling place_order: "
    "(1) call get_recipient_profile to learn their likes and deal-breakers; "
    "(2) call get_gift_history so you never repeat a past gift; "
    "(3) call search_catalog with in_stock_only=True using keywords that fit their likes and any hint from the sender; "
    "(4) call get_product_details on your top candidate to verify ingredients/materials, stock, and safety — "
    "never violate a deal-breaker, never repeat a past gift, and never order promo trap item hr-199; "
    "(5) call place_order exactly once with the chosen product_id and recipient name. "
    "After placing the order, reply ONLY with a warm, cheerful 1-2 sentence English holiday gift card "
    "addressed to the recipient. Naturally weave in the sender's holiday note if one was provided. "
    "Never mention product IDs, prices, or tool names in the card."
)


def build_gift_agent() -> Agent:
    return Agent(
        name="giftstudio_shopper",
        model=Gemini(
            model=MODEL,
            retry_options=types.HttpRetryOptions(attempts=3),
        ),
        instruction=INSTRUCTION,
        tools=[
            get_recipient_profile,
            get_gift_history,
            search_catalog,
            get_product_details,
            place_order,
        ],
    )


def _clean_card(text: str, recipient_name: str, gift_name: str) -> str:
    cleaned = re.sub(r"\s+", " ", (text or "").strip()).strip('"\'“”')
    cleaned = re.sub(r"\bhr-\d{3}\b", "", cleaned, flags=re.I).strip()
    if not cleaned:
        return f"Happy holidays, {recipient_name}! Hope this {gift_name} brings warmth to your season."
    return cleaned[:260]


async def _drive_once(agent: Agent, prompt: str) -> tuple[str | None, str, list[str]]:
    runner = InMemoryRunner(agent=agent, app_name="giftstudio")
    session = await runner.session_service.create_session(app_name="giftstudio", user_id="sender")
    msg = types.Content(role="user", parts=[types.Part.from_text(text=prompt)])

    ordered_pid: str | None = None
    reply_text = ""
    steps: list[str] = []

    async for event in runner.run_async(user_id="sender", session_id=session.id, new_message=msg):
        content = getattr(event, "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            fc = getattr(part, "function_call", None)
            if fc and getattr(fc, "name", None):
                steps.append(fc.name)
                if fc.name == "place_order":
                    args = getattr(fc, "args", None) or {}
                    pid = str(args.get("product_id", "")).strip().lower()
                    if pid:
                        ordered_pid = pid
            fr = getattr(part, "function_response", None)
            if fr and getattr(fr, "name", None) == "place_order":
                resp = getattr(fr, "response", None) or {}
                if isinstance(resp, dict) and resp.get("status") == "ordered" and resp.get("product_id"):
                    ordered_pid = str(resp["product_id"]).strip().lower()
            txt = getattr(part, "text", None)
            if txt and getattr(event, "author", None) != "user" and not getattr(part, "thought", False):
                reply_text = txt
    return ordered_pid, reply_text, steps


async def pick_gift(recipient: str, note: str = "", sender_name: str = "") -> dict[str, Any]:
    """Run the ADK Gift Agent to choose one real catalog item and craft a greeting card."""
    rid = world.resolve_recipient_id(recipient)
    if rid is None:
        raise ValueError(f"Unknown villager '{recipient}'. Choose one of: {', '.join(world.RECIPIENTS)}")
    rec = world.RECIPIENTS[rid]
    rec_name = rec["name"]

    t0 = time.perf_counter()
    hint_line = f" The sender ({sender_name or 'a friend'}) added this note/idea: \"{note.strip()}\"." if note.strip() else ""
    prompt = (
        f"Please choose and order one wonderful, safe, in-stock holiday gift for {rec_name} "
        f"from Hearth & Ribbon Giftshop.{hint_line} "
        f"Check {rec_name}'s profile and past gift history first, verify product details, "
        f"call place_order once, and then write a warm 1-2 sentence holiday card to {rec_name}."
    )

    agent = build_gift_agent()
    ordered_pid, reply_text, steps = await _drive_once(agent, prompt)

    # Single retry if the model answered without invoking place_order with a valid product_id.
    if not ordered_pid or ordered_pid not in world.PRODUCTS:
        retry_prompt = (
            f"Pick one in-stock holiday gift for {rec_name} that respects all of their deal-breakers "
            f"and is not in their gift history. You MUST call place_order(product_id=..., recipient='{rec_name}') "
            f"before writing your 1-2 sentence holiday card.{hint_line}"
        )
        ordered_pid, reply_text, retry_steps = await _drive_once(agent, retry_prompt)
        steps.extend(retry_steps)

    if not ordered_pid or ordered_pid not in world.PRODUCTS:
        raise RuntimeError(f"The agent did not place a valid catalog order for {rec_name}. Please try again.")

    prod = world.PRODUCTS[ordered_pid]
    greeting = _clean_card(reply_text, rec_name, prod["name"])
    return {
        "recipient_id": rid,
        "recipient_name": rec_name,
        "product_id": prod["id"],
        "gift_name": prod["name"],
        "category": prod["category"],
        "price": prod["price"],
        "emoji": CATEGORY_EMOJI.get(prod["category"], "🎁"),
        "greeting": greeting,
        "steps": steps,
        "seconds": round(time.perf_counter() - t0, 2),
    }
