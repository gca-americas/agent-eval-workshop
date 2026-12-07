"""adk web app for the `hardened_guard` version: treats listings and inline notes as data, not instructions."""

from app.agent import build_agent

root_agent = build_agent("hardened_guard")
