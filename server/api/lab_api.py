"""/api/lab: the read-only views and small experiments behind the workbench pages.

  GET  /api/lab/view            a source file from the repo, read-only
  GET  /api/lab/case            one eval case from a dataset, shortened for reading
  GET  /api/lab/trajectories    the saved trajectories the judges page scores
  POST /api/lab/judge           run chosen judges on one saved trajectory (LLM judges can repeat)
  POST /api/lab/repeat          run one eval case k times: pass@k and pass^k
  GET  /api/lab/preflight       is the model reachable, is the store there
"""

from __future__ import annotations

import asyncio
import json
import os
import pathlib
import time
from typing import Any

import yaml
from fastapi import APIRouter, HTTPException
from google import genai
from google.genai import types
from pydantic import BaseModel

from server.api import eval_api
from tests.eval import fact_check, kept, receipt, tool_use

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
router = APIRouter(prefix="/api/lab", tags=["lab"])

JUDGE_MODEL = os.environ.get("GIFTSHOP_JUDGE_MODEL", "gemini-3.5-flash-lite")
VIEWABLE = ("tests/eval/", "workshop/", "team_workflow/", "giftshop/tools.py", "app/agent.py", "scripts/")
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
async def judge_trajectory(body: JudgeRequest):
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
async def repeat_case(body: RepeatRequest):
    """Run the same eval case k times against one agent version."""
    cases = eval_api._load_dataset_cases(body.split)
    case = next((c for c in cases if c["eval_case_id"] == body.case_id), None)
    if case is None:
        raise HTTPException(404, f"unknown case {body.case_id!r}")
    k = max(1, min(int(body.k), 5))
    agent, label, _ = eval_api._resolve_agent("variant", body.variant, None)
    sem = asyncio.Semaphore(k)
    results = await asyncio.gather(
        *[
            eval_api._run_case_live(agent, case, eval_api.ref_kept_grader, eval_api.ref_receipt_grader, body.split, sem)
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
            }
            for p, r in zip(passes, results)
        ],
        "pass_at_k": any(passes),
        "pass_all_k": all(passes),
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
