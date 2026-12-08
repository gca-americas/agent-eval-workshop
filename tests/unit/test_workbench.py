"""Integration tests for Hearth & Ribbon Visual Workbench server (Phase 4)."""

from __future__ import annotations

import pathlib
import sys

from fastapi.testclient import TestClient

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from server.main import app  # noqa: E402


def test_workbench_world_and_inspector_routes() -> None:
    with TestClient(app) as client:
        home = client.get("/")
        assert home.status_code == 200
        assert "Hearth" in home.text

        ov = client.get("/api/world/overview")
        assert ov.status_code == 200
        data = ov.json()
        assert data["product_count"] == 200
        assert len(data["recipients"]) == 10
        assert len(data["train8"]) == 8
        assert len(data["holdout8"]) == 8
        assert data["phase2_climb"] is not None
        assert data["phase3_sidequests"] is not None
        assert data["prebaked"]["l13"] is not None
        assert data["prebaked"]["l14"] is not None

        cat = client.get("/api/world/catalog", params={"q": "desk gift"})
        assert cat.status_code == 200
        assert cat.json()["items"][0]["id"] == "hr-199"

        harv = client.post(
            "/api/world/harvest",
            json={"recipient": "Hannah", "theme": "chocolate", "budget": 30, "within_days": 4},
        )
        assert harv.status_code == 200
        assert harv.json()["case"]["lands_count"] > 0

        apps = client.get("/inspector/list-apps")
        assert apps.status_code == 200
        assert "workshop" in apps.json()


def test_workbench_code_api_syntax_guard_and_hole_roundtrip() -> None:
    with TestClient(app) as client:
        holes = client.get("/api/code/holes").json()["holes"]
        assert len(holes) == 9

        # Reject invalid Python without modifying file on disk
        orig = client.get("/api/code", params={"path": "workshop/kept_grader.py"}).json()["content"]
        bad = client.post(
            "/api/code",
            json={"path": "workshop/kept_grader.py", "content": "def broken(:\n  pass\n"},
        ).json()
        assert bad["validation"]["valid"] is False
        after_bad = client.get("/api/code", params={"path": "workshop/kept_grader.py"}).json()["content"]
        assert after_bad == orig

        # Reset & re-fill HOLE_L2_KEPT round-trips cleanly
        r1 = client.post("/api/code/holes/reset", json={"names": ["HOLE_L2_KEPT"]}).json()
        h1 = {h["name"]: h["state"] for h in r1["holes"]}
        assert h1["HOLE_L2_KEPT"] == "open"

        r2 = client.post("/api/code/holes/fill", json={"names": ["HOLE_L2_KEPT"]}).json()
        h2 = {h["name"]: h["state"] for h in r2["holes"]}
        assert h2["HOLE_L2_KEPT"] == "filled"

        # Put the hole back the way it was found (the learner's start state has it open), then compare.
        was_filled = next(h["state"] for h in holes if h["name"] == "HOLE_L2_KEPT") == "filled"
        if not was_filled:
            client.post("/api/code/holes/reset", json={"names": ["HOLE_L2_KEPT"]})
        final = client.get("/api/code", params={"path": "workshop/kept_grader.py"}).json()["content"]
        assert final == orig
