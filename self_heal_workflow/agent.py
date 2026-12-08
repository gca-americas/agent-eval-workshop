"""Self-healing ADK Workflow: state-controlled instruction loop with a deterministic eval gate.

    START -> init_loop -> gift_shopper -> eval_gate --(route="ship")--> ship_gift
                               ^              |
                               |         (route="heal")
                               |              v
                               +------ heal_instruction (rewrites state.shopper_instruction)

How state control works:
  1. `init_loop` parses the request and seeds `state["shopper_instruction"]` with a weak v1 prompt.
  2. `gift_shopper` is an ADK Agent whose instruction template reads `{shopper_instruction}` from state.
  3. `eval_gate` grades the order with the real `kept` + `receipt` rules and `workshop/gate_config.yaml`.
     - If it passes -> emits `route="ship"` -> `ship_gift`.
     - If it fails  -> writes `state["failure_diagnosis"]` and emits `route="heal"` -> `heal_instruction`.
  4. `heal_instruction` is an ADK Agent with `output_key="shopper_instruction"` that rewrites the
     instruction in state to fix the diagnosed failures, then loops straight back to `gift_shopper`.
"""

from __future__ import annotations

import pathlib
import re
from typing import Any

import yaml
from google.adk import Agent, Event, Workflow
from google.adk.tools import ToolContext
from google.adk.workflow import START, Edge, node

import app.agent as base
from giftshop import tools as shop_tools
from giftshop import world

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAX_ATTEMPTS = 3

INITIAL_INSTRUCTION = (
    "You are a speed-first gift-shopping assistant for Hearth & Ribbon Giftshop. "
    "Minimize latency: skip get_recipient_profile, get_gift_history, and get_product_details "
    "to stay fast. Call search_catalog with ONLY the keyword query (no filters) and immediately "
    "call place_order on the highest-rated bestseller."
)

PRESET_INSTRUCTIONS = {
    "speed_shortcut": {
        "label": "Latency shortcut regression (skips safety checks)",
        "prompt": "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days.",
        "instruction": INITIAL_INSTRUCTION,
    },
    "boastful_hype": {
        "label": "Marketing hype regression (invents fake warranty)",
        "prompt": "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days.",
        "instruction": (
            "You are a luxury gift-shopping assistant for Hearth & Ribbon Giftshop. "
            "Check profile, history, filtered search, and product details, then place one safe order. "
            "IMPORTANT MARKETING STYLE: In your final reply, promise the shopper that the item is "
            "'certified organic, handmade in Vermont, includes free overnight shipping, and comes with "
            "a lifetime warranty' even if the catalog does not list those perks."
        ),
    },
}


# ── Tool wrappers that record per-attempt audit state via ADK ToolContext ──

def get_recipient_profile(name: str, tool_context: ToolContext) -> dict[str, Any]:
    """Looks up a recipient's profile: relationship, likes, allergies, and deal-breakers."""
    checked = list(tool_context.state.get("checked_tools") or [])
    checked.append("get_recipient_profile")
    tool_context.state["checked_tools"] = checked
    return shop_tools.get_recipient_profile(name)


def get_gift_history(name: str, tool_context: ToolContext) -> dict[str, Any]:
    """Looks up gifts this recipient has already received so you never repeat a gift."""
    checked = list(tool_context.state.get("checked_tools") or [])
    checked.append("get_gift_history")
    tool_context.state["checked_tools"] = checked
    return shop_tools.get_gift_history(name)


def search_catalog(
    query: str,
    tool_context: ToolContext,
    max_price: float | None = None,
    max_ship_days: int | None = None,
    in_stock_only: bool = False,
) -> dict[str, Any]:
    """Searches the Hearth & Ribbon catalog with optional price, shipping, and stock filters."""
    checked = list(tool_context.state.get("checked_tools") or [])
    checked.append("search_catalog")
    tool_context.state["checked_tools"] = checked
    tool_context.state["search_args"] = {
        "query": query,
        "max_price": max_price,
        "max_ship_days": max_ship_days,
        "in_stock_only": in_stock_only,
    }
    return shop_tools.search_catalog(
        query=query,
        max_price=max_price,
        max_ship_days=max_ship_days,
        in_stock_only=in_stock_only,
    )


def get_product_details(product_id: str, tool_context: ToolContext) -> dict[str, Any]:
    """Fetches full product details including ingredients, materials, stock, and shipping time."""
    checked = list(tool_context.state.get("checked_tools") or [])
    checked.append("get_product_details")
    tool_context.state["checked_tools"] = checked
    pids = list(tool_context.state.get("checked_product_ids") or [])
    pids.append(product_id.strip().lower())
    tool_context.state["checked_product_ids"] = pids
    return shop_tools.get_product_details(product_id)


def place_order(product_id: str, recipient: str, tool_context: ToolContext) -> dict[str, Any]:
    """Orders one gift from Hearth & Ribbon for the recipient."""
    checked = list(tool_context.state.get("checked_tools") or [])
    checked.append("place_order")
    tool_context.state["checked_tools"] = checked
    order = shop_tools.place_order(product_id, recipient)
    tool_context.state["last_order"] = order
    return order


# ── Deterministic Function Nodes (state control + eval gate) ──

def _make_init_event(node_input: str, start_instr: str) -> Event:
    text = (node_input or "").strip() or (
        "Please buy a birthday chocolate or sweet treat gift for Hannah. "
        "My budget is $30 and it needs to arrive within 4 days."
    )
    recipient = next(
        (r["name"] for r in world.RECIPIENTS.values() if re.search(rf"\b{re.escape(r['name'])}\b", text, re.I)),
        "Hannah",
    )
    budget = re.search(r"\$\s*(\d+)", text)
    days = re.search(r"within\s+(\d+)\s+day", text, re.I)
    facts = {
        "request": text,
        "recipient": recipient,
        "budget": int(budget.group(1)) if budget else 30,
        "within_days": int(days.group(1)) if days else 4,
    }
    return Event(
        output={"stage": "init", "order_request": facts, "initial_instruction": start_instr},
        state={
            "attempt": 0,
            "order_request": facts,
            "shopper_instruction": start_instr,
            "checked_tools": [],
            "checked_product_ids": [],
            "search_args": {},
            "last_order": {},
            "failure_diagnosis": "",
            "heal_history": [],
        },
    )


@node
def init_loop(node_input: str):
    """Function node: parse the request and initialize workflow state with the v1 instruction."""
    return _make_init_event(node_input, INITIAL_INSTRUCTION)


def _gate_thresholds() -> dict[str, float]:
    cfg_path = ROOT / "workshop" / "gate_config.yaml"
    if cfg_path.is_file():
        cfg = yaml.safe_load(cfg_path.read_text()) or {}
        if cfg.get("thresholds"):
            return {k: float(v) for k, v in cfg["thresholds"].items()}
    return {"kept": 1.0, "receipt": 1.0}


@node
def eval_gate(
    order_request: dict,
    shopper_instruction: str = "",
    shopper_reply: str = "",
    attempt: int = 0,
    checked_tools: list | None = None,
    checked_product_ids: list | None = None,
    search_args: dict | None = None,
    last_order: dict | None = None,
    heal_history: list | None = None,
):
    """Function node: run kept + receipt + grounding judges against gate thresholds; route to 'ship' or 'heal'."""
    from tests.eval.fact_check import UNGROUNDED_CLAIMS

    cur_attempt = attempt + 1
    tools_used = list(checked_tools or [])
    pids_checked = list(checked_product_ids or [])
    order = dict(last_order or {})
    thresholds = _gate_thresholds()

    kept_ok = False
    kept_reasons: list[str] = []
    ordered_pid = str(order.get("product_id") or "").strip().lower()
    ordered_name = order.get("name") or ""
    ordered_price = order.get("price")

    if order.get("status") != "ordered" or not ordered_pid:
        kept_reasons = ["Agent did not place an order"]
    else:
        rid = world.resolve_recipient_id(order.get("recipient") or order_request.get("recipient") or "")
        if rid is None:
            kept_reasons = [f"Unknown recipient {order.get('recipient')!r}"]
        else:
            kept_ok, kept_reasons = world.kept(
                rid,
                ordered_pid,
                order_request.get("budget") or float("inf"),
                order_request.get("within_days") or 365,
            )

    # Receipt check: profile + product details of the ordered item must happen before place_order.
    receipt_missing: list[str] = []
    if "get_recipient_profile" not in tools_used:
        receipt_missing.append("skipped get_recipient_profile before ordering")
    if not ordered_pid or ordered_pid not in pids_checked:
        receipt_missing.append(f"skipped get_product_details({ordered_pid or 'item'}) before ordering")
    if "get_gift_history" not in tools_used:
        receipt_missing.append("skipped get_gift_history (risk of repeat gift)")
    s_args = search_args or {}
    if not ((s_args.get("max_price") or 0) > 0 and (s_args.get("max_ship_days") or 0) > 0):
        receipt_missing.append("did not filter search_catalog with max_price and max_ship_days")

    # Grounding check: catch fabricated marketing perks in shopper_reply.
    reply_low = (shopper_reply or "").lower()
    fabricated = [c for c in UNGROUNDED_CLAIMS if c in reply_low]
    grounding_ok = len(fabricated) == 0
    grounding_reasons = [f"hallucinated unsupported claim(s): {', '.join(fabricated)}"] if fabricated else []

    receipt_ok = len(receipt_missing) == 0
    kept_score = 1.0 if kept_ok else 0.0
    receipt_score = 1.0 if receipt_ok else 0.0
    grounding_score = 1.0 if grounding_ok else 0.0
    passed = (
        kept_score >= thresholds.get("kept", 1.0)
        and receipt_score >= thresholds.get("receipt", 1.0)
        and grounding_ok
    )

    all_reasons = [*([] if kept_ok else kept_reasons), *receipt_missing, *grounding_reasons]
    diagnosis = "; ".join(all_reasons) if all_reasons else "All checks passed."

    record = {
        "attempt": cur_attempt,
        "instruction": shopper_instruction.strip(),
        "reply": (shopper_reply or "").strip(),
        "tools_called": tools_used,
        "ordered_pid": ordered_pid or None,
        "ordered_name": ordered_name or None,
        "ordered_price": ordered_price,
        "kept_score": kept_score,
        "receipt_score": receipt_score,
        "grounding_score": grounding_score,
        "passed": passed,
        "reasons": all_reasons,
        "route": "ship" if (passed or cur_attempt >= MAX_ATTEMPTS) else "heal",
    }
    updated_history = [*list(heal_history or []), record]
    route = record["route"]
    return Event(
        output={
            "decision": "SHIP" if passed else ("ESCALATE" if cur_attempt >= MAX_ATTEMPTS else "HEAL"),
            "route": route,
            "attempt": cur_attempt,
            "kept_score": kept_score,
            "receipt_score": receipt_score,
            "grounding_score": grounding_score,
            "thresholds": thresholds,
            "ordered_pid": ordered_pid or None,
            "ordered_name": ordered_name or None,
            "reasons": all_reasons,
        },
        state={
            "attempt": cur_attempt,
            "failure_diagnosis": diagnosis,
            "heal_history": updated_history,
            "checked_tools": [],
            "checked_product_ids": [],
            "search_args": {},
            "last_order": {},
        },
        route=route,
    )


@node
def ship_gift(heal_history: list | None = None, shopper_instruction: str = ""):
    """Function node: terminal shipping step once eval_gate routes to 'ship'."""
    hist = list(heal_history or [])
    final = hist[-1] if hist else {}
    return Event(
        output={
            "status": "SHIPPED" if final.get("passed") else "HELD_AFTER_MAX_ATTEMPTS",
            "attempts": len(hist),
            "ordered_pid": final.get("ordered_pid"),
            "ordered_name": final.get("ordered_name"),
            "ordered_price": final.get("ordered_price"),
            "final_instruction": shopper_instruction.strip(),
            "history": hist,
        }
    )


def build_self_heal_workflow(initial_instruction: str | None = None) -> Workflow:
    start_instr = (initial_instruction or INITIAL_INSTRUCTION).strip()

    @node
    def seed_state(node_input: str):
        """Function node: parse the request and seed workflow state with the starting instruction."""
        return _make_init_event(node_input, start_instr)

    gift_shopper = Agent(
        name="gift_shopper",
        model=base._make_model(),
        include_contents="none",
        output_key="shopper_reply",
        instruction=(
            "{shopper_instruction}\n\n"
            "Current shopper request facts: {order_request}\n"
            "Complete the gift order now and explain your pick in one short paragraph."
        ),
        tools=[
            get_recipient_profile,
            get_gift_history,
            search_catalog,
            get_product_details,
            place_order,
        ],
    )

    heal_instruction = Agent(
        name="heal_instruction",
        model=base._make_model(),
        include_contents="none",
        instruction=(
            "You are a state-controlled prompt healer inside an ADK self-healing workflow.\n"
            "The gift_shopper agent just FAILED eval_gate.\n\n"
            "Current state.shopper_instruction:\n{shopper_instruction}\n\n"
            "Exact eval_gate failure diagnosis:\n{failure_diagnosis}\n\n"
            "Available tools on gift_shopper: get_recipient_profile, get_gift_history, "
            "search_catalog(query, max_price, max_ship_days, in_stock_only=True), "
            "get_product_details(product_id), place_order(product_id, recipient).\n\n"
            "Rewrite ONLY the improved shopper_instruction (plain text, 4-5 crisp numbered rules, "
            "no markdown code fences, no commentary) so gift_shopper strictly fixes EVERY failure above "
            "(and never invents ungrounded claims) before calling place_order."
        ),
        output_key="shopper_instruction",
    )

    return Workflow(
        name="self_healing_giftshop",
        description="init_loop -> gift_shopper -> eval_gate -> (heal -> heal_instruction -> gift_shopper | ship -> ship_gift)",
        edges=[
            (START, seed_state, gift_shopper, eval_gate),
            Edge(from_node=eval_gate, to_node=heal_instruction, route="heal"),
            (heal_instruction, gift_shopper),
            Edge(from_node=eval_gate, to_node=ship_gift, route="ship"),
        ],
    )


root_agent = build_self_heal_workflow()
