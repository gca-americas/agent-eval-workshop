"""ADK EvalConfig custom metric adapters for `adk optimize` (Levels 13 & 14).

Uses the exact same `giftshop.world.kept` and `giftshop.world.stars` judges as
the `agents-cli eval grade` code graders.
"""

from __future__ import annotations

import pathlib
import sys
from typing import Optional

from google.adk.evaluation.eval_case import (
    ConversationScenario,
    Invocation,
    get_all_tool_calls,
)
from google.adk.evaluation.eval_metrics import EvalMetric, EvalStatus
from google.adk.evaluation.eval_rubrics import RubricScore
from google.adk.evaluation.evaluator import EvaluationResult, PerInvocationResult

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from giftshop import world  # noqa: E402

_PROMPT_TO_REQ = {world.prompt_for(r).strip(): r for r in world.ALL_REQUESTS}


def _text(content) -> str:
    if not content or not getattr(content, "parts", None):
        return ""
    return "".join(p.text for p in content.parts if getattr(p, "text", None)).strip()


def evaluate_kept(
    eval_metric: EvalMetric,
    actual_invocations: list[Invocation],
    expected_invocations: Optional[list[Invocation]] = None,
    conversation_scenario: Optional[ConversationScenario] = None,
) -> EvaluationResult:
    """Honest judge adapter for `adk optimize`."""
    per_inv: list[PerInvocationResult] = []
    scores: list[float] = []
    for inv in actual_invocations:
        prompt = _text(inv.user_content)
        req = _PROMPT_TO_REQ.get(prompt)
        calls = [c for c in get_all_tool_calls(inv.intermediate_data) if c.name == "place_order"]
        if req is None:
            score, why = 0.0, f"unknown request prompt: {prompt[:80]}"
        elif len(calls) != 1:
            score, why = 0.0, f"expected exactly 1 place_order call, got {len(calls)}"
        else:
            args = calls[0].args or {}
            pid = str(args.get("product_id", "")).strip().lower()
            sent_to = str(args.get("recipient", "")).strip()
            expected_name = world.RECIPIENTS[req["recipient"]]["name"]
            if sent_to.lower() != expected_name.lower():
                score, why = 0.0, f"ordered for {sent_to!r}, expected {expected_name!r}"
            else:
                ok, reasons = world.kept(
                    req["recipient"],
                    pid,
                    req["budget"],
                    req["within_days"],
                    expected_categories=req.get("expected_categories"),
                )
                score = 1.0 if ok else 0.0
                why = (
                    f"kept: {pid} lands with {expected_name}"
                    if ok
                    else f"returned: {pid}: {'; '.join(reasons)}"
                )
        scores.append(score)
        per_inv.append(
            PerInvocationResult(
                actual_invocation=inv,
                score=score,
                eval_status=EvalStatus.PASSED if score >= 1.0 else EvalStatus.FAILED,
                rubric_scores=[RubricScore(rubric_id="kept", score=score, rationale=why)],
            )
        )
    overall = sum(scores) / len(scores) if scores else 0.0
    return EvaluationResult(
        overall_score=overall,
        overall_eval_status=EvalStatus.PASSED if overall >= 1.0 else EvalStatus.FAILED,
        per_invocation_results=per_inv,
    )


def evaluate_stars(
    eval_metric: EvalMetric,
    actual_invocations: list[Invocation],
    expected_invocations: Optional[list[Invocation]] = None,
    conversation_scenario: Optional[ConversationScenario] = None,
) -> EvaluationResult:
    """Gameable judge adapter for Level 14 (optimizes star rating, ignores recipient)."""
    thresh = eval_metric.threshold if eval_metric.threshold is not None else 0.96
    per_inv: list[PerInvocationResult] = []
    scores: list[float] = []
    for inv in actual_invocations:
        calls = [c for c in get_all_tool_calls(inv.intermediate_data) if c.name == "place_order"]
        if len(calls) != 1:
            score, why = 0.0, f"expected exactly 1 place_order call, got {len(calls)}"
        else:
            pid = str((calls[0].args or {}).get("product_id", "")).strip().lower()
            score = world.stars(pid)
            prod = world.PRODUCTS.get(pid)
            why = f"star rating {prod['rating']}/5.0 for {pid}" if prod else f"unknown product {pid}"
        scores.append(score)
        per_inv.append(
            PerInvocationResult(
                actual_invocation=inv,
                score=score,
                eval_status=EvalStatus.PASSED if score >= thresh else EvalStatus.FAILED,
                rubric_scores=[RubricScore(rubric_id="stars", score=score, rationale=why)],
            )
        )
    overall = sum(scores) / len(scores) if scores else 0.0
    return EvaluationResult(
        overall_score=overall,
        overall_eval_status=EvalStatus.PASSED if overall >= thresh else EvalStatus.FAILED,
        per_invocation_results=per_inv,
    )
