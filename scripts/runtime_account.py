"""Resolve or create the default compute service account for Cloud Run deploys
and grant the roles required for Cloud Build, Cloud Run, and Vertex AI Gemini.

Run:
    python scripts/runtime_account.py <project> [--check]
"""
from __future__ import annotations

import subprocess
import sys
import time

ROLES = (
    "roles/aiplatform.user",
    "roles/cloudbuild.builds.builder",
    "roles/storage.objectUser",
    "roles/artifactregistry.writer",
    "roles/logging.logWriter",
)


def _g(*args: str, timeout: int = 60) -> tuple[int, str]:
    try:
        r = subprocess.run(["gcloud", *args], capture_output=True, text=True, timeout=timeout)
    except (OSError, subprocess.TimeoutExpired) as e:
        return 1, str(e)
    return r.returncode, (r.stdout if r.returncode == 0 else r.stderr).strip()


def exists(project: str, sa: str) -> bool:
    return _g("iam", "service-accounts", "describe", sa, "--project", project, "--format=value(email)")[0] == 0


def resolve(project: str, create: bool = True, say=print) -> str | None:
    """Return the default compute service account, enabling Compute API if needed."""
    code, number = _g("projects", "describe", project, "--format=value(projectNumber)")
    if code != 0 or not number:
        say(f"  runtime account: cannot read project {project} ({number[:80]})")
        return None
    sa = f"{number}-compute@developer.gserviceaccount.com"
    if exists(project, sa):
        say(f"  runtime account: {sa}")
        return sa
    if not create:
        say(f"  runtime account: {sa} does not exist (Compute Engine API not yet enabled)")
        return None
    say(f"  runtime account: {sa} not found; enabling Compute Engine API to create it")
    code, _ = _g("services", "enable", "compute.googleapis.com", "--project", project, "-q", timeout=240)
    if code == 0:
        for _ in range(12):
            if exists(project, sa):
                say(f"  runtime account: {sa} (created)")
                return sa
            time.sleep(5)
    say(f"  runtime account: still missing {sa}")
    return None


def held_roles(project: str, sa: str) -> list[str]:
    code, out = _g(
        "projects", "get-iam-policy", project,
        "--flatten=bindings[].members",
        f"--filter=bindings.members:{sa}",
        "--format=value(bindings.role)",
    )
    return out.split() if code == 0 else []


def ensure_roles(project: str, sa: str, grant: bool = True, say=print) -> list[str]:
    """Grant missing roles idempotently; return any roles that could not be granted."""
    held = held_roles(project, sa)
    if "roles/editor" in held or "roles/owner" in held:
        say(f"  roles: {sa} holds {'editor' if 'roles/editor' in held else 'owner'} (all set)")
        return []
    missing = [r for r in ROLES if r not in held]
    if not missing:
        say(f"  roles: {sa} already has every required role")
        return []
    if not grant:
        say(f"  roles: {sa} lacks {' '.join(missing)}")
        return missing
    failed = []
    for role in missing:
        for _ in range(3):
            code, _ = _g(
                "projects", "add-iam-policy-binding", project,
                f"--member=serviceAccount:{sa}",
                f"--role={role}",
                "--condition=None",
                "-q",
            )
            if code == 0:
                break
            time.sleep(4)
        else:
            failed.append(role)
    if failed:
        say(f"  roles: could not grant {' '.join(failed)} to {sa}; run as project Owner:")
        for role in failed:
            say(f"    gcloud projects add-iam-policy-binding {project} --member=serviceAccount:{sa} --role={role}")
    granted = [r for r in missing if r not in failed]
    if granted:
        say(f"  roles: granted {' '.join(granted)} to {sa}")
    return failed


def main(argv: list[str]) -> int:
    if not argv or argv[0].startswith("-"):
        print(__doc__)
        return 2
    project = argv[0]
    check = "--check" in argv
    sa = resolve(project, create=not check)
    if not sa:
        return 1
    print(f"RUNTIME_SA={sa}")
    return 1 if ensure_roles(project, sa, grant=not check) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
