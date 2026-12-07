"""adk web app for the `real_grounding` version: live Google Search in place of the sandbox store."""

from app.agent import build_agent

root_agent = build_agent("real_grounding")
