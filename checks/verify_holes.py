"""Author-side proof for the Workbench hole registry (identical contract to VibeStudio):
  1. every hole's anchor OR snippet is present where checks/holes.py says;
  2. carving then filling reproduces the filled file byte-for-byte;
  3. starter/<file> equals the carved file.

Run:
    python3 checks/verify_holes.py
"""

from __future__ import annotations

import pathlib
import sys
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from checks.holes import HOLES, LABEL, PAGE, SHIP_HOLES  # noqa: E402
from scripts.carve import carve_text, fill_text  # noqa: E402


def main() -> int:
    fails: list[str] = []
    by_file: dict[str, list[tuple[str, str, str]]] = defaultdict(list)
    for name, (rel, anchor, snippet) in HOLES.items():
        by_file[rel].append((name, anchor, snippet))

    for rel, items in sorted(by_file.items()):
        live = (ROOT / rel).read_text()
        for name, anchor, snippet in items:
            if snippet in anchor or anchor in snippet:
                print(f"  ✗ {name}: the TODO text and the answer overlap, so fill and reset cannot tell them apart")
                fails.append(name)
            if anchor not in live and snippet not in live:
                print(f"  ✗ {name}: neither snippet nor anchor found in {rel}")
                fails.append(name)
        full = fill_text(rel, live)
        if fill_text(rel, carve_text(rel, full)) != full:
            print(f"  ✗ {rel}: carve then fill does not reproduce the filled file")
            fails.append(rel)
        starter = ROOT / "starter" / rel
        if not starter.exists():
            print(f"  ✗ {rel}: missing starter/{rel} (run python3 scripts/carve.py)")
            fails.append(rel)
        elif starter.read_text() != carve_text(rel, full):
            print(f"  ✗ starter/{rel} differs from carved file (rerun python3 scripts/carve.py)")
            fails.append(rel)
        else:
            names = " + ".join(n for n, _, _ in items)
            print(f"  ✓ {rel}: {names} round-trip; starter/ matches")

    for name in SHIP_HOLES:
        if name not in PAGE or name not in LABEL:
            print(f"  ✗ {name}: missing PAGE or LABEL metadata in checks/holes.py")
            fails.append(name)

    if fails:
        print(f"HOLES VERIFY FAILED ({len(fails)}): {fails}")
        return 1
    print(f"HOLES VERIFY PASSED: all {len(HOLES)} holes round-trip byte-for-byte; starter/ in sync")
    return 0


if __name__ == "__main__":
    sys.exit(main())
