"""Verify the GiftStudio Cloud Run deploy bundle before shipping.

Ensures:
  1. giftstudio/ has NO top-level __init__.py or agent.py (so `adk web` never lists it).
  2. All required giftstudio/ source files exist.
  3. When giftstudio/_bundle/ is synced, giftshop/ and core data/ files match the repo.
"""
from __future__ import annotations

import hashlib
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / "giftstudio"
BUNDLE = APP / "_bundle"

REQUIRED_FILES = [
    "Dockerfile",
    "requirements.txt",
    "deploy.py",
    "server/__init__.py",
    "server/main.py",
    "server/shopper.py",
    "server/publish.py",
    "static/index.html",
]

BUNDLE_DATA = [
    "store.db",
    "products.json",
    "recipients.json",
    "gift_history.json",
]

BUNDLE_GIFTSHOP = [
    "__init__.py",
    "catalog.py",
    "tools.py",
    "world.py",
]


def _sha(p: pathlib.Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def verify(check_bundle: bool = True) -> list[str]:
    errors: list[str] = []
    for forbidden in ("__init__.py", "agent.py", "server/agent.py"):
        if (APP / forbidden).exists():
            errors.append(f"giftstudio/{forbidden} must NOT exist (it would pollute `adk web` app discovery)")
    for rel in REQUIRED_FILES:
        if not (APP / rel).is_file():
            errors.append(f"missing giftstudio/{rel}")
    if check_bundle and BUNDLE.exists():
        for rel in BUNDLE_DATA:
            src = ROOT / "data" / rel
            dst = BUNDLE / "data" / rel
            if not dst.is_file():
                errors.append(f"missing giftstudio/_bundle/data/{rel}")
            elif src.is_file() and _sha(src) != _sha(dst):
                errors.append(f"stale giftstudio/_bundle/data/{rel} (differs from data/{rel})")
        for rel in BUNDLE_GIFTSHOP:
            src = ROOT / "giftshop" / rel
            dst = BUNDLE / "giftshop" / rel
            if not dst.is_file():
                errors.append(f"missing giftstudio/_bundle/giftshop/{rel}")
            elif src.is_file() and _sha(src) != _sha(dst):
                errors.append(f"stale giftstudio/_bundle/giftshop/{rel} (differs from giftshop/{rel})")
    return errors


def main() -> int:
    errs = verify(check_bundle="--no-bundle" not in sys.argv)
    if errs:
        for e in errs:
            print(f"ERROR: {e}", file=sys.stderr)
        return 1
    print("✓ giftstudio/ verified cleanly (no adk web collision, bundle in sync)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
