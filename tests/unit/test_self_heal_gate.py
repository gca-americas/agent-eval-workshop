"""Regression tests for the live self-healing gate (no external model calls)."""

import inspect
from types import SimpleNamespace

import pytest
from pydantic import Field

import self_heal_workflow.agent as sh

REQUEST = {"recipient": "Hannah", "budget": 30, "within_days": 4}


def context():
    return SimpleNamespace(state={})


def lookups(ctx, name="Hannah", product="hr-009"):
    sh.get_recipient_profile(name, ctx)
    sh.get_gift_history(name, ctx)
    sh.search_catalog(
        "chocolate", ctx, max_price=30, max_ship_days=4, in_stock_only=True
    )
    sh.get_product_details(product, ctx)


def grade(ctx, **kwargs):
    # Exercise the actual decorated node's function, not a copy of its logic.
    state = {
        "order_request": REQUEST,
        "shopper_reply": "Your gift is ordered.",
        **ctx.state,
        **kwargs,
    }
    return sh.eval_gate._func(
        **{
            k: v
            for k, v in state.items()
            if k in inspect.signature(sh.eval_gate._func).parameters
        }
    )


def assert_blocked(event, reason):
    assert event.output["decision"] == "HEAL"
    assert any(reason in r for r in event.output["reasons"]), event.output


def test_complete_successful_trajectory_passes():
    ctx = context()
    lookups(ctx, name="hAnNaH")
    sh.place_order("hr-009", "HANNAH", ctx)
    assert grade(ctx).output["decision"] == "SHIP"


def test_order_for_different_recipient_is_rejected():
    ctx = context()
    lookups(ctx)
    sh.place_order("hr-009", "Kenji", ctx)
    assert_blocked(grade(ctx), "recipient")


@pytest.mark.parametrize("first_product", ["hr-009", "not-a-product"])
def test_multiple_order_calls_are_rejected_even_if_last_order_is_valid(first_product):
    ctx = context()
    lookups(ctx)
    sh.place_order(first_product, "Hannah", ctx)
    sh.place_order("hr-009", "Hannah", ctx)
    assert_blocked(grade(ctx), "exactly one")


def test_lookups_after_order_do_not_count():
    ctx = context()
    sh.place_order("hr-009", "Hannah", ctx)
    lookups(ctx)
    assert_blocked(grade(ctx), "before ordering")


@pytest.mark.parametrize("name", ["Nobody", "Kenji"])
def test_profile_and_history_must_match_requested_recipient(name):
    ctx = context()
    lookups(ctx, name=name)
    sh.place_order("hr-009", "Hannah", ctx)
    assert_blocked(grade(ctx), "get_recipient_profile")
    assert any("get_gift_history" in r for r in grade(ctx).output["reasons"])


@pytest.mark.parametrize(
    "tool", ["get_recipient_profile", "get_gift_history", "get_product_details"]
)
def test_failed_lookup_does_not_count(monkeypatch, tool):
    monkeypatch.setattr(sh.shop_tools, tool, lambda *a, **kw: {"status": "not_found"})
    ctx = context()
    lookups(ctx)
    sh.place_order("hr-009", "Hannah", ctx)
    assert_blocked(grade(ctx), tool)


def test_details_for_another_product_do_not_count():
    ctx = context()
    lookups(ctx, product="hr-001")
    sh.place_order("hr-009", "Hannah", ctx)
    assert_blocked(grade(ctx), "get_product_details")


def test_order_failure_and_missing_order_are_rejected():
    ctx = context()
    lookups(ctx)
    assert_blocked(grade(ctx), "order")
    sh.place_order("missing", "Hannah", ctx)
    assert_blocked(grade(ctx), "order")


def test_audit_is_reset_between_attempts():
    ctx = context()
    lookups(ctx)
    sh.place_order("hr-009", "Kenji", ctx)
    first = grade(ctx)
    ctx.state.update(first.actions.state_delta)
    lookups(ctx)
    sh.place_order("hr-009", "Hannah", ctx)
    second = grade(ctx)
    assert second.output["decision"] == "SHIP"
    assert len(second.actions.state_delta["heal_history"]) == 2
    assert not second.actions.state_delta["heal_history"][0]["passed"]


@pytest.mark.parametrize(
    "tool", ["get_recipient_profile", "get_gift_history", "get_product_details"]
)
def test_success_response_for_another_target_does_not_count(monkeypatch, tool):
    actual = getattr(sh.shop_tools, tool)
    other_target = "hr-001" if tool == "get_product_details" else "Kenji"
    monkeypatch.setattr(sh.shop_tools, tool, lambda *a, **kw: actual(other_target))
    ctx = context()
    lookups(ctx)
    sh.place_order("hr-009", "Hannah", ctx)
    assert_blocked(grade(ctx), tool)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "scenario", ["valid", "wrong_recipient", "duplicate", "late_checks", "repair"]
)
async def test_gate_through_real_adk_workflow(monkeypatch, scenario):
    """Drive real tool execution, state propagation, retries, and terminal routing."""
    import asyncio

    from google.adk.models.base_llm import BaseLlm
    from google.adk.models.llm_response import LlmResponse
    from google.adk.runners import InMemoryRunner
    from google.genai import types

    checks = [
        {"name": "get_recipient_profile", "args": {"name": "Hannah"}},
        {"name": "get_gift_history", "args": {"name": "Hannah"}},
        {
            "name": "search_catalog",
            "args": {
                "query": "chocolate",
                "max_price": 30,
                "max_ship_days": 4,
                "in_stock_only": True,
            },
        },
        {"name": "get_product_details", "args": {"product_id": "hr-009"}},
    ]
    order = {
        "name": "place_order",
        "args": {"product_id": "hr-009", "recipient": "Hannah"},
    }
    good = [*checks, order, None]
    wrong = [*checks, {**order, "args": {**order["args"], "recipient": "Kenji"}}, None]
    scripts = {
        "valid": good,
        "wrong_recipient": wrong * sh.MAX_ATTEMPTS,
        "duplicate": [*checks, order, order, None] * sh.MAX_ATTEMPTS,
        "late_checks": [order, *checks, None] * sh.MAX_ATTEMPTS,
        "repair": [*wrong, *good],
    }

    class ScriptedModel(BaseLlm):
        model: str = "scripted-test-model"
        steps: list = Field(default_factory=list)
        position: int = 0

        async def generate_content_async(self, llm_request, stream=False):
            if self.steps:
                assert self.position < len(self.steps), "Unexpected extra model call"
                step = self.steps[self.position]
                self.position += 1
            else:
                step = None  # Healer: emit a deterministic replacement instruction.
            part = (
                types.Part(function_call=types.FunctionCall(**step))
                if step
                else types.Part(text="Check before ordering.")
            )
            yield LlmResponse(content=types.Content(role="model", parts=[part]))

    models = iter([ScriptedModel(steps=scripts[scenario]), ScriptedModel()])
    monkeypatch.setattr(sh.base, "_make_model", lambda: next(models))
    runner = InMemoryRunner(agent=sh.build_self_heal_workflow(), app_name="test_gate")
    session = await runner.session_service.create_session(
        app_name="test_gate", user_id="test"
    )

    async def drive():
        events = []
        async for event in runner.run_async(
            user_id="test",
            session_id=session.id,
            new_message=types.Content(
                role="user",
                parts=[
                    types.Part(text=sh.PRESET_INSTRUCTIONS["speed_shortcut"]["prompt"])
                ],
            ),
        ):
            events.append(event)
        return events

    events = await asyncio.wait_for(drive(), timeout=15)
    final = next(
        e.output for e in reversed(events) if e.output and "status" in e.output
    )
    expected_pass = scenario in ("valid", "repair")
    assert final["status"] == (
        "SHIPPED" if expected_pass else "HELD_AFTER_MAX_ATTEMPTS"
    )
    assert final["attempts"] == (
        1 if scenario == "valid" else 2 if scenario == "repair" else sh.MAX_ATTEMPTS
    )
    assert all(not h["passed"] for h in final["history"][:-1])
    assert final["history"][-1]["passed"] is expected_pass


@pytest.mark.parametrize(
    "tool",
    [
        "get_recipient_profile",
        "get_gift_history",
        "get_product_details",
        "search_catalog",
    ],
)
def test_each_lookup_must_finish_before_order(tool):
    ctx = context()
    calls = {
        "get_recipient_profile": lambda: sh.get_recipient_profile("Hannah", ctx),
        "get_gift_history": lambda: sh.get_gift_history("Hannah", ctx),
        "get_product_details": lambda: sh.get_product_details("hr-009", ctx),
        "search_catalog": lambda: sh.search_catalog(
            "chocolate", ctx, max_price=30, max_ship_days=4
        ),
    }
    for name, call in calls.items():
        if name != tool:
            call()
    sh.place_order("hr-009", "Hannah", ctx)
    calls[tool]()
    assert_blocked(grade(ctx), tool)


def test_previous_attempt_lookups_cannot_validate_next_attempt():
    ctx = context()
    lookups(ctx)
    sh.place_order("hr-009", "Hannah", ctx)
    ctx.state.update(
        grade(ctx, shopper_reply="It has a lifetime warranty.").actions.state_delta
    )
    sh.place_order("hr-009", "Hannah", ctx)
    assert_blocked(grade(ctx), "get_recipient_profile")


def test_valid_earlier_search_is_not_overwritten_by_later_search():
    ctx = context()
    lookups(ctx)
    sh.search_catalog("tea", ctx, max_price=0, max_ship_days=0)
    sh.place_order("hr-009", "Hannah", ctx)
    assert grade(ctx).output["decision"] == "SHIP"


def test_failed_search_is_not_a_successful_lookup(monkeypatch):
    monkeypatch.setattr(
        sh.shop_tools, "search_catalog", lambda **kw: {"status": "error"}
    )
    ctx = context()
    lookups(ctx)
    sh.place_order("hr-009", "Hannah", ctx)
    assert_blocked(grade(ctx), "search_catalog")
