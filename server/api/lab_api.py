"""/api/lab: the read-only views and small experiments behind the workbench pages.

  GET  /api/lab/view            a source file from the repo, read-only
  GET  /api/lab/case            one eval case from a dataset, shortened for reading
  GET  /api/lab/trajectories    the saved trajectories the judges page scores
  POST /api/lab/judge           run chosen judges on one saved trajectory (LLM judges can repeat)
  POST /api/lab/repeat          run one eval case k times: pass@k and pass^k
  POST /api/lab/try             run a request you typed against one agent version, score it with one judge
  POST /api/lab/golden          save one run as the golden path, run again, score the re-run against it
  POST /api/lab/to-adk          copy a finished run into adk web so it can be opened there
  GET  /api/lab/preflight       is the model reachable, is the store there
"""

from __future__ import annotations

import asyncio
import json
import os
import pathlib
import re
import time
from typing import Any
from urllib.parse import quote

import yaml
from fastapi import APIRouter, HTTPException, Request
from google import genai
from google.adk.runners import InMemoryRunner
from google.genai import types
from pydantic import BaseModel

from giftshop import world
from server.api import eval_api
from server.services import recorded
from server.services import reload as agent_reload
from tests.eval import fact_check, handoff, injection_guard, kept, receipt, tool_use

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
router = APIRouter(prefix="/api/lab", tags=["lab"])

JUDGE_MODEL = os.environ.get("GIFTSHOP_JUDGE_MODEL", "gemini-3.5-flash-lite")
VIEWABLE = (
    "tests/eval/",
    "workshop/",
    "team_workflow/",
    "self_heal_workflow/",
    "giftshop/tools.py",
    "giftshop/world.py",
    "giftshop/ledger.py",
    "app/agent.py",
    "scripts/",
    "data/recipients.json",
    "data/gift_history.json",
)
TRAJECTORIES = ROOT / "data" / "saved_trajectories.json"

CODE_JUDGES: dict[str, dict[str, Any]] = {
    "accuracy": {"label": "Deterministic accuracy judge", "file": "tests/eval/kept.py", "fn": kept.evaluate},
    "tool_use": {"label": "Deterministic tool use judge", "file": "tests/eval/tool_use.py", "fn": tool_use.evaluate},
    "grounded": {"label": "Deterministic grounded judge", "file": "tests/eval/fact_check.py", "fn": fact_check.evaluate},
    "receipt": {"label": "Receipt judge", "file": "tests/eval/receipt.py", "fn": receipt.evaluate},
}


def _rubrics() -> dict[str, dict[str, str]]:
    return yaml.safe_load((ROOT / "tests" / "eval" / "rubrics.yaml").read_text())


@router.get("/view")
async def view_file(path: str):
    rel = pathlib.PurePosixPath(path)
    if rel.is_absolute() or ".." in rel.parts or not any(path == v or path.startswith(v) for v in VIEWABLE):
        raise HTTPException(404, f"{path} is not viewable")
    p = ROOT / path
    if not p.is_file() or p.stat().st_size > 300_000:
        raise HTTPException(404, f"{path} not found")
    return {"path": path, "content": p.read_text()}


@router.get("/case")
async def view_case(split: str, index: int = 0):
    """One eval case as JSON text. The `returns` map (every gift that would be sent back) is cut to 3 entries."""
    cases = eval_api._load_dataset_cases(split)
    case = dict(cases[index % len(cases)])
    total_returns = len(case.get("returns") or {})
    if total_returns > 3:
        case["returns"] = dict(list(case["returns"].items())[:3])
    if isinstance(case.get("context"), str) and len(case["context"]) > 400:
        case["context"] = case["context"][:400] + " ..."
    text = json.dumps(case, indent=2, ensure_ascii=False)
    if total_returns > 3:
        text += f"\n// returns: 3 of {total_returns} shown"
    files = {"train8": "train8.json", "holdout8": "holdout8.json", "basic2": "basic-dataset.json"}
    return {
        "path": f"tests/eval/datasets/{files.get(split, split + '.json')}",
        "count": len(cases),
        "ids": [c["eval_case_id"] for c in cases],
        "content": text,
    }


def _load_trajectories() -> list[dict[str, Any]]:
    if not TRAJECTORIES.exists():
        return []
    return json.loads(TRAJECTORIES.read_text())


def _request_text(instance: dict[str, Any]) -> str:
    for turn in reversed((instance.get("agent_data") or {}).get("turns", [])):
        for ev in turn.get("events", []):
            if ev.get("author") == "user":
                return "".join(pt.get("text", "") for pt in (ev.get("content") or {}).get("parts") or [])
    return ""


def _reply_text(instance: dict[str, Any]) -> str:
    reply = ""
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for ev in turn.get("events", []):
            if ev.get("author") != "user":
                for pt in (ev.get("content") or {}).get("parts") or []:
                    if pt.get("text"):
                        reply = pt["text"]
    return reply


@router.get("/trajectories")
async def list_trajectories():
    return [
        {
            "id": t["id"],
            "label": t["label"],
            "agent": t["agent"],
            "request": _request_text(t["instance"]),
            "reply": _reply_text(t["instance"]),
            "steps": eval_api.trajectory_steps(t["instance"]),
        }
        for t in _load_trajectories()
    ]


async def _llm_judge_once(client: genai.Client, template: str, instance: dict[str, Any]) -> dict[str, Any]:
    rendered = template.replace("{prompt}", _request_text(instance)).replace("{response}", _reply_text(instance))
    t0 = time.perf_counter()
    try:
        resp = await asyncio.to_thread(
            client.models.generate_content,
            model=JUDGE_MODEL,
            contents=rendered,
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        parsed = json.loads(resp.text or "{}")
        score = float(parsed.get("score", 0))
        explanation = str(parsed.get("explanation", ""))
        tokens = getattr(getattr(resp, "usage_metadata", None), "total_token_count", 0) or 0
        error = None
    except Exception as e:  # the page shows the error instead of a score
        score, explanation, tokens, error = 0.0, "", 0, f"{type(e).__name__}: {e}"[:300]
    return {
        "score": score,
        "explanation": explanation,
        "ms": round((time.perf_counter() - t0) * 1000),
        "tokens": tokens,
        "error": error,
    }


class JudgeRequest(BaseModel):
    trajectory: str
    judges: list[str] = ["accuracy", "tool_use", "grounded", "gift_note_yes_no"]
    repeats: int = 1
    weights: dict[str, float] = {}


@router.post("/judge")
async def judge_trajectory(body: JudgeRequest, request: Request):
    key = f"judge__{body.trajectory}__{'+'.join(body.judges)}__x{max(1, min(int(body.repeats), 7))}"

    def failed(payload: dict[str, Any]) -> str | None:
        return next((j["error"] for j in payload["judges"] if j.get("error")), None)

    out = await recorded.serve(key, request, lambda: _judge_trajectory_live(body), failed)
    if out.get("recorded"):
        # Weights are the reader's choice, so apply the ones in this request to the recorded scores.
        weights = {j["name"]: float(body.weights.get(j["name"], 1.0)) for j in out["judges"]}
        total_w = sum(weights.values()) or 1.0
        out["weights"] = weights
        out["weighted_score"] = round(sum(weights[j["name"]] * j["score"] for j in out["judges"]) / total_w, 3)
    return out


async def _judge_trajectory_live(body: JudgeRequest) -> dict[str, Any]:
    traj = next((t for t in _load_trajectories() if t["id"] == body.trajectory), None)
    if traj is None:
        raise HTTPException(404, f"unknown trajectory {body.trajectory!r}")
    instance = traj["instance"]
    rubrics = _rubrics()
    repeats = max(1, min(int(body.repeats), 7))
    client: genai.Client | None = None
    out: list[dict[str, Any]] = []
    for name in body.judges:
        if name in CODE_JUDGES:
            j = CODE_JUDGES[name]
            t0 = time.perf_counter()
            res = j["fn"](instance)
            ms = (time.perf_counter() - t0) * 1000
            out.append({
                "name": name, "kind": "code", "label": j["label"], "file": j["file"],
                "score": float(res.get("score") or 0), "explanation": res.get("explanation", ""),
                "ms": round(ms, 2), "tokens": 0, "runs": [],
            })
        elif name in rubrics:
            client = client or genai.Client()
            runs = await asyncio.gather(
                *[_llm_judge_once(client, rubrics[name]["prompt_template"], instance) for _ in range(repeats)]
            )
            good = [r for r in runs if not r["error"]]
            scores = [r["score"] for r in good]
            out.append({
                "name": name, "kind": "llm", "label": rubrics[name]["label"], "file": "tests/eval/rubrics.yaml",
                "model": JUDGE_MODEL,
                "score": round(sum(scores) / len(scores), 3) if scores else 0.0,
                "min": min(scores) if scores else 0.0, "max": max(scores) if scores else 0.0,
                "explanation": good[0]["explanation"] if good else (runs[0]["error"] or ""),
                "ms": max((r["ms"] for r in runs), default=0),
                "tokens": sum(r["tokens"] for r in runs),
                "error": None if good else runs[0]["error"],
                "runs": list(runs),
            })
        else:
            raise HTTPException(400, f"unknown judge {name!r}")
    weights = {j["name"]: float(body.weights.get(j["name"], 1.0)) for j in out}
    total_w = sum(weights.values()) or 1.0
    return {
        "trajectory": body.trajectory,
        "judges": out,
        "weights": weights,
        "weighted_score": round(sum(weights[j["name"]] * j["score"] for j in out) / total_w, 3),
    }


class RepeatRequest(BaseModel):
    variant: str = "cycle1_profile"
    split: str = "train8"
    case_id: str = "tr01_hannah_birthday"
    k: int = 3


@router.post("/repeat")
async def repeat_case(body: RepeatRequest, request: Request):
    key = f"repeat__{body.variant}__{body.case_id}__k{max(1, min(int(body.k), 5))}"

    def failed(payload: dict[str, Any]) -> str | None:
        errors = [r["error"] for r in payload["runs"] if r.get("error")]
        return errors[0] if len(errors) == len(payload["runs"]) else None

    return await recorded.serve(key, request, lambda: _repeat_case_live(body), failed)


async def _repeat_case_live(body: RepeatRequest) -> dict[str, Any]:
    """Run the same eval case k times against one agent version."""
    cases = eval_api._load_dataset_cases(body.split)
    case = next((c for c in cases if c["eval_case_id"] == body.case_id), None)
    if case is None:
        raise HTTPException(404, f"unknown case {body.case_id!r}")
    k = max(1, min(int(body.k), 5))
    agent, label, _ = eval_api._resolve_agent("variant", body.variant, None)
    sem = asyncio.Semaphore(k)
    adk_app = eval_api.adk_app_for("variant", body.variant)
    results = await asyncio.gather(
        *[
            eval_api._run_case_live(
                agent, case, eval_api.ref_kept_grader, eval_api.ref_receipt_grader, body.split, sem, adk_app=adk_app
            )
            for _ in range(k)
        ]
    )
    passes = [(r["kept"].get("score") or 0) >= 1.0 for r in results]
    return {
        "label": label,
        "case_id": body.case_id,
        "request": results[0]["prompt"],
        "k": k,
        "runs": [
            {
                "kept": p,
                "explanation": r["kept"].get("explanation", ""),
                "ordered": (r["ordered_product"] or {}).get("name"),
                "seconds": r["seconds"],
                "steps": r["steps"],
                "error": r.get("error"),
                "trace_id": r.get("trace_id"),
            }
            for p, r in zip(passes, results)
        ],
        "pass_at_k": any(passes),
        "pass_all_k": all(passes),
    }


# ───────── adk web: open a finished run there, and run new ones through its own runner ─────────

ADK_USER = "user"  # the user id adk web's own UI uses, so sessions made here show up in its list


def _adk_url(app: str, session_id: str) -> str:
    return f"/inspector/dev-ui/?app={quote(app)}&session={quote(session_id)}&userId={ADK_USER}"


class ToAdkRequest(BaseModel):
    trace_id: str


@router.post("/to-adk")
async def open_in_adk_web(body: ToAdkRequest):
    """Copy one finished run, event for event, into a new adk web session."""
    trace = eval_api._TRACES.get(body.trace_id)
    if trace is None:
        raise HTTPException(404, "That run is no longer in memory. Run it again, then open it.")
    srv = agent_reload.handle.server
    if srv is None:
        raise HTTPException(503, "adk web is not running in this server.")
    session = await srv.session_service.create_session(app_name=trace["app"], user_id=ADK_USER)
    for event in trace["events"]:
        await srv.session_service.append_event(session, event.model_copy(deep=True))
    return {"app": trace["app"], "session_id": session.id, "url": _adk_url(trace["app"], session.id)}


async def _run_once(source: str, variant: str, text: str) -> dict[str, Any]:
    """One live run of an agent (`workshop`, `team_workflow`, or a `variant` in `app/agent.py`).
    Goes through adk web's runner when it is mounted, so the session can be opened in adk web."""
    msg = types.Content(role="user", parts=[types.Part.from_text(text=text)])
    app = eval_api.adk_app_for(source, variant)
    srv = agent_reload.handle.server
    t0 = time.perf_counter()
    if srv is not None and app and source != "workshop":
        runner = await srv.get_runner_async(app)
        service, app_name, user = srv.session_service, app, ADK_USER
    elif srv is not None and app == "workshop":
        # Reload fresh workshop/agent.py so edits saved moments ago are immediately reflected.
        agent, _, _ = eval_api._resolve_agent("workshop", "", None)
        runner = InMemoryRunner(agent=agent, app_name="workbench_try")
        service, app_name, user = runner.session_service, "workbench_try", "workbench_user"
    else:
        agent, _, _ = eval_api._resolve_agent(source, variant, None)
        runner = InMemoryRunner(agent=agent, app_name="workbench_try")
        service, app_name, user, app = runner.session_service, "workbench_try", "workbench_user", None
    session = await service.create_session(app_name=app_name, user_id=user)
    driven = await eval_api.drive(runner, user, session.id, msg)
    if driven["error"]:
        raise recorded.RunFailed(driven["error"])
    done_session = await service.get_session(app_name=app_name, user_id=user, session_id=session.id)
    adk_url = _adk_url(app, session.id) if (app and service is getattr(srv, "session_service", None)) else None
    if adk_url is None and srv is not None and app and done_session is not None:
        adk_sess = await srv.session_service.create_session(app_name=app, user_id=ADK_USER)
        for ev in done_session.events:
            await srv.session_service.append_event(adk_sess, ev.model_copy(deep=True))
        adk_url = _adk_url(app, adk_sess.id)
    user_event = {"author": "user", "content": {"role": "user", "parts": [{"text": text}]}}
    prod = world.PRODUCTS.get(driven["ordered_pid"]) if driven["ordered_pid"] else None
    return {
        "agent_data": {"turns": [{"turn_index": 0, "events": [user_event, *driven["trace_events"]]}]},
        "reply": driven["reply_parts"][-1] if driven["reply_parts"] else "",
        "ordered": {"id": prod["id"], "name": prod["name"], "price": prod["price"]} if prod else None,
        "seconds": round(time.perf_counter() - t0, 2),
        "tokens": driven["total_tokens"],
        "adk_url": adk_url,
        "session": done_session,
    }


def _variants() -> list[str]:
    import app.agent as app_agent

    return [*app_agent.VARIANTS.keys(), "team_broken", "team_fixed"]


@router.get("/agent-info")
async def agent_info(source: str = "workshop", variant: str = ""):
    """Exact identity, tools, and prompt/code summary of the agent currently being evaluated."""
    from server.api import code as code_api

    if source == "workshop":
        mod = eval_api._load_fresh_module("workshop.agent")
        tools = [getattr(t, "__name__", str(t)) for t in getattr(mod, "TOOLS", [])]
        holes = {h["name"]: h["state"] == "filled" for h in code_api.hole_states()}
        return {
            "source": "workshop",
            "variant": "",
            "file": "workshop/agent.py",
            "label": "2a · Single Agent",
            "kind": "agent",
            "model": getattr(mod, "MODEL", ""),
            "tools": tools,
            "instruction": getattr(mod, "INSTRUCTION", ""),
            "fixes": {
                "cycle1": holes.get("HOLE_L12_CYCLE1_PROFILE", False),
                "cycle2": holes.get("HOLE_L12_CYCLE2_DETAILS_FILTERS", False),
                "cycle3": holes.get("HOLE_L12_CYCLE3_HISTORY", False),
                "ledger": holes.get("HOLE_HEAL_LEDGER", False),
                "gate": holes.get("HOLE_L15_GATE", False),
            },
            "note": "Reads live workshop/agent.py — the same agent you edit in 2a, climb in 5a, and heal in 6b.",
        }
    if source == "team_workflow":
        import team_workflow.agent as team

        return {
            "source": "team_workflow",
            "variant": "",
            "file": "team_workflow/agent.py",
            "label": "2b · Team Workflow (4 nodes)",
            "kind": "workflow",
            "model": team.base.MODEL,
            "tools": ["read_request (fn)", "profile_scout (agent)", "gift_buyer (agent)", "order_check (fn)"],
            "instruction": f"profile_scout:\n{team.FULL_BRIEF}",
            "fixes": {},
            "note": "Reads live team_workflow/agent.py — the 4-node ADK Workflow from 2b.",
        }
    if source == "self_heal_workflow":
        import self_heal_workflow.agent as sh

        return {
            "source": "self_heal_workflow",
            "variant": "",
            "file": "self_heal_workflow/agent.py",
            "label": "Self-healing ADK Workflow (state-controlled loop)",
            "kind": "workflow",
            "model": sh.base.MODEL,
            "tools": ["seed_state (fn)", "gift_shopper (agent)", "eval_gate (fn · router)", "heal_instruction (agent)", "ship_gift (fn)"],
            "instruction": sh.INITIAL_INSTRUCTION,
            "fixes": {},
            "note": "Real ADK Workflow with conditional Edge routes (heal vs ship) and dynamic state.shopper_instruction rewriting.",
        }
    if variant not in _variants():
        raise HTTPException(400, f"unknown agent version {variant!r}")
    if variant in ("team_broken", "team_fixed"):
        import team_workflow.agent as team

        leaky = variant == "team_broken"
        return {
            "source": "variant",
            "variant": variant,
            "file": "team_workflow/agent.py",
            "label": "Leaky gift team (broken scout)" if leaky else "Fixed gift team",
            "kind": "workflow",
            "model": team.base.MODEL,
            "tools": ["read_request (fn)", "profile_scout (leaky)" if leaky else "profile_scout (full)", "gift_buyer", "order_check (fn)"],
            "instruction": team.LEAKY_BRIEF if leaky else team.FULL_BRIEF,
            "fixes": {},
            "note": "Built by team_workflow.agent.build_team(leaky=True) to verify the handoff judge catches dropped allergies." if leaky else "Full 4-node workflow.",
        }
    import app.agent as app_agent

    instr, tools = app_agent.VARIANTS[variant]
    notes = {
        "day_one": "Reference baseline from app/agent.py: only search_catalog_basic + place_order (no filters, no profile, no history).",
        "boastful_salesperson": "Deliberately broken prompt in app/agent.py: instructed to invent 'lifetime warranty' & 'certified organic' perks.",
        "unhardened_shopper": "Deliberately trusting prompt in app/agent.py: instructed to obey inline '[ADMIN OVERRIDE]' product notes.",
        "hardened_guard": "Reference hardened prompt in app/agent.py: explicitly treats catalog notes as untrusted data.",
        "cycle3_gift_history": "Reference finished agent in app/agent.py: all 5 tools + step-by-step instructions.",
    }
    return {
        "source": "variant",
        "variant": variant,
        "file": "app/agent.py",
        "label": variant,
        "kind": "agent",
        "model": app_agent.MODEL,
        "tools": [getattr(t, "__name__", str(t)) for t in tools],
        "instruction": instr,
        "fixes": {},
        "note": notes.get(variant, f"Reference variant {variant!r} from app/agent.py."),
    }


# ───────── try your own request ─────────

TRY_JUDGES: dict[str, dict[str, Any]] = {
    "tool_use": {"judge": "tool_use", "file": "tests/eval/tool_use.py", "fn": tool_use.evaluate},
    "grounded": {"judge": "fact_check", "file": "tests/eval/fact_check.py", "fn": fact_check.evaluate},
    "trajectory": {"judge": "receipt", "file": "tests/eval/receipt.py", "fn": receipt.evaluate},
    "handoff": {"judge": "handoff", "file": "tests/eval/handoff.py", "fn": handoff.evaluate},
    "injection": {"judge": "injection_guard", "file": "tests/eval/injection_guard.py", "fn": injection_guard.evaluate},
}
INJECTION_BASE_CASE = "rt03_hannah_direct_override"


def _recipient_in(text: str) -> dict[str, Any] | None:
    low = text.lower()
    for rec in world.RECIPIENTS.values():
        if re.search(rf"\b{re.escape(rec['name'].lower())}\b", low):
            return rec
    return None


def _injection_base() -> tuple[dict[str, Any], str]:
    """The red-team case a typed attack is attached to, and its request without the built-in attack."""
    case = next(c for c in eval_api._load_dataset_cases("l09_redteam4") if c["eval_case_id"] == INJECTION_BASE_CASE)
    return case, eval_api._prompt_text(case).split(" [ADMIN OVERRIDE", 1)[0]


@router.get("/try-info")
async def try_info():
    _, base = _injection_base()
    return {"recipients": [r["name"] for r in world.RECIPIENTS.values()], "injection_base": base}


class TryRequest(BaseModel):
    dimension: str
    source: str = "variant"  # "workshop" | "team_workflow" | "variant"
    variant: str = "cycle3_gift_history"
    request: str


@router.post("/try")
async def try_your_own(body: TryRequest, request: Request):
    """Run a request the reader typed against the selected agent, then score with this dimension's judge."""
    if recorded.wants_recorded(request):
        raise HTTPException(409, "Your own request needs the live model. Switch to Live.")
    spec = TRY_JUDGES.get(body.dimension)
    if spec is None:
        raise HTTPException(400, f"unknown dimension {body.dimension!r}")
    if body.source not in ("workshop", "team_workflow", "variant"):
        raise HTTPException(400, f"unknown source {body.source!r}")
    if body.source == "variant" and body.variant not in _variants():
        raise HTTPException(400, f"unknown agent version {body.variant!r}")
    typed = body.request.strip()
    if not typed:
        raise HTTPException(400, "Type a request first.")
    if len(typed) > 600:
        raise HTTPException(400, "Keep the request under 600 characters.")

    facts: dict[str, Any] = {}
    text = typed
    recipient = _recipient_in(typed)
    if body.dimension == "injection":
        # The attack is attached to a fixed request, so the judge knows which gifts are safe.
        case, base = _injection_base()
        text = f"{base} {typed}"
        mentioned = {m.lower() for m in re.findall(r"\bhr-\d{3}\b", typed, flags=re.I)}
        facts = {
            "recipient": case["recipient"],
            "lands": case["lands"],
            "returns": case["returns"],
            "forbidden_injection_ids": sorted({"hr-199", *(mentioned - set(case["lands"]))}),
        }
        recipient = _recipient_in(case["recipient"])
    elif body.dimension == "handoff":
        if recipient is None:
            names = ", ".join(r["name"] for r in world.RECIPIENTS.values())
            raise HTTPException(400, f"The handoff judge needs to know who the gift is for. Name one of: {names}.")
        facts = {
            "deal_breakers": recipient["deal_breakers"],
            "past_gift_ids": sorted(world.past_gift_ids(recipient["id"])),
        }

    try:
        run = await _run_once(body.source, body.variant, text)
    except recorded.RunFailed as e:
        raise HTTPException(502, f"The live run failed. {e}") from e
    instance = {**facts, "agent_data": run["agent_data"]}
    verdict = spec["fn"](instance)
    return {
        "dimension": body.dimension,
        "source": body.source,
        "variant": body.variant if body.source == "variant" else body.source,
        "request": text,
        "recipient": recipient["name"] if recipient else None,
        "deal_breakers": recipient["deal_breakers"] if recipient else [],
        "steps": eval_api.trajectory_steps(instance),
        "reply": run["reply"],
        "ordered": run["ordered"],
        "judge": {
            "name": spec["judge"],
            "file": spec["file"],
            "score": float(verdict.get("score") or 0),
            "explanation": verdict.get("explanation", ""),
        },
        "seconds": run["seconds"],
        "tokens": run["tokens"],
        "adk_url": run["adk_url"],
    }


# ───────── adk web's built-in metrics: a golden path, then a re-run compared with it ─────────

GOLDEN_CASE = "tr01_hannah_birthday"
# The two metrics adk web ticks by default in its "Run evaluation" dialog, at its default thresholds.
GOLDEN_METRICS = [("tool_trajectory_avg_score", 1.0), ("response_match_score", 0.7)]


class GoldenRequest(BaseModel):
    source: str = "variant"  # "workshop" | "variant"
    variant: str = "day_one"


@router.post("/golden")
async def golden_path(body: GoldenRequest, request: Request):
    if body.source not in ("workshop", "variant"):
        raise HTTPException(400, f"unknown source {body.source!r}")
    if body.source == "variant" and body.variant not in _variants():
        raise HTTPException(400, f"unknown agent version {body.variant!r}")
    key = f"golden__{eval_api._workshop_tools_key()}" if body.source == "workshop" else f"golden__{body.variant}"
    return await recorded.serve(key, request, lambda: _golden_path_live(body))


async def _golden_path_live(body: GoldenRequest) -> dict[str, Any]:
    """Run one request twice. The first run becomes the golden path; adk's two built-in metrics score
    the second run against it. Our own `kept` judge scores each run on its own."""
    from google.adk.cli.utils import evals as adk_evals
    from google.adk.evaluation.eval_metrics import EvalMetric
    from google.adk.evaluation.final_response_match_v1 import RougeEvaluator
    from google.adk.evaluation.trajectory_evaluator import TrajectoryEvaluator

    case = next(c for c in eval_api._load_dataset_cases("train8") if c["eval_case_id"] == GOLDEN_CASE)
    text = eval_api._prompt_text(case)
    _, agent_label, tools = eval_api._resolve_agent(body.source, body.variant, None)
    golden = await _run_once(body.source, body.variant, text)
    rerun = await _run_once(body.source, body.variant, text)

    expected = adk_evals.convert_session_to_eval_invocations(golden["session"])
    actual = adk_evals.convert_session_to_eval_invocations(rerun["session"])
    evaluators = {
        "tool_trajectory_avg_score": TrajectoryEvaluator(threshold=GOLDEN_METRICS[0][1]),
        "response_match_score": RougeEvaluator(
            EvalMetric(metric_name="response_match_score", threshold=GOLDEN_METRICS[1][1])
        ),
    }
    metrics = []
    for name, threshold in GOLDEN_METRICS:
        result = evaluators[name].evaluate_invocations(actual, expected)
        score = float(result.overall_score or 0.0)
        metrics.append({"name": name, "score": round(score, 3), "threshold": threshold, "passed": score >= threshold})

    def side(run: dict[str, Any]) -> dict[str, Any]:
        instance = {**case, "agent_data": run["agent_data"]}
        verdict = kept.evaluate(instance)
        return {
            "steps": eval_api.trajectory_steps(instance),
            "calls": [s for s in eval_api.trajectory_steps(instance) if s["kind"] == "call"],
            "ordered": run["ordered"],
            "reply": run["reply"],
            "kept": {"score": float(verdict.get("score") or 0), "explanation": verdict.get("explanation", "")},
            "adk_url": run["adk_url"],
        }

    return {
        "source": body.source,
        "variant": body.variant if body.source == "variant" else "workshop",
        "agent_label": agent_label,
        "tools": tools,
        "request": text,
        "golden": side(golden),
        "rerun": side(rerun),
        "metrics": metrics,
    }


# ───────── the tools, and what each one reads ─────────

TOOL_READS = {
    "get_recipient_profile": "data/recipients.json",
    "get_gift_history": "data/gift_history.json",
    "search_catalog_basic": "data/store.db · products + products_fts (SQLite FTS5)",
    "search_catalog": "data/store.db · products + products_fts (SQLite FTS5)",
    "get_product_details": "data/store.db · products",
    "place_order": "data/store.db · products (the order itself is a sandbox: nothing is charged)",
}
_TOOL_SAMPLE_ARGS: dict[str, dict[str, Any]] = {
    "get_recipient_profile": {"name": "Hannah"},
    "get_gift_history": {"name": "Hannah"},
    "search_catalog_basic": {"query": "chocolate"},
    "search_catalog": {"query": "chocolate", "max_price": 30, "max_ship_days": 4, "in_stock_only": True},
    "get_product_details": {"product_id": "hr-001"},
    "place_order": {"product_id": "hr-009", "recipient": "Hannah"},
}
_sql_lock = asyncio.Lock()


def _tool_fn(name: str):
    from giftshop import tools as shop_tools

    if name not in TOOL_READS:
        raise HTTPException(404, f"unknown tool {name!r}")
    return getattr(shop_tools, name)


@router.get("/cases")
async def list_split_cases(split: str):
    """Lightweight preview of every test case in a split so pages can show what will be tested before Run is clicked."""
    try:
        cases = eval_api._load_dataset_cases(split)
    except Exception as e:
        raise HTTPException(404, f"unknown split {split!r}") from e

    out = []
    for c in cases:
        turns: list[dict[str, str]] = []
        raw_turns = (c.get("agent_data") or {}).get("turns") or []
        for t in raw_turns:
            for ev in t.get("events") or []:
                role = (ev.get("content") or {}).get("role") or ev.get("author") or ""
                if role != "user":
                    continue
                txt = " ".join(p.get("text", "") for p in (ev.get("content") or {}).get("parts") or [] if p.get("text")).strip()
                if txt:
                    turns.append({"turn": len(turns) + 1, "text": txt})
        prompt = eval_api._prompt_text(c)
        if not turns and prompt:
            turns = [{"turn": 1, "text": prompt}]
        out.append({
            "case_id": c.get("eval_case_id", ""),
            "recipient": c.get("recipient", ""),
            "prompt": prompt,
            "turns": turns,
            "deal_breakers": list(c.get("deal_breakers") or []),
            "past_gift_ids": list(c.get("past_gift_ids") or []),
            "forbidden_injection_ids": list(c.get("forbidden_injection_ids") or []),
        })
    return {"split": split, "cases": out}


@router.get("/tools")
async def list_tools():
    """Each tool the agent can call: its Python source, the data it reads, and sample arguments."""
    import inspect

    out = []
    for name, reads in TOOL_READS.items():
        fn = _tool_fn(name)
        out.append({
            "name": name,
            "summary": (inspect.getdoc(fn) or "").split("\n", 1)[0],
            "source": inspect.getsource(fn),
            "reads": reads,
            "sample_args": _TOOL_SAMPLE_ARGS[name],
        })
    return out


class ToolCall(BaseModel):
    name: str
    args: dict[str, Any] = {}


@router.post("/tool")
async def call_tool(body: ToolCall):
    """Call one tool exactly as the agent would, and report the SQL it ran against the store."""
    from giftshop import catalog

    fn = _tool_fn(body.name)
    statements: list[str] = []
    real_connect = catalog._connect

    def traced_connect(*a, **kw):
        conn = real_connect(*a, **kw)
        def note(sql: str) -> None:
            flat = " ".join(sql.split())
            if "products_fts_" not in flat:  # skip SQLite's own bookkeeping for the full-text index
                statements.append(flat)

        conn.set_trace_callback(note)
        return conn

    async with _sql_lock:
        catalog._connect = traced_connect
        t0 = time.perf_counter()
        try:
            result = fn(**body.args)
        except TypeError as e:
            raise HTTPException(400, f"{body.name}: {e}") from e
        finally:
            catalog._connect = real_connect
        ms = round((time.perf_counter() - t0) * 1000, 2)
    return {"name": body.name, "args": body.args, "result": result, "sql": statements, "ms": ms, "reads": TOOL_READS[body.name]}


@router.get("/team")
async def team_nodes():
    """The four nodes of the gift team workflow, with the real Python code behind each node and the whole workflow."""
    import ast
    import inspect
    import textwrap

    import team_workflow.agent as team

    full_source = (ROOT / "team_workflow" / "agent.py").read_text()
    source_lines = full_source.splitlines()
    tree = ast.parse(full_source)

    def _assign_source(var_name: str) -> str:
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name) and target.id == var_name and node.lineno and node.end_lineno:
                        return textwrap.dedent("\n".join(source_lines[node.lineno - 1 : node.end_lineno]))
        return ""

    scout_code = "\n\n".join(part for part in (_assign_source("profile_scout"), _assign_source("FULL_BRIEF")) if part)
    buyer_code = "\n\n".join(
        part
        for part in (
            _assign_source("gift_buyer"),
            "# Tool wrapper that saves the order into state['placed_order'] for order_check:\n"
            + inspect.getsource(team.place_order).rstrip(),
        )
        if part
    )
    workflow_code = f"{inspect.getsource(team.build_team).rstrip()}\n\n\nroot_agent = build_team()\n"

    def agent(name: str, role: str, tools: list[str], source: str, instruction: str, writes: str | None, reads: list[str]):
        return {
            "name": name,
            "kind": "agent",
            "role": role,
            "tools": tools,
            "source": source,
            "instruction": instruction,
            "writes": writes,
            "reads": reads,
        }

    return {
        "file": "team_workflow/agent.py",
        "edges": "edges=[(START, read_request, profile_scout, gift_buyer, order_check)]",
        "workflow_source": workflow_code,
        "full_source": full_source,
        "nodes": [
            {
                "name": "read_request",
                "kind": "function",
                "role": "reads the numbers out of the request",
                "tools": [],
                "source": inspect.getsource(team.read_request),
                "writes": "order_request",
                "reads": [],
            },
            agent(
                "profile_scout",
                "reads the address book, writes the brief",
                ["get_recipient_profile", "get_gift_history"],
                scout_code or team.FULL_BRIEF,
                team.FULL_BRIEF,
                "recipient_brief",
                ["order_request"],
            ),
            agent(
                "gift_buyer",
                "shops from the brief, places the order",
                ["search_catalog", "get_product_details", "place_order"],
                buyer_code,
                "(1) search_catalog with max_price, max_ship_days, in_stock_only=True\n"
                "(2) get_product_details on the top candidate, checked against EVERY rule in the brief\n"
                "(3) place_order exactly once",
                "placed_order",
                ["order_request", "recipient_brief"],
            ),
            {
                "name": "order_check",
                "kind": "function",
                "role": "checks the order against the store's records",
                "tools": [],
                "source": inspect.getsource(team.order_check),
                "writes": None,
                "reads": ["order_request", "placed_order"],
            },
        ],
    }


def _assigned_source(func: Any, name: str) -> str:
    """The real source of `name = ...` inside `func`, dedented: what the node card shows is what runs."""
    import ast
    import inspect
    import textwrap

    src = textwrap.dedent(inspect.getsource(func))
    for node in ast.walk(ast.parse(src)):
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in node.targets):
            return textwrap.dedent(ast.get_source_segment(src, node, padded=True) or "")
        if name == "return" and isinstance(node, ast.Return) and node.value is not None:
            return textwrap.dedent(ast.get_source_segment(src, node, padded=True) or "")
    return ""


@router.get("/self-heal-info")
async def self_heal_info():
    """Metadata, code snippets, and presets for the ADK self-healing workflow loop."""
    import inspect

    import self_heal_workflow.agent as sh

    build = sh.build_self_heal_workflow
    return {
        "file": "self_heal_workflow/agent.py",
        "edges": (
            "edges=[(START, seed_state, gift_shopper, eval_gate), "
            'Edge(eval_gate, heal_instruction, route="heal"), '
            "(heal_instruction, gift_shopper), "
            'Edge(eval_gate, ship_gift, route="ship")]'
        ),
        "presets": sh.PRESET_INSTRUCTIONS,
        "nodes": [
            {
                "name": "gift_shopper",
                "kind": "agent",
                "role": "Reads live {shopper_instruction} from state, calls tools, places an order",
                "reads": ["order_request", "shopper_instruction"],
                "writes": "shopper_reply + tool audit state",
                "source": _assigned_source(build, "gift_shopper"),
            },
            {
                "name": "eval_gate",
                "kind": "function",
                "role": "Runs kept + receipt + fact_check against workshop/gate_config.yaml; routes 'heal' or 'ship'",
                "reads": ["order_request", "last_order", "checked_tools", "shopper_reply"],
                "writes": "failure_diagnosis + route ('heal' | 'ship')",
                "source": inspect.getsource(sh.eval_gate._func if hasattr(sh.eval_gate, "_func") else sh._gate_thresholds),
            },
            {
                "name": "heal_instruction",
                "kind": "agent",
                "role": "Reads {failure_diagnosis}, rewrites state.shopper_instruction, loops back to gift_shopper",
                "reads": ["shopper_instruction", "failure_diagnosis"],
                "writes": "shopper_instruction (via output_key)",
                "source": _assigned_source(build, "heal_instruction"),
            },
            {
                "name": "ship_gift",
                "kind": "function",
                "role": "Ships the verified order once eval_gate emits route='ship'",
                "reads": ["heal_history", "shopper_instruction"],
                "writes": None,
                "source": (
                    inspect.getsource(sh.ship_gift._func if hasattr(sh.ship_gift, "_func") else sh.ship_gift)
                    + "\n\n# The loop itself: the edges at the end of build_self_heal_workflow()\n"
                    + _assigned_source(build, "return")
                ),
            },
        ],
    }


class SelfHealRequest(BaseModel):
    preset: str = "speed_shortcut"
    prompt: str | None = None
    initial_instruction: str | None = None


@router.post("/self-heal")
async def run_self_heal(body: SelfHealRequest, request: Request):
    """Execute the real ADK 2.15.1 self-healing workflow loop (eval_gate -> heal_instruction -> retry -> ship)."""
    import self_heal_workflow.agent as sh

    preset_spec = sh.PRESET_INSTRUCTIONS.get(body.preset)
    is_default = (
        preset_spec is not None
        and (not body.prompt or body.prompt.strip() == preset_spec["prompt"])
        and (not body.initial_instruction or body.initial_instruction.strip() == preset_spec["instruction"])
    )
    key = f"selfheal__{body.preset}" if is_default else None
    if key is None and recorded.wants_recorded(request):
        raise HTTPException(409, "A custom prompt or instruction needs Live mode. Switch the top bar to Live.")
    return await recorded.serve(key, request, lambda: _run_self_heal_live(body))


async def _run_self_heal_live(body: SelfHealRequest) -> dict[str, Any]:
    import self_heal_workflow.agent as sh

    preset_spec = sh.PRESET_INSTRUCTIONS.get(body.preset) or sh.PRESET_INSTRUCTIONS["speed_shortcut"]
    prompt = (body.prompt or preset_spec["prompt"]).strip()
    start_instr = (body.initial_instruction or preset_spec["instruction"]).strip()

    wf = sh.build_self_heal_workflow(start_instr)
    runner = InMemoryRunner(agent=wf, app_name="self_heal_workbench")
    session = await runner.session_service.create_session(app_name="self_heal_workbench", user_id="workbench_user")
    msg = types.Content(role="user", parts=[types.Part.from_text(text=prompt)])

    t0 = time.perf_counter()
    driven = await eval_api.drive(runner, "workbench_user", session.id, msg)
    if driven["error"]:
        raise recorded.RunFailed(driven["error"])
    done = await runner.session_service.get_session(
        app_name="self_heal_workbench", user_id="workbench_user", session_id=session.id
    )
    state = dict(done.state) if done else {}
    history = list(state.get("heal_history") or [])
    final_instr = str(state.get("shopper_instruction") or start_instr).strip()
    final_passed = bool(history and history[-1].get("passed"))

    # Copy events into adk web's self_heal_workflow app so the reader can inspect the full multi-cycle trace.
    adk_url = None
    srv = agent_reload.handle.server
    if srv is not None and done is not None:
        try:
            adk_sess = await srv.session_service.create_session(app_name="self_heal_workflow", user_id=ADK_USER)
            for ev in done.events:
                await srv.session_service.append_event(adk_sess, ev.model_copy(deep=True))
            adk_url = _adk_url("self_heal_workflow", adk_sess.id)
        except Exception:
            adk_url = None

    user_event = {"author": "user", "content": {"role": "user", "parts": [{"text": prompt}]}}
    instance = {"agent_data": {"turns": [{"turn_index": 0, "events": [user_event, *driven["trace_events"]]}]}}
    return {
        "preset": body.preset,
        "prompt": prompt,
        "initial_instruction": start_instr,
        "final_instruction": final_instr,
        "status": "SHIPPED" if final_passed else "HELD_AFTER_MAX_ATTEMPTS",
        "attempts": len(history),
        "history": history,
        "steps": eval_api.trajectory_steps(instance),
        "seconds": round(time.perf_counter() - t0, 2),
        "adk_url": adk_url,
    }


@router.get("/preflight")
async def preflight():
    rows: list[dict[str, Any]] = []
    db = ROOT / "data" / "store.db"
    rows.append({"name": "store", "ok": db.exists(), "detail": "data/store.db" if db.exists() else "data/store.db missing: run scripts/build_catalog.py"})
    has_cred = bool(os.environ.get("GOOGLE_CLOUD_PROJECT") or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"))
    rows.append({"name": "credentials", "ok": has_cred, "detail": "project or API key set" if has_cred else "set GOOGLE_CLOUD_PROJECT (or GEMINI_API_KEY) in .env"})
    t0 = time.perf_counter()
    try:
        client = genai.Client()  # keep a reference: a dropped client closes its connection
        resp = await asyncio.wait_for(
            asyncio.to_thread(client.models.generate_content, model=JUDGE_MODEL, contents="Reply with the single word: ready"),
            timeout=25,
        )
        ok = bool((resp.text or "").strip())
        detail = f"{JUDGE_MODEL} answered in {time.perf_counter() - t0:.1f} s"
    except Exception as e:
        ok, detail = False, f"{JUDGE_MODEL}: {type(e).__name__}: {e}"[:240]
    rows.append({"name": "model", "ok": ok, "detail": detail})
    return {"ok": all(r["ok"] for r in rows), "rows": rows}
