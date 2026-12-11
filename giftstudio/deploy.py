"""Deploy GiftStudio to Cloud Run with one command: `python giftstudio/deploy.py`.

Syncs giftshop/ and core data/ files into giftstudio/_bundle/, runs checks/verify_app.py,
ensures the default compute runtime account has required roles, runs `gcloud run deploy`,
and records live status + service URL in runs/deploy.json (guarded by runs/.deploy.lock).
"""
from __future__ import annotations

import argparse
import contextlib
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent        # giftstudio/
REPO = HERE.parent
RUNS = REPO / "runs"
LOCK = RUNS / ".deploy.lock"
RECORD = RUNS / "deploy.json"
BUNDLE = HERE / "_bundle"

PASS_THROUGH = [
    "GOOGLE_GENAI_USE_ENTERPRISE",
    "GOOGLE_CLOUD_PROJECT",
    "GOOGLE_CLOUD_LOCATION",
    "GIFTSHOP_MODEL",
    "VILLAGE_URL",
    "VILLAGE_EVENT",
    "VILLAGE_NAME",
    "VILLAGE_PROJECT",
]

BUNDLE_DATA = ("store.db", "products.json", "recipients.json", "gift_history.json")
BUNDLE_GIFTSHOP = ("__init__.py", "catalog.py", "tools.py", "world.py")


def dotenv() -> dict[str, str]:
    out: dict[str, str] = {}
    p = REPO / ".env"
    if p.exists():
        for line in p.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip().strip('"').strip("'")
    return out


def _pid_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def deploy_in_progress() -> bool:
    if not LOCK.exists():
        return False
    try:
        pid = int(LOCK.read_text().strip())
        if _pid_alive(pid):
            return True
    except (OSError, ValueError):
        pass
    try:
        LOCK.unlink()
    except OSError:
        pass
    return False


@contextlib.contextmanager
def deploy_lock():
    RUNS.mkdir(exist_ok=True)
    LOCK.write_text(str(os.getpid()))
    try:
        yield
    finally:
        try:
            LOCK.unlink()
        except OSError:
            pass


def record(**fields) -> dict:
    try:
        rec = json.loads(RECORD.read_text())
    except (OSError, ValueError):
        rec = {}
    if fields.get("status") and fields["status"] != rec.get("status"):
        rec = {k: v for k, v in rec.items() if k in ("service", "project", "region", "url", "at")}
    rec.update(fields)
    RUNS.mkdir(exist_ok=True)
    RECORD.write_text(json.dumps(rec, indent=2))
    return rec


def sync_bundle() -> None:
    """Copy giftshop/ and core data/ files into giftstudio/_bundle/ for Docker build."""
    gs_dst = BUNDLE / "giftshop"
    data_dst = BUNDLE / "data"
    gs_dst.mkdir(parents=True, exist_ok=True)
    data_dst.mkdir(parents=True, exist_ok=True)
    for name in BUNDLE_GIFTSHOP:
        shutil.copy2(REPO / "giftshop" / name, gs_dst / name)
    for name in BUNDLE_DATA:
        shutil.copy2(REPO / "data" / name, data_dst / name)


def ensure_runtime_account(project: str) -> str | None:
    sys.path.insert(0, str(REPO))
    from scripts.runtime_account import ensure_roles, held_roles, resolve

    sa = resolve(project)
    if sa:
        before = set(held_roles(project, sa))
        missing = ensure_roles(project, sa)
        if missing:
            print("  WARNING: deploy may fail with PERMISSION_DENIED until those roles are granted.")
        elif set(held_roles(project, sa)) - before:
            print("  IAM roles were just granted; waiting 60s for propagation…")
            try:
                time.sleep(60)
            except KeyboardInterrupt:
                print("  skipped IAM wait")
    return sa


def _deploy(args: argparse.Namespace, env: dict[str, str], project: str) -> int:
    record(
        status="deploying",
        by=args.by,
        started_at=time.time(),
        service=args.service,
        project=project,
        region=args.region,
        detail="",
    )
    print("── syncing giftshop/ and data/ into giftstudio/_bundle/ ──")
    sync_bundle()

    sys.path.insert(0, str(REPO))
    from checks.verify_app import verify

    errs = verify(check_bundle=True)
    if errs:
        msg = "; ".join(errs)
        print(f"Bundle verification failed: {msg}")
        record(status="failed", detail=msg, ended_at=time.time())
        return 1
    print("  ✓ bundle verified cleanly")

    vars_ = {
        "GOOGLE_GENAI_USE_ENTERPRISE": env.get("GOOGLE_GENAI_USE_ENTERPRISE", "true"),
        "GOOGLE_CLOUD_PROJECT": project,
        "GOOGLE_CLOUD_LOCATION": env.get("GOOGLE_CLOUD_LOCATION", "global"),
        "GIFTSHOP_MODEL": env.get("GIFTSHOP_MODEL", "gemini-3.5-flash-lite"),
        "VILLAGE_PROJECT": env.get("VILLAGE_PROJECT", project),
    }
    for k in PASS_THROUGH:
        if env.get(k):
            vars_[k] = env[k]
    vars_ = {k: v for k, v in vars_.items() if v}

    ensure_runtime_account(project)

    # Custom delimiter ^|^ prevents commas in display names from splitting env vars.
    env_arg = "^|^" + "|".join(f"{k}={v}" for k, v in vars_.items())
    cmd = [
        "gcloud", "run", "deploy", args.service,
        "--source", str(HERE),
        "--project", project,
        "--region", args.region,
        "--labels", "dev-tutorial-codelab=agent-evals-holiday-giftshop",
        "--allow-unauthenticated",
        "--memory", "1Gi",
        "--cpu", "1",
        "--timeout", "120",
        "--max-instances", "1",
        "--min-instances", "1",
        "--set-env-vars", env_arg,
        "--quiet",
    ]
    print(f"── deploying {args.service} to Cloud Run · project {project} · region {args.region} ──")
    print("  env: " + ", ".join(vars_.keys()))
    print("  Cloud Build is building the Python container (~1-2 min)…")
    t0 = time.time()
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
    url = ""
    tail: list[str] = []
    assert proc.stdout
    for line in proc.stdout:
        line = line.rstrip()
        if line:
            print("  " + line)
            tail.append(line)
            del tail[:-12]
        m = re.search(r"https://[\w.-]+\.run\.app", line)
        if m:
            url = m.group(0)
    code = proc.wait()
    if code != 0:
        detail = f"gcloud run deploy exited {code}"
        for l in reversed(tail):
            if "ERROR" in l or "PERMISSION_DENIED" in l or "failed" in l.lower():
                detail = l[:240]
                break
        record(status="failed", detail=detail, ended_at=time.time())
        print(f"Deploy failed: {detail}")
        return code

    if not url:
        out = subprocess.run(
            ["gcloud", "run", "services", "describe", args.service, "--project", project, "--region", args.region, "--format=value(status.url)"],
            capture_output=True, text=True,
        )
        url = out.stdout.strip()
    record(
        status="done",
        url=url,
        service=args.service,
        project=project,
        region=args.region,
        at=time.time(),
        ended_at=time.time(),
        by=args.by,
        seconds=round(time.time() - t0),
    )
    print(f"── deployed in {round(time.time() - t0)}s ──")
    print(f"SERVICE_URL={url}")
    return 0


def main() -> int:
    sys.stdout.reconfigure(line_buffering=True)
    ap = argparse.ArgumentParser(description="Deploy GiftStudio to Cloud Run")
    ap.add_argument("--project", default=None)
    ap.add_argument("--region", default=os.environ.get("CLOUD_RUN_REGION", "us-central1"))
    ap.add_argument("--service", default=os.environ.get("GIFTSTUDIO_SERVICE", "giftstudio"))
    ap.add_argument("--by", default="terminal", choices=("setup", "workbench", "terminal"))
    args = ap.parse_args()

    # Prefer .env (written by ./setup_codelab.sh) over stale Cloud Shell env vars; --project still wins below.
    env = {**{k: v for k, v in os.environ.items() if k in PASS_THROUGH}, **dotenv()}
    project = args.project or env.get("GOOGLE_CLOUD_PROJECT")
    if not project:
        out = subprocess.run(["gcloud", "config", "get-value", "project"], capture_output=True, text=True)
        cand = out.stdout.strip()
        if cand and cand != "(unset)":
            project = cand
    if not project:
        print("No GCP project configured. Set GOOGLE_CLOUD_PROJECT in .env or pass --project.")
        record(status="failed", detail="No GOOGLE_CLOUD_PROJECT configured.", ended_at=time.time())
        return 2

    if deploy_in_progress():
        print("A GiftStudio deploy is already running (see runs/deploy.log). Nothing started.")
        return 3
    with deploy_lock():
        return _deploy(args, env, project)


if __name__ == "__main__":
    sys.exit(main())
