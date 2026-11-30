"""Fill one hole (or all holes) in workshop/ from checks/holes.py for stuck learners.

Usage:
    python3 scripts/rescue.py HOLE_L12_CYCLE1_PROFILE
    python3 scripts/rescue.py --all
"""

from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from checks.holes import HOLES  # noqa: E402


def main() -> int:
    if len(sys.argv) < 2:
        print("Available holes:", ", ".join(HOLES.keys()))
        return 2
    targets = list(HOLES.keys()) if sys.argv[1] == "--all" else sys.argv[1:]
    for name in targets:
        if name not in HOLES:
            print(f"Unknown hole: {name}", file=sys.stderr)
            return 1
        rel, anchor, snippet = HOLES[name]
        p = ROOT / rel
        src = p.read_text()
        if snippet in src:
            print(f"  [already filled] {name} ({rel})")
        elif anchor in src:
            p.write_text(src.replace(anchor, snippet, 1))
            print(f"  [rescued]        {name} ({rel})")
        else:
            print(f"  [error]          {name}: neither anchor nor snippet found in {rel}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
