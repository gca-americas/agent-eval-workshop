"""adk web app for the `chatty_overchecker` version: calls far more tools than it needs."""

from app.agent import build_agent

root_agent = build_agent("chatty_overchecker")
