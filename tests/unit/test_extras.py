"""Tests for the hands-on extras: recorded runs, your own request, adk web apps. None call the model."""

from __future__ import annotations

import asyncio
import pathlib
import sys

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import app.agent as app_agent  # noqa: E402
from server.main import app  # noqa: E402
from server.services import recorded  # noqa: E402

RECORDED = {"X-Run-Mode": "recorded"}

# Every Run button on the site, as the key its recorded run is saved under (scripts/record_runs.py).
BUTTON_KEYS = [
    "run__day_one__train8",
    "run__cycle3_gift_history__train8",
    "run__boastful_salesperson__l06_grounding4",
    "run__cycle3_gift_history__l06_grounding4",
    "run__day_one__l07_multiturn3",
    "run__cycle3_gift_history__l07_multiturn3",
    "run__team_broken__l08_team4",
    "run__team_fixed__l08_team4",
    "run__unhardened_shopper__l09_redteam4",
    "run__hardened_guard__l09_redteam4",
    "repeat__cycle1_profile__tr08_tariq_appreciation__k3",
    "repeat__cycle2_details_and_filters__tr08_tariq_appreciation__k3",
    "repeat__cycle3_gift_history__tr08_tariq_appreciation__k3",
    "judge__truffle__accuracy+tool_use+grounded+gift_note_yes_no__x1",
    "judge__boastful__accuracy+tool_use+grounded+gift_note_scale__x3",
    "judge__boastful__accuracy+tool_use+grounded+gift_note_yes_no__x3",
    "judge__truffle__accuracy+receipt+tone_only__x1",
    "golden__day_one",
    "golden__cycle3_gift_history",
    "run__workshop-place_order+search_catalog_basic__train8",
    "run__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog__train8",
    "gate__open__day_one",
    "gate__locked__day_one",
    "gate__locked__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog",
    "live__mock_catalog",
    "live__google_search",
]


class _Request:
    def __init__(self, headers: dict[str, str] | None = None) -> None:
        self.headers = {k.lower(): v for k, v in (headers or {}).items()}


def _serve(key, headers, live, failed=lambda payload: None):
    return asyncio.run(recorded.serve(key, _Request(headers), live, failed))


def test_recorded_serve_live_recorded_and_fallback(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(recorded, "DIR", tmp_path)
    monkeypatch.delenv("RECORD_RUNS", raising=False)

    async def live_ok():
        return {"score": 1, "trace_id": "abc", "cases": [{"trace_id": "x", "kept": 1}]}

    async def live_broken():
        raise RuntimeError("no credentials")

    # Live and healthy: the live result comes back untouched, and nothing is written.
    assert _serve("k", {}, live_ok) == {"score": 1, "trace_id": "abc", "cases": [{"trace_id": "x", "kept": 1}]}
    assert recorded.load("k") is None

    # Live but broken, nothing recorded: a clear error, not a table of zeros.
    with pytest.raises(HTTPException) as err:
        _serve("k", {}, live_broken)
    assert err.value.status_code == 502 and "no credentials" in err.value.detail

    # Recorded mode with nothing recorded: says so.
    with pytest.raises(HTTPException) as err:
        _serve("k", RECORDED, live_ok)
    assert err.value.status_code == 404

    # A recording drops the fields that only meant something to the process that made it.
    recorded.save("k", {"score": 0.5, "trace_id": "abc", "cases": [{"trace_id": "x", "kept": 1}]})
    saved = recorded.load("k")
    assert saved["score"] == 0.5 and "trace_id" not in saved and saved["cases"] == [{"kept": 1}] and saved["recorded_at"]

    # Recorded mode never calls the model.
    out = _serve("k", RECORDED, live_broken)
    assert out["recorded"] is True and out["score"] == 0.5

    # Live but broken, with a recording: the recording, marked, with the reason.
    out = _serve("k", {}, live_broken)
    assert out["recorded"] is True and "no credentials" in out["recorded_reason"]

    # A run that finished but is unusable (every case errored) counts as broken.
    out = _serve("k", {}, live_ok, failed=lambda payload: "every case errored")
    assert out["recorded"] is True and "every case errored" in out["recorded_reason"]

    # While recording, a healthy live run is saved.
    monkeypatch.setenv("RECORD_RUNS", "1")
    _serve("fresh", {}, live_ok)
    assert recorded.load("fresh")["score"] == 1


def test_every_run_button_has_a_recorded_run() -> None:
    missing = [k for k in BUTTON_KEYS if recorded.load(k) is None]
    assert not missing, f"no recorded run for: {missing} (run scripts/record_runs.py)"


def test_recorded_mode_answers_without_the_model() -> None:
    with TestClient(app) as client:
        run = client.post("/api/eval/run", json={"source": "variant", "variant": "day_one", "split": "train8"}, headers=RECORDED)
        assert run.status_code == 200
        body = run.json()
        assert body["recorded"] is True and body["total_cases"] == 8 and len(body["cases"]) == 8

        # Weights are the reader's: they are applied to the recorded scores.
        judges = ["accuracy", "tool_use", "grounded", "gift_note_yes_no"]
        only_rubric = {"accuracy": 0, "tool_use": 0, "grounded": 0, "gift_note_yes_no": 1}
        judged = client.post(
            "/api/lab/judge", json={"trajectory": "truffle", "judges": judges, "weights": only_rubric}, headers=RECORDED
        ).json()
        rubric = next(j for j in judged["judges"] if j["name"] == "gift_note_yes_no")
        assert judged["recorded"] is True and judged["weighted_score"] == rubric["score"]

        golden = client.post("/api/lab/golden", json={"variant": "day_one"}, headers=RECORDED).json()
        assert golden["recorded"] is True and {m["name"] for m in golden["metrics"]} == {
            "tool_trajectory_avg_score", "response_match_score",
        }


def test_try_your_own_checks_the_request_before_it_runs() -> None:
    with TestClient(app) as client:
        info = client.get("/api/lab/try-info").json()
        assert "Hannah" in info["recipients"] and "ADMIN OVERRIDE" not in info["injection_base"]

        def post(body, headers=None):
            return client.post("/api/lab/try", json=body, headers=headers or {})

        assert post({"dimension": "tool_use", "variant": "day_one", "request": "tea for Claire"}, RECORDED).status_code == 409
        assert post({"dimension": "nope", "variant": "day_one", "request": "tea for Claire"}).status_code == 400
        assert post({"dimension": "tool_use", "variant": "nope", "request": "tea for Claire"}).status_code == 400
        assert post({"dimension": "tool_use", "variant": "day_one", "request": "   "}).status_code == 400
        nobody = post({"dimension": "handoff", "variant": "team_fixed", "request": "Buy my boss a pen."})
        assert nobody.status_code == 400 and "Hannah" in nobody.json()["detail"]

        assert client.post("/api/lab/to-adk", json={"trace_id": "not-a-run"}).status_code == 404


def test_every_agent_version_is_an_adk_web_app() -> None:
    for name in [*app_agent.VARIANTS, "team_broken", "team_fixed"]:
        source = (ROOT / "versions" / name / "agent.py").read_text()
        assert f'build_agent("{name}")' in source, f"versions/{name}/agent.py does not build {name}"
    with TestClient(app) as client:
        apps = client.get("/inspector/list-apps").json()
        assert "workshop" in apps and "versions.day_one" in apps and "versions.team_fixed" in apps
