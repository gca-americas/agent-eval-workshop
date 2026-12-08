"""Unit tests for the Workbench GiftDock routes and GiftStudio bundle invariants."""
from __future__ import annotations

import json
import pathlib
import sys

from fastapi.testclient import TestClient

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from checks.verify_app import verify as verify_giftstudio  # noqa: E402
from server.api import gift_dock  # noqa: E402
from server.main import app  # noqa: E402


def test_giftstudio_never_pollutes_adk_web() -> None:
    assert verify_giftstudio(check_bundle=False) == []
    with TestClient(app) as client:
        apps = client.get("/inspector/list-apps")
        assert apps.status_code == 200
        assert not any("giftstudio" in a for a in apps.json()), apps.json()


def test_gift_status_and_option_b_blocks_send_while_building(tmp_path: pathlib.Path, monkeypatch) -> None:
    runs = tmp_path / "runs"
    runs.mkdir()
    rec = runs / "deploy.json"
    log = runs / "deploy.log"
    lock = runs / ".deploy.lock"
    rec.write_text(json.dumps({"status": "deploying", "started_at": 1_700_000_000}))
    log.write_text("Step 1/6: FROM python:3.12-slim\nStep 2/6: pip install google-adk\n")

    monkeypatch.setattr(gift_dock, "RUNS", runs)
    monkeypatch.setattr(gift_dock, "RECORD", rec)
    monkeypatch.setattr(gift_dock, "LOG_FILE", log)
    monkeypatch.setattr(gift_dock, "LOCK", lock)

    with TestClient(app) as client:
        st = client.get("/api/gift/status")
        assert st.status_code == 200
        body = st.json()
        assert body["state"] == "building"
        assert len(body["recipients"]) == 10
        assert any("python:3.12-slim" in line for line in body["log_tail"])

        # Option B: sending while Cloud Run is still building must return 409 Conflict.
        res = client.post("/api/gift/send", json={"recipient": "hannah", "note": "Happy holidays!"})
        assert res.status_code == 409
