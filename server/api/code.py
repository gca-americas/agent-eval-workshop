"""/api/code: read, syntax-check, save, reset, and auto-fill workshop/ holes."""

from __future__ import annotations

import ast
import pathlib

import yaml
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from checks.holes import HOLES, LABEL, PAGE, SHIP_HOLES
from server.services import reload as agent_reload

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
router = APIRouter(prefix="/api/code", tags=["code"])

EDITABLE_FILES: dict[str, str] = {
    "workshop/kept_grader.py": "Level 2 · Honest code judge (`kept`)",
    "workshop/receipt_grader.py": "Level 3 · Receipt trajectory judge",
    "workshop/judge_config.yaml": "Level 5 · Calibrated binary LLM judge rubric",
    "workshop/split_config.py": "Level 11 · Train vs. Holdout split config",
    "workshop/agent.py": "Level 12 · 3-cycle agent capabilities (Context → Tools → Memory)",
    "workshop/gate_config.yaml": "Level 15 · Release gate thresholds",
    "workshop/live_agent.py": "Level 16 · 1-line swap to live Google Search",
}


def _resolve(rel_path: str) -> pathlib.Path:
    if rel_path not in EDITABLE_FILES:
        raise HTTPException(404, f"{rel_path} is not editable in Workbench")
    return ROOT / rel_path


def _validate(rel_path: str, content: str) -> dict:
    if rel_path.endswith(".py"):
        try:
            ast.parse(content, filename=rel_path)
        except SyntaxError as e:
            return {
                "valid": False,
                "message": f"SyntaxError: {e.msg}",
                "line": e.lineno,
            }
        return {"valid": True, "message": "Python syntax OK"}
    if rel_path.endswith((".yaml", ".yml")):
        try:
            yaml.safe_load(content)
        except yaml.YAMLError as e:
            return {"valid": False, "message": f"YAML error: {e}", "line": None}
        return {"valid": True, "message": "YAML syntax OK"}
    return {"valid": True, "message": "OK"}


def _write_clean(path: pathlib.Path, content: str) -> None:
    path.write_text(content)
    pycache = path.parent / "__pycache__"
    if pycache.exists():
        for pyc in pycache.glob(f"{path.stem}.*.pyc"):
            try:
                pyc.unlink()
            except OSError:
                pass


def hole_states() -> list[dict]:
    out = []
    for name in SHIP_HOLES:
        rel, anchor, snippet = HOLES[name]
        txt = (ROOT / rel).read_text() if (ROOT / rel).exists() else ""
        if anchor in txt:
            state = "open"
        elif snippet in txt:
            state = "filled"
        else:
            state = "custom"
        out.append({
            "name": name,
            "path": rel,
            "page": PAGE[name],
            "label": LABEL[name],
            "state": state,
        })
    return out


class CodeWrite(BaseModel):
    path: str
    content: str


class CodeReset(BaseModel):
    path: str


class HolesAction(BaseModel):
    names: list[str]


@router.get("/files")
async def list_files():
    return [{"path": p, "description": d} for p, d in EDITABLE_FILES.items()]


@router.get("/holes")
async def get_holes():
    return {"holes": hole_states()}


@router.get("")
async def read_file(path: str):
    p = _resolve(path)
    content = p.read_text()
    v = _validate(path, content)
    file_holes = [h for h in hole_states() if h["path"] == path]
    return {"path": path, "content": content, "validation": v, "holes": file_holes}


@router.post("")
async def write_file(body: CodeWrite):
    p = _resolve(body.path)
    v = _validate(body.path, body.content)
    if not v["valid"]:
        return {"path": body.path, "content": body.content, "validation": v, "holes": [h for h in hole_states() if h["path"] == body.path]}
    _write_clean(p, body.content)
    imp_err = agent_reload.reload_workshop_module(body.path)
    if imp_err:
        v = {**v, "import_error": imp_err}
    return {"path": body.path, "content": body.content, "validation": v, "holes": [h for h in hole_states() if h["path"] == body.path]}


@router.post("/reset")
async def reset_file(body: CodeReset):
    p = _resolve(body.path)
    starter = ROOT / "starter" / body.path
    if not starter.exists():
        raise HTTPException(404, f"starter copy not found for {body.path}")
    content = starter.read_text()
    _write_clean(p, content)
    imp_err = agent_reload.reload_workshop_module(body.path)
    v = _validate(body.path, content)
    if imp_err:
        v = {**v, "import_error": imp_err}
    return {"path": body.path, "content": content, "validation": v, "holes": [h for h in hole_states() if h["path"] == body.path]}


@router.post("/holes/fill")
async def fill_holes(body: HolesAction):
    touched: set[str] = set()
    filled: list[str] = []
    for name in body.names:
        if name not in HOLES:
            raise HTTPException(404, f"unknown hole {name}")
        rel, anchor, snippet = HOLES[name]
        p = ROOT / rel
        txt = p.read_text()
        if anchor in txt:
            _write_clean(p, txt.replace(anchor, snippet, 1))
            touched.add(rel)
            filled.append(name)
        elif snippet in txt:
            filled.append(name)
    for rel in touched:
        agent_reload.reload_workshop_module(rel)
    return {"filled": filled, "holes": hole_states()}


@router.post("/holes/reset")
async def reset_holes(body: HolesAction):
    touched: set[str] = set()
    carved: list[str] = []
    for name in body.names:
        if name not in HOLES:
            raise HTTPException(404, f"unknown hole {name}")
        rel, anchor, snippet = HOLES[name]
        p = ROOT / rel
        txt = p.read_text()
        if snippet in txt and anchor not in txt:
            _write_clean(p, txt.replace(snippet, anchor, 1))
            touched.add(rel)
            carved.append(name)
        elif anchor in txt:
            carved.append(name)
    for rel in touched:
        agent_reload.reload_workshop_module(rel)
    return {"carved": carved, "holes": hole_states()}
