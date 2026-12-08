"""/api/prod: a small, real production loop for the self-healing page.

  GET  /api/prod/state     the live agent, the season's orders so far, how many returns were harvested
  POST /api/prod/day       one day of shoppers: each request goes through the live agent, for real,
                           and the order is written to the store's ledger (data/production/ledger.json)
  POST /api/prod/harvest   every returned order becomes an eval case in tests/eval/datasets/harvested.json
  POST /api/prod/gate      the release gate again: the 8 sealed cases plus the harvested ones
  POST /api/prod/reset     clear the season: ledger and harvested cases

The live agent is the reader's own `workshop/agent.py`. Reality is the same rule the `kept` judge
uses, plus one thing only production knows: what this person already received this season.
"""

from __future__ import annotations

import asyncio
import json
import pathlib
from typing import Any

import yaml
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from giftshop import ledger, world
from server.api import code as code_api
from server.api import eval_api
from server.services import recorded

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
router = APIRouter(prefix="/api/prod", tags=["production"])

SHOPPERS = json.loads((ROOT / "data" / "production_shoppers.json").read_text())
HARVESTED = ROOT / "tests" / "eval" / "datasets" / "harvested.json"
LEDGER_FIX = "HOLE_HEAL_LEDGER"
CLIMB_HOLES = ["HOLE_L12_CYCLE1_PROFILE", "HOLE_L12_CYCLE2_DETAILS_FILTERS", "HOLE_L12_CYCLE3_HISTORY"]
GATE_HOLE = "HOLE_L15_GATE"


def _hole_map() -> dict[str, bool]:
    return {h["name"]: h["state"] == "filled" for h in code_api.hole_states()}


def _fix_on() -> bool:
    return _hole_map().get(LEDGER_FIX, False)


def _missing_climb_fixes() -> list[str]:
    hm = _hole_map()
    return [name for name in CLIMB_HOLES if not hm.get(name, False)]


def _trim_ledger_before(day: int) -> None:
    """Keep only orders from earlier days before running `day`, so re-running Day 2 after the fix
    sees Day 1's real orders without stale Day 2 returns."""
    earlier = [o for o in ledger.orders() if o["day"] < day]
    ledger.clear()
    for order in earlier:
        ledger.record(order)


def _case_for(shopper: dict[str, Any], day: int) -> dict[str, Any]:
    """The request as an eval case. What lands is decided as of that day: a gift this person already
    received earlier this season comes back."""
    rid = shopper["recipient"]
    rec = world.RECIPIENTS[rid]
    already = ledger.received(rid, before_day=day)
    lands, returns = [], {}
    for pid, product in world.PRODUCTS.items():
        ok, reasons = world.kept(rid, pid, shopper["budget"], shopper["within_days"])
        if pid in already:
            ok = False
            reasons = [*reasons, f"{rec['name']} already received {product['name']} earlier this season"]
        if ok:
            lands.append(pid)
        else:
            returns[pid] = "; ".join(reasons)
    return {
        "eval_case_id": f"prod_d{day}_{shopper['id']}",
        "split": "harvested_production",
        "prompt": {"role": "user", "parts": [{"text": world.prompt_for(shopper)}]},
        "recipient": rec["name"],
        "lands": lands,
        "returns": returns,
    }


def _days() -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {}
    for order in ledger.orders():
        out.setdefault(str(order["day"]), []).append(order)
    return out


def _harvested_cases() -> list[dict[str, Any]]:
    return json.loads(HARVESTED.read_text())["eval_cases"] if HARVESTED.is_file() else []


@router.get("/state")
async def state():
    _, label, tools = eval_api._resolve_agent("workshop", "", None)
    missing = _missing_climb_fixes()
    return {
        "agent": {
            "label": label,
            "tools": tools,
            "ledger_fix": _fix_on(),
            "climb_ready": not missing,
            "missing_climb_fixes": missing,
            "gate_ready": _hole_map().get(GATE_HOLE, False),
        },
        "shoppers": [{"id": s["id"], "recipient": world.RECIPIENTS[s["recipient"]]["name"], "request": world.prompt_for(s)} for s in SHOPPERS],
        "days": _days(),
        "harvested": len(_harvested_cases()),
    }


class DayRequest(BaseModel):
    day: int = 1


async def _run_day_live(day: int) -> dict[str, Any]:
    missing = _missing_climb_fixes()
    if missing:
        raise HTTPException(
            409,
            f"workshop/agent.py is missing Step 5a fixes ({', '.join(missing)}). Load all 3 hill-climbing fixes before opening the shop.",
        )
    # Re-running Day 2 after applying HOLE_HEAL_LEDGER must see ONLY Day 1's orders in ledger.json.
    _trim_ledger_before(day)
    agent, label, _ = eval_api._resolve_agent("workshop", "", None)
    sem = asyncio.Semaphore(4)
    cases = [_case_for(s, day) for s in SHOPPERS]
    results = await asyncio.gather(
        *[
            eval_api._run_case_live(
                agent, c, eval_api.ref_kept_grader, eval_api.ref_receipt_grader, "production", sem, adk_app="workshop"
            )
            for c in cases
        ]
    )
    errors = [r["error"] for r in results if r.get("error")]
    if len(errors) == len(results):
        raise recorded.RunFailed(errors[0])
    kept_count = sum(1 for r in results if (r["kept"].get("score") or 0) >= 1)
    return {"day": day, "label": label, "ledger_fix": _fix_on(), "total_cases": len(results), "kept_count": kept_count, "cases": results}


def _commit_day(payload: dict[str, Any]) -> None:
    """Write the day's orders to the ledger, replacing that day and anything after it."""
    day = payload["day"]
    earlier = [o for o in ledger.orders() if o["day"] < day]
    ledger.clear()
    for order in earlier:
        ledger.record(order)
    by_id = {f"prod_d{day}_{s['id']}": s for s in SHOPPERS}
    for case in payload["cases"]:
        shopper = by_id[case["case_id"]]
        product = case.get("ordered_product") or {}
        if not case.get("ordered_pid"):
            continue
        ledger.record({
            "day": day,
            "shopper_id": shopper["id"],
            "recipient_id": shopper["recipient"],
            "recipient": case["recipient_name"],
            "occasion": shopper["occasion"],
            "request": case["prompt"],
            "product_id": case["ordered_pid"],
            "product_name": product.get("name", case["ordered_pid"]),
            "kept": (case["kept"].get("score") or 0) >= 1,
            "reason": case["kept"].get("explanation", ""),
        })


@router.post("/day")
async def run_day(body: DayRequest, request: Request):
    if body.day not in (1, 2):
        raise HTTPException(400, "day must be 1 or 2")
    if body.day == 2 and "1" not in _days():
        raise HTTPException(409, "Run day 1 first.")
    key = f"prod__day{body.day}__{'ledger' if _fix_on() else 'frozen'}"
    payload = await recorded.serve(key, request, lambda: _run_day_live(body.day))
    _commit_day(payload)
    return payload


@router.post("/harvest")
async def harvest():
    """Every returned order of the season becomes an eval case, written to a real dataset file."""
    by_id = {s["id"]: s for s in SHOPPERS}
    cases = []
    for order in ledger.orders():
        if order["kept"]:
            continue
        case = _case_for(by_id[order["shopper_id"]], order["day"])
        case["source_note"] = f"returned on day {order['day']}: {order['reason']}"
        cases.append(case)
    if not cases:
        raise HTTPException(409, "No returns to harvest yet.")
    HARVESTED.write_text(json.dumps({"eval_cases": cases}, indent=1, ensure_ascii=False) + "\n")
    sample = {**cases[0], "lands": cases[0]["lands"][:4], "returns": dict(list(cases[0]["returns"].items())[:2])}
    return {
        "count": len(cases),
        "path": str(HARVESTED.relative_to(ROOT)),
        "ids": [c["eval_case_id"] for c in cases],
        "sample": json.dumps(sample, indent=2, ensure_ascii=False) + f"\n// lands: 4 of {len(cases[0]['lands'])} shown",
    }


async def _gate_live() -> dict[str, Any]:
    cfg = yaml.safe_load((ROOT / "workshop" / "gate_config.yaml").read_text()) or {}
    thresholds = cfg.get("thresholds") or {"kept": 1.0, "receipt": 1.0}
    agent, label, _ = eval_api._resolve_agent("workshop", "", None)
    sealed = eval_api._load_dataset_cases("holdout8")
    harvested = _harvested_cases()
    sem = asyncio.Semaphore(4)
    results = await asyncio.gather(
        *[
            eval_api._run_case_live(
                agent, c, eval_api.ref_kept_grader, eval_api.ref_receipt_grader, "production", sem, adk_app="workshop"
            )
            for c in [*sealed, *harvested]
        ]
    )
    errors = [r["error"] for r in results if r.get("error")]
    if len(errors) == len(results):
        raise recorded.RunFailed(errors[0])
    n = len(results)
    kept_count = sum(1 for r in results if (r["kept"].get("score") or 0) >= 1)
    receipt_count = sum(1 for r in results if (r["receipt"].get("score") or 0) >= 1)
    passed = kept_count / n >= float(thresholds.get("kept", 1.0)) and receipt_count / n >= float(thresholds.get("receipt", 1.0))
    return {
        "label": label,
        "ledger_fix": _fix_on(),
        "sealed": len(sealed),
        "harvested": len(harvested),
        "total_cases": n,
        "kept_count": kept_count,
        "receipt_count": receipt_count,
        "exit_code": 0 if passed else 1,
        "verdict": "PASS" if passed else "BLOCKED",
        "cases": results,
    }


@router.post("/gate")
async def gate(request: Request):
    if not _harvested_cases() and not recorded.wants_recorded(request):
        raise HTTPException(409, "Harvest the returns first.")
    key = f"prod__gate__{'ledger' if _fix_on() else 'frozen'}"
    return await recorded.serve(key, request, _gate_live)


@router.post("/reset")
async def reset():
    ledger.clear()
    if HARVESTED.is_file():
        HARVESTED.unlink()
    return {"ok": True}
