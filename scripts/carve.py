"""Carve the filled workshop/ tree into starter/workshop/ using checks/holes.py.

Usage:
    python3 scripts/carve.py           # writes starter/ from filled workshop/
    python3 scripts/carve.py --live    # also carves workshop/ in place (learner start state)
"""

from __future__ import annotations

import pathlib
import sys
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from checks.holes import HOLES, SHIP_HOLES  # noqa: E402


def carve_text(rel: str, src: str) -> str:
    for name, (r, anchor, snippet) in HOLES.items():
        if r != rel:
            continue
        if name in SHIP_HOLES:
            src = src.replace(snippet, anchor, 1)
        else:
            src = src.replace(anchor, snippet, 1)
    return src


def fill_text(rel: str, src: str) -> str:
    for _, (r, anchor, snippet) in HOLES.items():
        if r == rel:
            src = src.replace(anchor, snippet, 1)
    return src


def main() -> int:
    live = "--live" in sys.argv
    by_file: dict[str, list[str]] = defaultdict(list)
    for name, (rel, _, _) in HOLES.items():
        by_file[rel].append(name)

    for rel, names in sorted(by_file.items()):
        p = ROOT / rel
        full = fill_text(rel, p.read_text())
        carved = carve_text(rel, full)
        dst = ROOT / "starter" / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(carved)
        if live:
            p.write_text(carved)
        print(f"  carved {rel} ({', '.join(names)}) -> starter/{rel}")

    # Copy workshop/__init__.py into starter/workshop/__init__.py
    init_src = ROOT / "workshop" / "__init__.py"
    if init_src.exists():
        init_dst = ROOT / "starter" / "workshop" / "__init__.py"
        init_dst.parent.mkdir(parents=True, exist_ok=True)
        init_dst.write_text(init_src.read_text())
    return 0


if __name__ == "__main__":
    sys.exit(main())
