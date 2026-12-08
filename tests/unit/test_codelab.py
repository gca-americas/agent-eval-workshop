"""Keeps codelab/instructions.lab.md in step with the repo.

Checks that every hands-on code block marked `<!-- code: HOLE_NAME -->` is byte-identical to the
edit in checks/holes.py, that every image and repo file the codelab names exists, and that the
carved starter agent still imports (a hole that comments out the wrong line breaks it).
"""

from __future__ import annotations

import importlib.util
import pathlib
import re

from checks.holes import HOLES

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
CODELAB = ROOT / "codelab" / "instructions.lab.md"

_MARKED_BLOCK = re.compile(r"<!-- code: (\w+) -->\n```\w*\n(.*?)\n```", re.S)
_IMAGE = re.compile(r"!\[[^\]]*\]\((img/[^)]+)\)")
_REPO_FILE = re.compile(r"`((?:app|workshop|tests|scripts|giftshop|team_workflow|data|checks)/[\w./-]+\.(?:py|yaml|json|sh))`")


def test_marked_code_blocks_match_the_hole_registry() -> None:
    blocks = _MARKED_BLOCK.findall(CODELAB.read_text())
    assert blocks, "the codelab has no `<!-- code: HOLE_NAME -->` blocks"
    for name, body in blocks:
        assert name in HOLES, f"{name} is not in checks/holes.py"
        assert body == HOLES[name][2], f"the codelab block for {name} differs from checks/holes.py"


def test_images_and_files_named_in_the_codelab_exist() -> None:
    text = CODELAB.read_text()
    for rel in _IMAGE.findall(text):
        assert (CODELAB.parent / rel).is_file(), f"missing image codelab/{rel}"
    made_while_running = {"data/production/ledger.json", "tests/eval/datasets/harvested.json"}  # written by page 6b
    for rel in sorted(set(_REPO_FILE.findall(text)) - made_while_running):
        assert (ROOT / rel).is_file(), f"the codelab names {rel}, which does not exist"


def test_carved_starter_agent_imports_with_two_tools() -> None:
    spec = importlib.util.spec_from_file_location("starter_workshop_agent", ROOT / "starter" / "workshop" / "agent.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    assert [tool.__name__ for tool in module.TOOLS] == ["place_order", "search_catalog_basic"]
