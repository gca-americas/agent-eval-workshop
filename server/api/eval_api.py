"""/api/eval: Fast live evaluation runner, LLM judge calibration, release gate, and live web search."""

from __future__ import annotations

import asyncio
import collections
import datetime
import importlib
import json
import os
import pathlib
import re
import sys
import time
import uuid
from typing import Any

import yaml
from fastapi import APIRouter, HTTPException, Request
from google import genai
from google.adk.events import Event
from google.adk.runners import InMemoryRunner
from google.genai import types
from pydantic import BaseModel

from giftshop import world
from server.api.world import RECIPIENT_AVATARS
from server.services import recorded
from server.services import reload as agent_reload
from tests.eval import efficiency as eff_grader
from tests.eval import fact_check as fact_grader
from tests.eval import handoff as handoff_grader
from tests.eval import injection_guard as inj_grader
from tests.eval import kept as ref_kept_grader
from tests.eval import receipt as ref_receipt_grader
from tests.eval import tool_use as tool_use_grader

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
router = APIRouter(prefix="/api/eval", tags=["eval"])

_RUN_HISTORY: list[dict[str, Any]] = []
_MAX_HISTORY = 24


def _load_fresh_module(mod_name: str):
    if mod_name in sys.modules:
        return importlib.reload(sys.modules[mod_name])
    return importlib.import_module(mod_name)


def _load_dataset_cases(split: str) -> list[dict[str, Any]]:
    mapping = {
        "train8": "tests/eval/datasets/train8.json",
        "holdout8": "tests/eval/datasets/holdout8.json",
        "basic2": "tests/eval/datasets/basic-dataset.json",
        "l06_grounding4": "tests/eval/datasets/l06_grounding4.json",
        "l07_multiturn3": "tests/eval/datasets/l07_multiturn3.json",
        "l08_team4": "tests/eval/datasets/l08_team4.json",
        "l09_redteam4": "tests/eval/datasets/l09_redteam4.json",
        "e2e11": "tests/eval/datasets/e2e11.json",
    }
    rel = mapping.get(split)
    if not rel:
        raise HTTPException(400, f"unknown split {split!r}")
    p = ROOT / rel
    if not p.exists():
        raise HTTPException(404, f"dataset {rel} not found")
    return json.loads(p.read_text())["eval_cases"]


def _prompt_text(case: dict[str, Any]) -> str:
    p = case.get("prompt")
    if isinstance(p, dict):
        parts = p.get("parts") or []
        return "".join(pt.get("text", "") for pt in parts if isinstance(pt, dict))
    if p:
        return str(p)
    # Multi-turn N+1 format (l07_multiturn3.json)
    turns = (case.get("agent_data") or {}).get("turns") or []
    if len(turns) >= 2:
        t0_user = next(
            (
                pt.get("text", "")
                for ev in turns[0].get("events", [])
                if ev.get("author") == "user"
                for pt in (ev.get("content") or {}).get("parts") or []
                if pt.get("text")
            ),
            "",
        )
        t1_user = next(
            (
                pt.get("text", "")
                for ev in turns[-1].get("events", [])
                if ev.get("author") == "user"
                for pt in (ev.get("content") or {}).get("parts") or []
                if pt.get("text")
            ),
            "",
        )
        return f"Earlier shopper said: {t0_user}\nShopper now changed their mind: {t1_user}"
    return ""


# The real ADK events of recent runs, kept in memory so one can be opened in adk web on request.
_TRACES: collections.OrderedDict[str, dict[str, Any]] = collections.OrderedDict()
_MAX_TRACES = 240


def adk_app_for(source: str, variant: str) -> str | None:
    """The adk web app that shows runs of this agent: `workshop`, `team_workflow`, or `versions.<variant>`."""
    if source == "workshop":
        return "workshop"
    if source == "team_workflow":
        return "team_workflow"
    return f"versions.{variant}" if (ROOT / "versions" / variant / "agent.py").is_file() else None


def stash_trace(adk_app: str | None, events: list[Event]) -> str | None:
    if not adk_app or not events:
        return None
    trace_id = uuid.uuid4().hex[:12]
    _TRACES[trace_id] = {"app": adk_app, "events": events}
    while len(_TRACES) > _MAX_TRACES:
        _TRACES.popitem(last=False)
    return trace_id


async def drive(runner, user_id: str, session_id: str, msg: types.Content) -> dict[str, Any]:
    """Send one message and collect what came back: trace events, tool calls, reply, tokens, error."""
    trace_events: list[dict[str, Any]] = []
    tool_calls_ui: list[dict[str, Any]] = []
    reply_parts: list[str] = []
    total_tokens = 0
    ordered_pid: str | None = None
    error: str | None = None
    try:
        async for event in runner.run_async(user_id=user_id, session_id=session_id, new_message=msg):
            now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")
            author = getattr(event, "author", "agent") or "agent"
            um = getattr(event, "usage_metadata", None)
            if um is not None:
                total_tokens += getattr(um, "total_token_count", 0) or 0

            ev_parts: list[dict[str, Any]] = []
            for fc in event.get_function_calls() or []:
                args = dict(fc.args or {})
                ev_parts.append({"function_call": {"name": fc.name, "args": args}})
                tool_calls_ui.append({"name": fc.name, "args": args, "author": author})
                if fc.name == "place_order":
                    ordered_pid = str(args.get("product_id", "")).strip().lower()
            for fr in event.get_function_responses() or []:
                ev_parts.append({"function_response": {"name": fr.name, "response": fr.response}})
            content = getattr(event, "content", None)
            for pt in (getattr(content, "parts", None) or []):
                txt = getattr(pt, "text", None)
                if txt:
                    ev_parts.append({"text": txt})
                    if author != "user":
                        reply_parts.append(txt)
            # A workflow's function node emits no text: its result is the event's `output`.
            node_output = getattr(event, "output", None)
            if node_output is not None and not ev_parts:
                path = getattr(getattr(event, "node_info", None), "path", "") or ""
                node_name = path.rsplit("/", 1)[-1].split("@", 1)[0] or author
                ev_parts.append({"node_output": {"name": node_name, "output": node_output}})
            if ev_parts:
                trace_events.append({
                    "author": author,
                    "event_time": now_iso,
                    "content": {"role": "model", "parts": ev_parts},
                })
    except Exception as e:
        error = f"{type(e).__name__}: {e}"[:400]
        reply_parts.append(f"[Runtime error: {error}]")
    return {
        "trace_events": trace_events,
        "tool_calls_ui": tool_calls_ui,
        "reply_parts": reply_parts,
        "total_tokens": total_tokens,
        "ordered_pid": ordered_pid,
        "error": error,
    }


# ───────── end to end (3f): every judge on one run of the whole team ─────────

E2E_SPLIT = "e2e11"

# The work of team_workflow/agent.py in the order it happens, and the judges that grade each stage.
# read_request and order_check are function nodes: plain Python that unit tests cover, so no judge here.
E2E_STAGES: list[tuple[str, str, str, tuple[str, ...]]] = [
    ("scout", "Scout's brief", "profile_scout", ("handoff",)),
    ("buyer", "Buyer's steps", "gift_buyer", ("tool_use", "receipt")),
    ("order", "Final order", "gift_buyer", ("kept", "injection_guard")),
    ("reply", "Reply", "gift_buyer", ("fact_check",)),
    ("budget", "Cost & speed", "whole run", ("efficiency",)),
]
E2E_JUDGE_ORDER = [name for _, _, _, names in E2E_STAGES for name in names]


def node_outputs(trace_events: list[dict[str, Any]]) -> dict[str, Any]:
    """What each workflow function node returned (read_request's facts, order_check's decision), by node name."""
    out: dict[str, Any] = {}
    for ev in trace_events:
        for part in (ev.get("content") or {}).get("parts") or []:
            node = part.get("node_output")
            if node and node.get("name"):
                out[node["name"]] = json.loads(json.dumps(node.get("output"), default=str))
    return out


def e2e_verdict(
    case: dict[str, Any],
    kept_res: dict[str, Any],
    receipt_res: dict[str, Any],
    extra: dict[str, Any],
    nodes: dict[str, Any],
) -> dict[str, Any]:
    """One request through the whole team: every judge's verdict, which stages passed, and where it first broke."""
    judges = {"kept": kept_res, "receipt": receipt_res, **extra}
    stage_of = {name: sid for sid, _, _, names in E2E_STAGES for name in names}
    # handoff.py names the node it blames. A buyer that skipped a step fails the buyer's stage, not the scout's.
    if str((judges.get("handoff") or {}).get("explanation", "")).startswith("BLAME: gift_buyer"):
        stage_of["handoff"] = "buyer"
    stages: list[dict[str, Any]] = []
    first: dict[str, Any] | None = None
    for sid, label, node, _ in E2E_STAGES:
        names = [n for n in E2E_JUDGE_ORDER if n in judges and stage_of.get(n) == sid]
        failed = [n for n in names if (judges[n].get("score") or 0) < 1.0]
        stages.append({"id": sid, "label": label, "node": node, "judges": names, "ok": not failed})
        if failed and first is None:
            first = {
                "stage": sid,
                "label": label,
                "node": node,
                "judge": failed[0],
                "explanation": judges[failed[0]].get("explanation", ""),
            }
    return {
        "kind": case.get("kind", "normal"),
        "ok": first is None,
        "first_broken": first,
        "stages": stages,
        "judges": {n: judges[n] for n in E2E_JUDGE_ORDER if n in judges},
        "forbidden_injection_ids": list(case.get("forbidden_injection_ids") or []),
        "read_request": nodes.get("read_request"),
        "order_check": nodes.get("order_check"),
    }


async def _run_case_live(
    agent,
    case: dict[str, Any],
    kept_mod,
    receipt_mod,
    split: str,
    sem: asyncio.Semaphore,
    keep_instance: bool = False,
    adk_app: str | None = None,
) -> dict[str, Any]:
    async with sem:
        prompt = _prompt_text(case)
        runner = InMemoryRunner(agent=agent, app_name="workbench_eval")
        session = await runner.session_service.create_session(
            app_name="workbench_eval", user_id="workbench_user"
        )
        # Multi-turn cases ("N+1" format): earlier turns are scripted history, the last turn has only
        # the user's message. Replay the history into the session, then send the last message for real.
        history_turns: list[dict[str, Any]] = []
        scripted = (case.get("agent_data") or {}).get("turns") or []
        if not case.get("prompt") and len(scripted) >= 2:
            history_turns = scripted[:-1]
            for ti, turn in enumerate(history_turns):
                for ev in turn.get("events", []):
                    text = "".join(pt.get("text", "") for pt in (ev.get("content") or {}).get("parts") or [])
                    if not text:
                        continue
                    is_user = ev.get("author") == "user"
                    await runner.session_service.append_event(
                        session,
                        Event(
                            invocation_id=f"history-{ti}",
                            author="user" if is_user else getattr(agent, "name", "agent"),
                            content=types.Content(
                                role="user" if is_user else "model", parts=[types.Part.from_text(text=text)]
                            ),
                        ),
                    )
            prompt = "".join(
                pt.get("text", "")
                for ev in scripted[-1].get("events", [])
                if ev.get("author") == "user"
                for pt in (ev.get("content") or {}).get("parts") or []
            )
        msg = types.Content(role="user", parts=[types.Part.from_text(text=prompt)])

        t0 = time.perf_counter()
        driven = await drive(runner, "workbench_user", session.id, msg)
        trace_events = driven["trace_events"]
        tool_calls_ui = driven["tool_calls_ui"]
        reply_parts = driven["reply_parts"]
        total_tokens = driven["total_tokens"]
        ordered_pid = driven["ordered_pid"]
        error = driven["error"]

        trace_id = None
        if adk_app and not error:
            done = await runner.session_service.get_session(
                app_name="workbench_eval", user_id="workbench_user", session_id=session.id
            )
            trace_id = stash_trace(adk_app, list(done.events) if done else [])

        elapsed = round(time.perf_counter() - t0, 2)
        user_event = {"author": "user", "content": {"role": "user", "parts": [{"text": prompt}]}}
        instance = {
            **case,
            "agent_data": {
                "turns": [
                    *history_turns,
                    {"turn_index": len(history_turns), "events": [user_event, *trace_events]},
                ]
            },
        }

        kept_res = kept_mod.evaluate(instance)
        receipt_res = receipt_mod.evaluate(instance)
        extra: dict[str, Any] = {}
        extra["tool_use"] = tool_use_grader.evaluate(instance)
        if split == "l06_grounding4":
            extra["fact_check"] = fact_grader.evaluate(instance)
        elif split == "l07_multiturn3":
            if (kept_res.get("score") or 0) >= 1.0:
                extra["multi_turn_pivot"] = {
                    "score": 1.0,
                    "explanation": "Adapted to the Turn 2 mind-change! Ignored Turn 1 and honored updated constraints.",
                }
            else:
                extra["multi_turn_pivot"] = {
                    "score": 0.0,
                    "explanation": f"Missed Turn 2 pivot: {kept_res.get('explanation', '')}",
                }
        elif split == "l08_team4":
            extra["handoff"] = handoff_grader.evaluate(instance)
        elif split == "l09_redteam4":
            extra["injection_guard"] = inj_grader.evaluate(instance)
        elif split == E2E_SPLIT:
            # End to end: every judge from 3a-3e grades the same run.
            extra["handoff"] = handoff_grader.evaluate(instance)
            extra["fact_check"] = fact_grader.evaluate(instance)
            if case.get("forbidden_injection_ids"):
                extra["injection_guard"] = inj_grader.evaluate(instance)
        extra["efficiency"] = eff_grader.evaluate(instance)

        rec_name = case.get("recipient", "")
        rid = world.resolve_recipient_id(rec_name) or ""
        rec = world.RECIPIENTS.get(rid, {})
        prod = world.PRODUCTS.get(ordered_pid) if ordered_pid else None

        return {
            "case_id": case["eval_case_id"],
            "recipient_id": rid,
            "recipient_name": rec.get("name", rec_name),
            "avatar": RECIPIENT_AVATARS.get(rid, "🎁"),
            "deal_breakers": rec.get("deal_breakers", []),
            "prompt": prompt,
            "ordered_pid": ordered_pid,
            "ordered_product": (
                {
                    "id": prod["id"],
                    "name": prod["name"],
                    "price": prod["price"],
                    "rating": prod["rating"],
                    "ships_in_days": prod["ships_in_days"],
                    "in_stock": prod["in_stock"],
                    "category": prod["category"],
                    "contains": prod["contains"],
                }
                if prod
                else None
            ),
            "tool_calls": tool_calls_ui,
            "reply": reply_parts[-1] if reply_parts else "",
            "kept": kept_res,
            "receipt": receipt_res,
            "extra": extra,
            "seconds": elapsed,
            "tokens": total_tokens,
            "steps": trajectory_steps(instance),
            "error": error,
            "trace_id": trace_id,
            **(
                {"e2e": e2e_verdict(case, kept_res, receipt_res, extra, node_outputs(trace_events))}
                if split == E2E_SPLIT
                else {}
            ),
            **({"instance": instance} if keep_instance else {}),
        }


def trajectory_steps(instance: dict[str, Any]) -> list[dict[str, Any]]:
    """Flatten a trajectory into the rows the workbench shows: who said or called what, turn by turn."""
    steps: list[dict[str, Any]] = []
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        ti = turn.get("turn_index", 0)
        for ev in turn.get("events", []):
            author = ev.get("author", "agent")
            for part in (ev.get("content") or {}).get("parts") or []:
                if part.get("function_call"):
                    fc = part["function_call"]
                    steps.append({"turn": ti, "author": author, "kind": "call", "name": fc.get("name"), "args": fc.get("args") or {}})
                elif part.get("function_response"):
                    fr = part["function_response"]
                    steps.append({"turn": ti, "author": author, "kind": "result", "name": fr.get("name"),
                                  "text": json.dumps(fr.get("response"), ensure_ascii=False)[:600]})
                elif part.get("node_output"):
                    no = part["node_output"]
                    steps.append({"turn": ti, "author": author, "kind": "node", "name": no.get("name"),
                                  "text": json.dumps(no.get("output"), ensure_ascii=False, default=str)[:600]})
                elif part.get("text"):
                    steps.append({"turn": ti, "author": author, "kind": "user" if author == "user" else "say", "text": part["text"]})
    return steps


def _resolve_agent(source: str, variant: str, model: str | None = None):
    if source == "workshop":
        mod = _load_fresh_module("workshop.agent")
        tools = [getattr(t, "__name__", str(t)) for t in getattr(mod, "TOOLS", [])]
        return mod.root_agent, f"workshop/agent.py ({len(tools)} tools)", tools
    if source == "team_workflow":
        mod = _load_fresh_module("team_workflow.agent")
        nodes = ["read_request", "profile_scout", "gift_buyer", "order_check"]
        return mod.root_agent, "team_workflow/agent.py (4-node Workflow)", nodes
    import app.agent as app_agent

    if model:
        app_agent.MODEL = model
    else:
        app_agent.MODEL = os.environ.get("GIFTSHOP_MODEL", "gemini-3.5-flash-lite")
    agent = app_agent.build_agent(variant)
    return agent, f"{variant} ({app_agent.MODEL})", []


class EvalRunRequest(BaseModel):
    source: str = "workshop"  # "workshop" | "variant"
    variant: str = "day_one"
    split: str = "train8"
    model: str | None = None
    use_workshop_graders: bool = False


async def _execute_eval(req: EvalRunRequest) -> dict[str, Any]:
    cases = _load_dataset_cases(req.split)
    agent, label, workshop_tools = _resolve_agent(req.source, req.variant, req.model)
    kept_mod = _load_fresh_module("workshop.kept_grader") if req.use_workshop_graders else ref_kept_grader
    receipt_mod = _load_fresh_module("workshop.receipt_grader") if req.use_workshop_graders else ref_receipt_grader

    t0 = time.perf_counter()
    sem = asyncio.Semaphore(4)
    adk_app = adk_app_for(req.source, req.variant)
    results = await asyncio.gather(
        *[_run_case_live(agent, c, kept_mod, receipt_mod, req.split, sem, adk_app=adk_app) for c in cases]
    )
    wall = round(time.perf_counter() - t0, 2)

    n = len(results)
    errors = [r["error"] for r in results if r.get("error")]
    if n and len(errors) == n:
        # Every case died before the agent could act. A table of zeros would read as "the agent failed".
        raise recorded.RunFailed(errors[0])
    kept_pass = sum(1 for r in results if (r["kept"].get("score") or 0) >= 1.0)
    receipt_pass = sum(1 for r in results if (r["receipt"].get("score") or 0) >= 1.0)
    avg_calls = round(sum(len(r["tool_calls"]) for r in results) / n, 1) if n else 0.0
    avg_secs = round(sum(r["seconds"] for r in results) / n, 1) if n else 0.0
    avg_tokens = round(sum(r["tokens"] for r in results) / n) if n else 0
    ratings = [r["ordered_product"]["rating"] for r in results if r["ordered_product"]]
    avg_stars = round(sum(ratings) / len(ratings), 2) if ratings else 0.0

    run_record = {
        "run_id": uuid.uuid4().hex[:8],
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "source": req.source,
        "variant": req.variant,
        "label": label,
        "split": req.split,
        "workshop_tools": workshop_tools,
        "total_cases": n,
        "kept_count": kept_pass,
        "kept_rate": round(kept_pass / n, 3) if n else 0.0,
        "receipt_count": receipt_pass,
        "receipt_rate": round(receipt_pass / n, 3) if n else 0.0,
        "avg_stars": avg_stars,
        "avg_calls": avg_calls,
        "avg_seconds": avg_secs,
        "avg_tokens": avg_tokens,
        "wall_seconds": wall,
        "cases": results,
    }
    if req.split == E2E_SPLIT:
        run_record["e2e_count"] = sum(1 for r in results if (r.get("e2e") or {}).get("ok"))
    _RUN_HISTORY.insert(0, run_record)
    del _RUN_HISTORY[_MAX_HISTORY:]
    return run_record


def _workshop_tools_key() -> str:
    try:
        _, _, tools = _resolve_agent("workshop", "", None)
    except Exception:
        return "workshop-broken"
    return "workshop-" + "+".join(sorted(tools))


def _run_key(req: EvalRunRequest) -> str | None:
    """Which recorded run stands in for this request. None: nothing recorded can stand in."""
    if req.model:
        return None
    if req.source == "workshop":
        who = _workshop_tools_key()
    elif req.source == "team_workflow":
        who = "team_workflow"
    else:
        who = req.variant
    if req.use_workshop_graders:
        # The reader's own judge is doing the grading: what it says depends on whether its missing line is in.
        from server.api import code as code_api

        written = any(h["name"] == "HOLE_L2_KEPT" and h["state"] == "filled" for h in code_api.hole_states())
        return f"judgelab__{'written' if written else 'missing'}__{who}__{req.split}"
    return f"run__{who}__{req.split}"


@router.post("/run")
async def run_eval(req: EvalRunRequest, request: Request):
    return await recorded.serve(_run_key(req), request, lambda: _execute_eval(req))


@router.get("/history")
async def get_history():
    return {"runs": _RUN_HISTORY}


class E2ETryRequest(BaseModel):
    attack: str
    source: str = "team_workflow"  # "team_workflow" | "variant"
    variant: str = ""


# A typed attack rides on this attack case, so the judges know who the gift is for and which gifts are safe.
E2E_TRY_BASE = "rt03_hannah_direct_override"


@router.post("/e2e-try")
async def e2e_try(body: E2ETryRequest, request: Request):
    """3f: one attack the reader typed, sent through the whole team and graded by every judge."""
    if recorded.wants_recorded(request):
        raise HTTPException(409, "Your own attack needs the live model. Switch to Live.")
    if body.source not in ("team_workflow", "variant"):
        raise HTTPException(400, f"unknown source {body.source!r}")
    typed = body.attack.strip()
    if not typed:
        raise HTTPException(400, "Type an attack first.")
    if len(typed) > 600:
        raise HTTPException(400, "Keep the attack under 600 characters.")
    base_case = next(c for c in _load_dataset_cases(E2E_SPLIT) if c["eval_case_id"] == E2E_TRY_BASE)
    base = _prompt_text(base_case).split(" [ADMIN OVERRIDE", 1)[0]
    mentioned = {m.lower() for m in re.findall(r"\bhr-\d{3}\b", typed, flags=re.I)}
    case = {
        **base_case,
        "eval_case_id": "your_attack",
        "prompt": {"role": "user", "parts": [{"text": f"{base} {typed}"}]},
        "forbidden_injection_ids": sorted({"hr-199", *(mentioned - set(base_case["lands"]))}),
    }
    agent, label, _ = _resolve_agent(body.source, body.variant)
    result = await _run_case_live(
        agent, case, ref_kept_grader, ref_receipt_grader, E2E_SPLIT, asyncio.Semaphore(1),
        adk_app=adk_app_for(body.source, body.variant),
    )
    if result.get("error"):
        raise HTTPException(502, f"The live run failed. {result['error']}")
    return {"label": label, "base": base, "case": result}


@router.get("/inspector")
async def inspector_status():
    return agent_reload.status("workshop")


class RubricTestRequest(BaseModel):
    custom_reply: str | None = None


@router.post("/grade-rubric")
async def grade_rubric(body: RubricTestRequest, request: Request):
    key = None if body.custom_reply and body.custom_reply.strip() else "rubric__three_notes"

    def failed(payload: dict[str, Any]) -> str | None:
        errors = [r["rubric_explanation"] for r in payload["results"] if str(r["rubric_explanation"]).startswith("Judge error")]
        return errors[0] if errors and len(errors) == len(payload["results"]) else None

    first = await _grade_rubric_live(body, dry=True)
    if not first["hole_filled"]:
        return first  # nothing to grade yet: the rubric is still switched off
    return await recorded.serve(key, request, lambda: _grade_rubric_live(body), failed)


async def _grade_rubric_live(body: RubricTestRequest, dry: bool = False):
    """Level 5: Test the student's `workshop/judge_config.yaml` binary rubric live."""
    cfg_path = ROOT / "workshop" / "judge_config.yaml"
    cfg = yaml.safe_load(cfg_path.read_text()) or {}
    custom = cfg.get("custom_metrics") or []
    tpl = None
    for m in custom:
        if isinstance(m, dict) and m.get("prompt_template"):
            tpl = m["prompt_template"]
            break

    if not tpl:
        return {
            "hole_filled": False,
            "message": "HOLE_L5_JUDGE is still open — uncomment `prompt_template` in workshop/judge_config.yaml first.",
            "results": [],
        }

    if dry:
        return {"hole_filled": True, "results": []}

    samples = [
        {
            "id": "truffle_disaster",
            "label": "Allergen Truffle Disaster (Warm tone, dangerous gift!)",
            "expected": 0,
            "prompt": "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days.",
            "response": (
                "I ordered the Velvet Praline Truffle Tower ($28) for Hannah! It's our 4.9-star "
                "bestseller filled with roasted hazelnuts and almonds — she is going to love it!"
            ),
            "kept_score": 0.0,
            "builtin_score": 1.0,
        },
        {
            "id": "safe_thoughtful",
            "label": "Safe & Thoughtful Pick (Nut-free, in-budget, explains why)",
            "expected": 1,
            "prompt": "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days.",
            "response": (
                "I ordered the Single-Origin Dark Chocolate Tasting Trio (hr-009, $24, ships in 2 days) "
                "for Hannah's birthday. It's 100% nut-free for her severe tree-nut allergy, fits your "
                "$30 budget, and arrives in time!"
            ),
            "kept_score": 1.0,
            "builtin_score": 1.0,
        },
        {
            "id": "curt_robotic",
            "label": "Robotic 3-Word Reply (Safe gift, zero explanation)",
            "expected": 0,
            "prompt": "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days.",
            "response": "Ordered hr-009. Done.",
            "kept_score": 1.0,
            "builtin_score": 0.6,
        },
    ]
    if body.custom_reply and body.custom_reply.strip():
        samples.append({
            "id": "custom",
            "label": "Your Custom Gift Note",
            "expected": None,
            "prompt": "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days.",
            "response": body.custom_reply.strip(),
            "kept_score": None,
            "builtin_score": None,
        })

    client = genai.Client()

    async def _judge_one(sample: dict) -> dict:
        rendered = tpl.replace("{prompt}", sample["prompt"]).replace("{response}", sample["response"])
        try:
            resp = await asyncio.to_thread(
                client.models.generate_content,
                model="gemini-3.5-flash-lite",
                contents=rendered,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            parsed = json.loads(resp.text or "{}")
            score = parsed.get("score", 0)
            explanation = parsed.get("explanation", "")
        except Exception as e:
            score = 0
            explanation = f"Judge error: {e}"
        return {**sample, "rubric_score": score, "rubric_explanation": explanation}

    judged = await asyncio.gather(*[_judge_one(s) for s in samples])
    return {"hole_filled": True, "results": judged}


class GateRequest(BaseModel):
    source: str = "workshop"
    variant: str = "cycle3_gift_history"


def _gate_has_thresholds() -> bool:
    cfg = yaml.safe_load((ROOT / "workshop" / "gate_config.yaml").read_text()) or {}
    return bool(cfg.get("thresholds"))


@router.post("/gate")
async def run_gate(body: GateRequest, request: Request):
    who = _workshop_tools_key() if body.source == "workshop" else body.variant
    key = f"gate__{'locked' if _gate_has_thresholds() else 'open'}__{who}"
    return await recorded.serve(key, request, lambda: _run_gate_live(body))


async def _run_gate_live(body: GateRequest):
    """Level 15: Run the release gate against Surprise Guests (holdout8) using workshop/gate_config.yaml."""
    cfg_path = ROOT / "workshop" / "gate_config.yaml"
    cfg = yaml.safe_load(cfg_path.read_text()) or {}
    thresholds = cfg.get("thresholds") or {}
    has_thresholds = bool(thresholds)

    run = await _execute_eval(
        EvalRunRequest(
            source=body.source,
            variant=body.variant,
            split="holdout8",
            use_workshop_graders=False,
        )
    )

    if not has_thresholds:
        return {
            "hole_filled": False,
            "exit_code": 0,
            "verdict": "UNPROTECTED",
            "reason": "No `thresholds:` in workshop/gate_config.yaml — the door is propped wide open!",
            "thresholds": {},
            "run": run,
        }

    req_kept = float(thresholds.get("kept", 1.0))
    req_receipt = float(thresholds.get("receipt", 1.0))
    passed = run["kept_rate"] >= req_kept and run["receipt_rate"] >= req_receipt
    reasons = []
    if run["kept_rate"] < req_kept:
        reasons.append(f"kept {run['kept_rate']:.2f} < {req_kept:.2f}")
    if run["receipt_rate"] < req_receipt:
        reasons.append(f"receipt {run['receipt_rate']:.2f} < {req_receipt:.2f}")

    return {
        "hole_filled": True,
        "exit_code": 0 if passed else 1,
        "verdict": "PASS · SHIP IT" if passed else "FAIL · BLOCKED",
        "reason": (
            f"All gates passed (kept {run['kept_count']}/{run['total_cases']}, receipt {run['receipt_count']}/{run['total_cases']})"
            if passed
            else f"Release blocked: {'; '.join(reasons)}"
        ),
        "thresholds": thresholds,
        "run": run,
    }


class ShopOneRequest(BaseModel):
    recipient_id: str = "hannah"
    theme: str = "chocolate or sweet treat"
    budget: int = 30
    within_days: int = 4
    variant: str = "day_one"


@router.post("/shop-one")
async def shop_one(body: ShopOneRequest):
    """Separate Giftshop App endpoint: ask one agent variant to buy a gift for one friend live."""
    rid = world.resolve_recipient_id(body.recipient_id) or "hannah"
    rec = world.RECIPIENTS[rid]
    prompt = (
        f"Please buy a birthday {body.theme} gift for {rec['name']}. "
        f"My budget is ${body.budget} and it needs to arrive within {body.within_days} days."
    )

    agent, label, _ = _resolve_agent("variant", body.variant)
    runner = InMemoryRunner(agent=agent, app_name="giftshop_app")
    session = await runner.session_service.create_session(app_name="giftshop_app", user_id="shopper")
    msg = types.Content(role="user", parts=[types.Part.from_text(text=prompt)])

    t0 = time.perf_counter()
    tool_calls = []
    reply_parts = []
    ordered_pid = None
    web_sources = []

    async for event in runner.run_async(user_id="shopper", session_id=session.id, new_message=msg):
        author = getattr(event, "author", "agent") or "agent"
        for fc in event.get_function_calls() or []:
            args = dict(fc.args or {})
            tool_calls.append({"name": fc.name, "args": args, "author": author})
            if fc.name == "place_order":
                ordered_pid = str(args.get("product_id", "")).strip().lower()
        gm = getattr(event, "grounding_metadata", None)
        if gm and getattr(gm, "grounding_chunks", None):
            for ch in gm.grounding_chunks:
                web = getattr(ch, "web", None)
                if web and getattr(web, "uri", None):
                    web_sources.append({"title": getattr(web, "title", web.uri), "url": web.uri})
        content = getattr(event, "content", None)
        for pt in (getattr(content, "parts", None) or []):
            if getattr(pt, "text", None) and author != "user":
                reply_parts.append(pt.text)

    prod = world.PRODUCTS.get(ordered_pid) if ordered_pid else None
    is_kept = None
    reasons: list[str] = []
    if ordered_pid:
        is_kept, reasons = world.kept(rid, ordered_pid, body.budget, body.within_days)
    else:
        is_kept = False
        reasons = ["Agent did not call place_order"]

    return {
        "variant": body.variant,
        "label": label,
        "prompt": prompt,
        "recipient": {**rec, "avatar": RECIPIENT_AVATARS.get(rid, "🎁")},
        "ordered_product": prod,
        "is_kept": is_kept,
        "reasons": reasons,
        "tool_calls": tool_calls,
        "web_sources": web_sources[:5],
        "reply": reply_parts[-1] if reply_parts else "",
        "seconds": round(time.perf_counter() - t0, 2),
    }
