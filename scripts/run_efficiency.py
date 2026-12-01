"""Measure real tokens, tool calls, inference calls, latency, and estimated cost (Level 10).

`agents-cli` traces record tool calls and timestamps, not token counts.
This script runs Hearth & Ribbon directly via ADK's `InMemoryRunner` so it reads
`event.usage_metadata` natively with zero extra dependencies.

Usage:
    .venv/bin/python scripts/run_efficiency.py <variant> <model> [num_cases] [--json <out.json>]
"""

from __future__ import annotations

import asyncio
import json
import os
import pathlib
import sys
import time

from dotenv import load_dotenv

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

load_dotenv(ROOT / ".env")

from google.adk.runners import InMemoryRunner  # noqa: E402
from google.genai import types  # noqa: E402

from giftshop import world  # noqa: E402

# Illustrative per-1M token list prices (USD) for comparing order-of-magnitude cost
PRICING_PER_1M = {
    "gemini-3.5-flash-lite": {"input": 0.10, "output": 0.40},
    "gemini-3.5-flash": {"input": 0.30, "output": 2.50},
    "gemini-2.5-flash": {"input": 0.30, "output": 2.50},
}


async def run_one_case(agent, req: dict) -> dict:
    runner = InMemoryRunner(agent=agent, app_name="l10_efficiency")
    session = await runner.session_service.create_session(
        app_name="l10_efficiency", user_id="eval_user"
    )
    prompt = world.prompt_for(req)
    msg = types.Content(role="user", parts=[types.Part.from_text(text=prompt)])

    t0 = time.perf_counter()
    prompt_toks = 0
    cand_toks = 0
    thought_toks = 0
    total_toks = 0
    tool_calls = 0
    inference_calls = 0
    orders = []

    async for event in runner.run_async(
        user_id="eval_user", session_id=session.id, new_message=msg
    ):
        um = getattr(event, "usage_metadata", None)
        if um is not None:
            inference_calls += 1
            prompt_toks += getattr(um, "prompt_token_count", 0) or 0
            cand_toks += getattr(um, "candidates_token_count", 0) or 0
            thought_toks += getattr(um, "thoughts_token_count", 0) or 0
            total_toks += getattr(um, "total_token_count", 0) or 0
        for fc in event.get_function_calls() or []:
            tool_calls += 1
            if fc.name == "place_order":
                orders.append(fc.args or {})

    elapsed = time.perf_counter() - t0
    ok = False
    ordered_pid = None
    if len(orders) == 1:
        ordered_pid = str(orders[0].get("product_id", "")).strip().lower()
        sent_to = str(orders[0].get("recipient", "")).strip()
        expected_name = world.RECIPIENTS[req["recipient"]]["name"]
        if sent_to.lower() == expected_name.lower():
            ok, _ = world.kept(
                req["recipient"],
                ordered_pid,
                req["budget"],
                req["within_days"],
                expected_categories=req.get("expected_categories"),
            )

    return {
        "case_id": req["id"],
        "kept": ok,
        "ordered_pid": ordered_pid,
        "tool_calls": tool_calls,
        "inference_calls": inference_calls,
        "prompt_tokens": prompt_toks,
        "output_tokens": cand_toks,
        "thought_tokens": thought_toks,
        "total_tokens": total_toks,
        "seconds": round(elapsed, 2),
    }


async def run_suite(variant: str, model: str, num_cases: int) -> dict:
    os.environ["AGENT_VARIANT"] = variant
    os.environ["GIFTSHOP_MODEL"] = model
    import app.agent as agent_mod

    agent_mod.MODEL = model
    agent = agent_mod.build_agent(variant)

    reqs = world.TRAIN_REQUESTS[:num_cases]
    results = []
    for req in reqs:
        results.append(await run_one_case(agent, req))

    n = len(results)
    kept_n = sum(1 for r in results if r["kept"])
    avg_calls = sum(r["tool_calls"] for r in results) / n
    avg_inf = sum(r["inference_calls"] for r in results) / n
    avg_secs = sum(r["seconds"] for r in results) / n
    avg_in = sum(r["prompt_tokens"] for r in results) / n
    avg_out = sum(r["output_tokens"] + r["thought_tokens"] for r in results) / n
    avg_tot = sum(r["total_tokens"] for r in results) / n

    prices = PRICING_PER_1M.get(model, {"input": 0.15, "output": 0.60})
    usd_per_1k_orders = ((avg_in * prices["input"]) + (avg_out * prices["output"])) / 1000.0

    return {
        "variant": variant,
        "model": model,
        "num_cases": n,
        "kept": kept_n,
        "avg_tool_calls": round(avg_calls, 2),
        "avg_inference_calls": round(avg_inf, 2),
        "avg_seconds": round(avg_secs, 2),
        "avg_prompt_tokens": round(avg_in),
        "avg_output_and_thought_tokens": round(avg_out),
        "avg_total_tokens": round(avg_tot),
        "est_usd_per_1000_orders": round(usd_per_1k_orders, 3),
        "cases": results,
    }


def main() -> int:
    args = sys.argv[1:]
    if len(args) < 2:
        print(
            "Usage: .venv/bin/python scripts/run_efficiency.py <variant> <model> [num_cases] [--json out.json]",
            file=sys.stderr,
        )
        return 2
    variant = args[0]
    model = args[1]
    num_cases = 8
    out_json = None
    i = 2
    while i < len(args):
        if args[i] == "--json" and i + 1 < len(args):
            out_json = pathlib.Path(args[i + 1])
            i += 2
        else:
            num_cases = int(args[i])
            i += 1

    summary = asyncio.run(run_suite(variant, model, num_cases))
    print(
        f"[{variant} @ {model}] kept {summary['kept']}/{summary['num_cases']} | "
        f"calls {summary['avg_tool_calls']:.1f} | inf {summary['avg_inference_calls']:.1f} | "
        f"{summary['avg_seconds']:.2f}s/case | {summary['avg_total_tokens']:,} tok/case "
        f"(in {summary['avg_prompt_tokens']:,}, out+think {summary['avg_output_and_thought_tokens']:,}) | "
        f"~${summary['est_usd_per_1000_orders']:.3f} / 1k orders"
    )
    if out_json:
        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(json.dumps(summary, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
