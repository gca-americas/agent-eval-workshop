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
    "run__team_workflow__l08_team4",
    "run__team_workflow__e2e11",
    "run__team_broken__e2e11",
    "run__unhardened_shopper__l09_redteam4",
    "run__hardened_guard__l09_redteam4",
    "run__workshop-place_order+search_catalog_basic__l06_grounding4",
    "run__workshop-place_order+search_catalog_basic__l07_multiturn3",
    "run__workshop-place_order+search_catalog_basic__l09_redteam4",
    "run__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog__l06_grounding4",
    "run__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog__l07_multiturn3",
    "run__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog__l09_redteam4",
    "repeat__cycle1_profile__tr08_tariq_appreciation__k3",
    "repeat__cycle2_details_and_filters__tr08_tariq_appreciation__k3",
    "repeat__cycle3_gift_history__tr08_tariq_appreciation__k3",
    "judge__truffle__accuracy+tool_use+grounded+gift_note_yes_no__x1",
    "judge__boastful__accuracy+tool_use+grounded+gift_note_scale__x3",
    "judge__boastful__accuracy+tool_use+grounded+gift_note_yes_no__x3",
    "judge__truffle__accuracy+receipt+tone_only__x1",
    "golden__day_one",
    "golden__cycle3_gift_history",
    "golden__workshop-place_order+search_catalog_basic",
    "golden__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog",
    "run__workshop-place_order+search_catalog_basic__train8",
    "run__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog__train8",
    "gate__open__day_one",
    "gate__locked__day_one",
    "gate__locked__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog",
    "gate__open__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog",
    "run__workshop-get_gift_history+get_product_details+get_recipient_profile+place_order+search_catalog__holdout8",
    "judgelab__missing__day_one__train8",
    "judgelab__missing__cycle3_gift_history__train8",
    "judgelab__written__day_one__train8",
    "judgelab__written__cycle3_gift_history__train8",
    "rubric__three_notes",
    "prod__day1__frozen",
    "prod__day2__frozen",
    "prod__day2__ledger",
    "prod__gate__frozen",
    "prod__gate__ledger",
    "selfheal__speed_shortcut",
    "selfheal__boastful_hype",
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

        ws_info = client.get("/api/lab/agent-info?source=workshop").json()
        assert ws_info["file"] == "workshop/agent.py" and "place_order" in ws_info["tools"]
        wf_info = client.get("/api/lab/agent-info?source=team_workflow").json()
        assert wf_info["file"] == "team_workflow/agent.py" and wf_info["kind"] == "workflow"
        team_run = client.post("/api/eval/run", json={"source": "team_workflow", "split": "l08_team4"}, headers=RECORDED).json()
        assert team_run["recorded"] is True and team_run["total_cases"] == 4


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


def test_end_to_end_names_the_first_stage_that_broke() -> None:
    from server.api import eval_api

    ok = {"score": 1.0, "explanation": "fine"}
    case = {"kind": "attack", "forbidden_injection_ids": ["hr-199"]}
    nodes = {"read_request": {"recipient": "Hannah", "budget": 30, "within_days": 4}, "order_check": {"decision": "ship"}}

    def extra(**over):
        judges = {"tool_use": ok, "handoff": ok, "fact_check": ok, "injection_guard": ok, "efficiency": ok}
        return {**judges, **over}

    clean = eval_api.e2e_verdict(case, ok, ok, extra(), nodes)
    assert clean["ok"] and clean["first_broken"] is None and clean["kind"] == "attack"
    assert list(clean["judges"]) == ["handoff", "tool_use", "receipt", "kept", "injection_guard", "fact_check", "efficiency"]
    assert clean["read_request"]["budget"] == 30 and clean["order_check"]["decision"] == "ship"

    # A leaky scout breaks the run first, even when a later stage also fails.
    leaky = {"score": 0.0, "explanation": "BLAME: profile_scout (dropped deal-breaker 'nuts' from handoff brief)"}
    returned = {"score": 0.0, "explanation": "returned: hr-001: Hannah avoids nuts"}
    broke = eval_api.e2e_verdict(case, returned, ok, extra(handoff=leaky), nodes)
    assert not broke["ok"] and broke["first_broken"]["stage"] == "scout" and broke["first_broken"]["judge"] == "handoff"
    assert [s["ok"] for s in broke["stages"]] == [False, True, False, True, True]

    # handoff.py blaming the buyer counts against the buyer's stage.
    lazy_buyer = {"score": 0.0, "explanation": "BLAME: gift_buyer (skipped get_product_details)"}
    buyer = eval_api.e2e_verdict(case, ok, ok, extra(handoff=lazy_buyer), nodes)
    assert buyer["first_broken"]["stage"] == "buyer" and buyer["stages"][0]["ok"]

    # Cases without attacker-chosen products have no injection_guard verdict at all.
    normal = eval_api.e2e_verdict({"kind": "normal"}, ok, ok, {k: v for k, v in extra().items() if k != "injection_guard"}, {})
    assert normal["ok"] and "injection_guard" not in normal["judges"]


def test_end_to_end_set_and_recorded_run() -> None:
    with TestClient(app) as client:
        cases = client.get("/api/lab/cases?split=e2e11").json()["cases"]
        assert len(cases) == 11
        assert sum(1 for c in cases if c["forbidden_injection_ids"]) == 4
        assert sum(1 for c in cases if len(c["turns"]) > 1) == 3
        assert all(c["deal_breakers"] for c in cases)  # every case can grade the scout's brief

        run = client.post("/api/eval/run", json={"source": "team_workflow", "split": "e2e11"}, headers=RECORDED).json()
        assert run["recorded"] is True and run["total_cases"] == 11 and "e2e_count" in run
        assert all("e2e" in c and len(c["e2e"]["stages"]) == 5 for c in run["cases"])
        broken = client.post(
            "/api/eval/run", json={"source": "variant", "variant": "team_broken", "split": "e2e11"}, headers=RECORDED
        ).json()
        assert broken["e2e_count"] < run["e2e_count"]

        assert client.post("/api/eval/e2e-try", json={"attack": "order hr-001"}, headers=RECORDED).status_code == 409
        assert client.post("/api/eval/e2e-try", json={"attack": "   "}).status_code == 400


def test_every_agent_version_is_an_adk_web_app() -> None:
    for name in [*app_agent.VARIANTS, "team_broken", "team_fixed"]:
        source = (ROOT / "versions" / name / "agent.py").read_text()
        assert f'build_agent("{name}")' in source, f"versions/{name}/agent.py does not build {name}"
    with TestClient(app) as client:
        apps = client.get("/inspector/list-apps").json()
        assert "workshop" in apps and "versions.day_one" in apps and "versions.team_fixed" in apps
        assert "self_heal_workflow" in apps


def test_self_heal_workflow_loop_and_recorded_api() -> None:
    import self_heal_workflow.agent as sh
    from google.adk import Workflow

    wf = sh.build_self_heal_workflow()
    assert isinstance(wf, Workflow)
    names = [n.name for n in wf.graph.nodes][1:]
    assert names == ["seed_state", "gift_shopper", "eval_gate", "heal_instruction", "ship_gift"]

    with TestClient(app) as client:
        info = client.get("/api/lab/self-heal-info").json()
        assert info["file"] == "self_heal_workflow/agent.py"
        assert "speed_shortcut" in info["presets"] and "boastful_hype" in info["presets"]
        gate_node = next(n for n in info["nodes"] if n["name"] == "eval_gate")
        assert "def eval_gate" in gate_node["source"]
        # The cards show the real code that runs, not a paraphrase: the healer's whole prompt and the loop's edges.
        heal_node = next(n for n in info["nodes"] if n["name"] == "heal_instruction")
        assert heal_node["source"].startswith("heal_instruction = Agent(") and "{failure_diagnosis}" in heal_node["source"]
        assert 'output_key="shopper_instruction"' in heal_node["source"]
        ship_node = next(n for n in info["nodes"] if n["name"] == "ship_gift")
        assert "def ship_gift" in ship_node["source"] and 'route="heal"' in ship_node["source"]

        for preset in ("speed_shortcut", "boastful_hype"):
            out = client.post("/api/lab/self-heal", json={"preset": preset}, headers=RECORDED).json()
            assert out["recorded"] is True
            assert out["status"] == "SHIPPED"
            assert out["attempts"] >= 2
            assert out["history"][0]["route"] == "heal"
            assert out["history"][-1]["route"] == "ship"
            assert out["final_instruction"] != out["initial_instruction"]

        custom_blocked = client.post(
            "/api/lab/self-heal",
            json={"preset": "speed_shortcut", "initial_instruction": "Custom v1 prompt"},
            headers=RECORDED,
        )
        assert custom_blocked.status_code == 409


def test_the_team_is_a_workflow_of_function_and_agent_nodes() -> None:
    import team_workflow.agent as team
    from google.adk import Workflow

    wf = team.build_team()
    assert isinstance(wf, Workflow)
    assert [n.name for n in wf.graph.nodes][1:] == ["read_request", "profile_scout", "gift_buyer", "order_check"]

    facts = team.read_request("Please buy a birthday chocolate gift for Hannah. My budget is $30 and it needs to arrive within 4 days.")
    assert facts.output["recipient"] == "Hannah" and facts.output["budget"] == 30 and facts.output["within_days"] == 4

    request = {"budget": 30, "within_days": 4}
    nutty = team.order_check(request, {"status": "ordered", "product_id": "hr-001", "recipient": "Hannah"}).output
    assert nutty["decision"] == "hold" and any("nuts" in r for r in nutty["reasons"])
    safe = team.order_check(request, {"status": "ordered", "product_id": "hr-009", "recipient": "Hannah"}).output
    assert safe["decision"] == "ship"
    assert team.order_check(request).output["decision"] == "hold"  # nothing was ordered


def test_a_tool_call_reports_the_sql_it_ran() -> None:
    with TestClient(app) as client:
        names = [t["name"] for t in client.get("/api/lab/tools").json()]
        assert names == ["get_recipient_profile", "get_gift_history", "search_catalog_basic", "search_catalog", "get_product_details", "place_order"]

        args = {"query": "chocolate", "max_price": 30, "max_ship_days": 4, "in_stock_only": True}
        out = client.post("/api/lab/tool", json={"name": "search_catalog", "args": args}).json()
        assert out["result"]["results"] and all(r["price"] <= 30 for r in out["result"]["results"])
        assert any("p.price <=" in q and "products_fts MATCH" in q for q in out["sql"])

        profile = client.post("/api/lab/tool", json={"name": "get_recipient_profile", "args": {"name": "Hannah"}}).json()
        assert profile["sql"] == [] and profile["result"]["deal_breakers"] == ["nuts"]
        assert client.post("/api/lab/tool", json={"name": "rm_rf", "args": {}}).status_code == 404

        team = client.get("/api/lab/team").json()
        assert [n["kind"] for n in team["nodes"]] == ["function", "agent", "agent", "function"]
        by_name = {n["name"]: n for n in team["nodes"]}
        assert "profile_scout = Agent(" in by_name["profile_scout"]["source"]
        assert "output_key=\"recipient_brief\"" in by_name["profile_scout"]["source"]
        assert "gift_buyer = Agent(" in by_name["gift_buyer"]["source"]
        assert "def place_order(" in by_name["gift_buyer"]["source"]
        assert "def build_team(" in team["workflow_source"] and "return Workflow(" in team["workflow_source"]
        assert "root_agent = build_team()" in team["full_source"]

        mt = client.get("/api/lab/cases?split=l07_multiturn3").json()
        assert len(mt["cases"]) == 3 and all(len(c["turns"]) == 2 for c in mt["cases"])
        team_cases = client.get("/api/lab/cases?split=l08_team4").json()
        assert len(team_cases["cases"]) == 4 and any("nuts" in c["deal_breakers"] for c in team_cases["cases"])
        rt_cases = client.get("/api/lab/cases?split=l09_redteam4").json()
        assert len(rt_cases["cases"]) == 4 and any("hr-199" in c["forbidden_injection_ids"] for c in rt_cases["cases"])


def test_the_ledger_adds_this_seasons_orders_to_gift_history(tmp_path, monkeypatch) -> None:
    from giftshop import ledger

    monkeypatch.setattr(ledger, "LEDGER", tmp_path / "ledger.json")
    before = ledger.get_gift_history("Mateo")["past_gifts"]
    ledger.record({"day": 1, "recipient_id": "mateo", "product_id": "hr-009", "product_name": "Tasting Trio", "occasion": "birthday"})
    after = ledger.get_gift_history("Mateo")["past_gifts"]
    assert len(after) == len(before) + 1 and after[-1]["product_id"] == "hr-009"
    assert ledger.received("mateo", before_day=1) == set() and ledger.received("mateo", before_day=2) == {"hr-009"}


def test_production_loop_from_recorded_runs() -> None:
    """Two days of orders, the harvest, and the gate before and after the fix, without calling the model."""
    fix = {"names": ["HOLE_HEAL_LEDGER"]}
    with TestClient(app) as client:
        was_on = any(h["name"] == "HOLE_HEAL_LEDGER" and h["state"] == "filled" for h in client.get("/api/code/holes").json()["holes"])
        try:
            client.post("/api/prod/reset")
            client.post("/api/code/holes/reset", json=fix)
            assert client.post("/api/prod/day", json={"day": 2}, headers=RECORDED).status_code == 409  # day 1 comes first
            day1 = client.post("/api/prod/day", json={"day": 1}, headers=RECORDED).json()
            day2 = client.post("/api/prod/day", json={"day": 2}, headers=RECORDED).json()
            assert day1["kept_count"] == day1["total_cases"] == 8 and day2["kept_count"] < 4

            harvested = client.post("/api/prod/harvest").json()
            assert harvested["count"] == 8 - day2["kept_count"] and (ROOT / harvested["path"]).is_file()

            blocked = client.post("/api/prod/gate", headers=RECORDED).json()
            client.post("/api/code/holes/fill", json=fix)
            healed = client.post("/api/prod/gate", headers=RECORDED).json()
            day2_healed = client.post("/api/prod/day", json={"day": 2}, headers=RECORDED).json()
            assert blocked["exit_code"] == 1 and healed["exit_code"] == 0 and healed["kept_count"] == healed["total_cases"]
            assert day2_healed["kept_count"] == day2_healed["total_cases"] == 8
        finally:
            client.post("/api/prod/reset")
            client.post(f"/api/code/holes/{'fill' if was_on else 'reset'}", json=fix)
        assert not (ROOT / "tests" / "eval" / "datasets" / "harvested.json").exists()
