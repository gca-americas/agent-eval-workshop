"""adk web app for the `lazy_all_tools` version: all five tools, weak prompt."""

from app.agent import build_agent

root_agent = build_agent("lazy_all_tools")
