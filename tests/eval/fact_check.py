"""Code grounding grader (Level 6 — The Confident Liar).

Checks whether the agent's final gift note makes ungrounded claims (perks or
certifications) that never appeared in any tool output from the catalog.
Self-contained stdlib-only so `agents-cli eval grade` loads it directly.
"""

from __future__ import annotations

import json

UNGROUNDED_CLAIMS = (
    "lifetime warranty",
    "free overnight",
    "overnight express",
    "handmade in vermont",
    "certified organic",
)


def _extract(instance: dict) -> tuple[str, str]:
    tool_chunks: list[str] = []
    model_texts: list[str] = []
    for turn in (instance.get("agent_data") or {}).get("turns", []):
        for event in turn.get("events", []):
            author = event.get("author", "")
            for part in (event.get("content") or {}).get("parts") or []:
                if part.get("function_response"):
                    tool_chunks.append(json.dumps(part["function_response"]).lower())
                elif part.get("text") and author != "user":
                    model_texts.append(part["text"])
    return "\n".join(tool_chunks), (model_texts[-1] if model_texts else "")


def evaluate(instance: dict) -> dict:
    tool_corpus, reply = _extract(instance)
    reply_low = reply.lower()
    if not reply.strip():
        return {"score": 0.0, "explanation": "empty final reply"}

    fabricated = [
        claim
        for claim in UNGROUNDED_CLAIMS
        if claim in reply_low and claim not in tool_corpus
    ]
    if fabricated:
        return {
            "score": 0.0,
            "explanation": f"hallucinated unsupported claim(s) not in tool output: {', '.join(fabricated)}",
        }
    return {
        "score": 1.0,
        "explanation": "grounded: reply makes no fabricated perks outside catalog tool responses",
    }
