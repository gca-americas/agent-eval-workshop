#!/usr/bin/env bash
# EvalStudio (AI Agent Evals — Holiday Giftshop) — one-shot setup for the codelab.
# Safe to re-run: keeps previous answers and never overwrites your workshop/ edits.
#
# Run ./setup_project.sh FIRST: this script reads the project it recorded in
# ~/project_id.txt (or detects an active billed gdp-event-* workshop project).
#
# What this script does:
#   1. Installs uv (if missing) and syncs Python dependencies into .venv (with PyPI fallback)
#   2. Resolves your Google Cloud project, enables & verifies required APIs, and checks runtime roles
#   3. Asks two questions (event code & display name), writes .env (preserving extra vars)
#   4. Makes one live Gemini call to verify Vertex AI access before any session starts
#   5. Runs ./verify.sh and carves workshop/ to day one on first run only
#   6. Builds the Workbench UI and starts EvalStudio in the background on port 4700
#   7. Starts the background Cloud Run deploy of giftstudio/ (~1-2 min)
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail
cd "$(dirname "$0")"

case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) PATH="$HOME/.local/bin:$PATH"; export PATH ;;
esac

PORT="${PORT:-4700}"
DEFAULT_VILLAGE_URL="${VILLAGE_URL:-https://ribbon-village-680476413759.us-central1.run.app}"
DEFAULT_MODEL="${GIFTSHOP_MODEL:-gemini-3.5-flash-lite}"

say()  { printf '\n\033[1m%s\033[0m\n' "$1"; }
tick() { printf '  ✓ %s\n' "$1"; }
info() { printf '  · %s\n' "$1"; }
warn() { printf '  ! %s\n' "$1" >&2; }
die() {
    printf '\n\033[1m✗ %s\033[0m\n\n' "$1" >&2
    shift
    for line in "$@"; do printf '%s\n' "$line" >&2; done
    printf '\n' >&2
    exit 1
}

say "EvalStudio · setup"

# ── 1 · python env + deps (auto-install uv if missing in Cloud Shell) ────────
say "1 · Python & Node toolchain"
UV_WAS_INSTALLED=0
if ! command -v uv >/dev/null 2>&1; then
    info "uv not found — installing it from astral.sh"
    curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null 2>&1 || die \
        "Could not install uv." \
        "Install it by hand, then re-run ./setup_codelab.sh:" \
        "  curl -LsSf https://astral.sh/uv/install.sh | sh" \
        "  source ~/.local/bin/env"
    if [ -f "$HOME/.local/bin/env" ]; then
        set +u
        # shellcheck disable=SC1091
        . "$HOME/.local/bin/env"
        set -u
    fi
    export PATH="$HOME/.local/bin:$PATH"
    UV_WAS_INSTALLED=1
fi
command -v uv >/dev/null 2>&1 || die \
    "uv installed but is not on PATH." \
    "Put it there, then re-run ./setup_codelab.sh:" \
    "  source ~/.local/bin/env"
tick "uv $(uv --version 2>/dev/null | awk '{print $2}')"

# Fallback to public PyPI when a corporate/Cloud Shell index proxy refuses downloads.
uv_sync() {
    if uv sync "$@"; then return 0; fi
    info "configured package index did not answer; retrying directly against PyPI"
    env -u UV_INDEX_URL -u UV_EXTRA_INDEX_URL -u UV_INDEX -u PIP_INDEX_URL -u PIP_EXTRA_INDEX_URL \
        UV_DEFAULT_INDEX=https://pypi.org/simple uv sync "$@"
}
uv_sync --dev --extra eval
[ -x .venv/bin/python ] || die \
    "uv sync finished but .venv/bin/python is missing." \
    "Clear the env and let uv rebuild it:" \
    "  rm -rf .venv && ./setup_codelab.sh"
tick ".venv ready (google-adk $(.venv/bin/python -c 'import google.adk;print(google.adk.__version__)' 2>/dev/null || echo installed))"

command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 || die \
    "node and npm are needed to build the workbench UI." \
    "Cloud Shell has them preinstalled. On a laptop install Node 20+, then re-run ./setup_codelab.sh."
tick "node $(node --version) · npm $(npm --version)"

# ── 2 · project and Google Cloud APIs ────────────────────────────────────────
say "2 · Google Cloud project & APIs"
command -v gcloud >/dev/null 2>&1 || die \
    "gcloud CLI is required." \
    "Run this in Cloud Shell or install Google Cloud SDK first."

PROJECT=""
PROJECT_FILE="$HOME/project_id.txt"

find_gdp_event_project() {
    local pid
    while IFS= read -r pid; do
        [ -n "$pid" ] || continue
        if [ "$(gcloud billing projects describe "$pid" \
                --format='value(billingEnabled)' 2>/dev/null || true)" = "True" ]; then
            printf '%s\n' "$pid"
            return 0
        fi
    done < <(gcloud projects list \
        --filter="projectId:gdp-event-* AND lifecycleState:ACTIVE" \
        --sort-by="~createTime" \
        --format="value(projectId)" 2>/dev/null || true)
    return 1
}

if EVENT_PROJECT="$(find_gdp_event_project)"; then
    PROJECT="$EVENT_PROJECT"
    printf '%s\n' "$PROJECT" > "$PROJECT_FILE"
    info "project: $PROJECT (active billed event project; recorded in $PROJECT_FILE)"
fi
if [ -z "$PROJECT" ] && [ -f "$PROJECT_FILE" ]; then
    PROJECT="$(tr -d '[:space:]' < "$PROJECT_FILE" || true)"
    [ -n "$PROJECT" ] && info "project: $PROJECT (from $PROJECT_FILE)"
fi
if [ -z "$PROJECT" ]; then
    PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
    [ "$PROJECT" = "(unset)" ] && PROJECT=""
    [ -n "$PROJECT" ] && info "project: $PROJECT (from gcloud config)"
fi
[ -n "$PROJECT" ] && [ "$PROJECT" != "your-gcp-project-id" ] || die \
    "No Google Cloud project to point at." \
    "Run ./setup_project.sh first — it picks your billing account and creates one:" \
    "" \
    "  ./setup_project.sh" \
    "" \
    "Already have a project with billing? Tell this lab about it and re-run:" \
    "  echo YOUR_PROJECT_ID > ~/project_id.txt" \
    "  gcloud config set project YOUR_PROJECT_ID"

gcloud config set project "$PROJECT" -q >/dev/null 2>&1 || true

LINKED_BA="$(gcloud billing projects describe "$PROJECT" --format='value(billingAccountName)' 2>/dev/null || true)"
LINKED_BA_ID="${LINKED_BA#billingAccounts/}"
if [ -n "$LINKED_BA_ID" ]; then
    LINKED_BA_NAME="$(gcloud billing accounts describe "$LINKED_BA_ID" --format='value(displayName)' 2>/dev/null || true)"
    info "billing: ${LINKED_BA_NAME:+$LINKED_BA_NAME ($LINKED_BA_ID)}${LINKED_BA_NAME:-$LINKED_BA_ID}"
fi

API_PROBE_ERR="$(mktemp)"
MODEL_CHECK_ERR=""
trap 'rm -f "$API_PROBE_ERR" "${MODEL_CHECK_ERR:-}"' EXIT

api_listed() {
    gcloud services list --enabled --project="$PROJECT" \
        --filter="config.name:$1" --format='value(config.name)' 2>/dev/null | grep -qx "$1"
}
api_answers() {
    local api="$1" rc=0
    case "$api" in
        aiplatform.googleapis.com)       gcloud ai models list --region=us-central1 --project="$PROJECT" --limit=1 >/dev/null 2>"$API_PROBE_ERR" || rc=$? ;;
        run.googleapis.com)              gcloud run services list --region=us-central1 --project="$PROJECT" --limit=1 >/dev/null 2>"$API_PROBE_ERR" || rc=$? ;;
        cloudbuild.googleapis.com)       gcloud builds list --project="$PROJECT" --limit=1 >/dev/null 2>"$API_PROBE_ERR" || rc=$? ;;
        artifactregistry.googleapis.com) gcloud artifacts repositories list --location=us-central1 --project="$PROJECT" --limit=1 >/dev/null 2>"$API_PROBE_ERR" || rc=$? ;;
        *)                               return 0 ;;
    esac
    [ "$rc" -eq 0 ] && return 0
    grep -qiE "has not been used|is not enabled|SERVICE_DISABLED|not activated" "$API_PROBE_ERR" && return 1
    return 0
}
enable_api() {
    local api="$1" what="$2" attempt wait
    for attempt in 1 2 3; do
        gcloud services enable "$api" --project="$PROJECT" -q 2>/dev/null || die \
            "Could not enable $api on $PROJECT." \
            "Usually billing is not linked yet, or the project is seconds old" \
            "and IAM is still propagating. Wait a minute, then re-run:" \
            "" \
            "  ./setup_project.sh    # confirms billing, waits for the project" \
            "  ./setup_codelab.sh"
        for wait in 0 5 10 15; do
            [ "$wait" -gt 0 ] && sleep "$wait"
            if api_listed "$api" && api_answers "$api"; then
                tick "$api ($what)$( [ "$attempt" -gt 1 ] && printf ' · attempt %s' "$attempt")"
                return 0
            fi
        done
        [ "$attempt" -lt 3 ] && info "$api enabled but not answering yet; retrying ($((attempt + 1))/3)"
    done
    die "$api was enabled three times and still does not answer on $PROJECT." \
        "Wait a minute for propagation, then re-run ./setup_codelab.sh."
}

enable_api aiplatform.googleapis.com "Vertex AI / Gemini"
enable_api run.googleapis.com "Cloud Run (GiftStudio)"
enable_api cloudbuild.googleapis.com "Cloud Build (GiftStudio image)"
enable_api artifactregistry.googleapis.com "Artifact Registry (GiftStudio image)"

if out="$(.venv/bin/python scripts/runtime_account.py "$PROJECT" 2>&1)"; then
    sa="$(printf '%s\n' "$out" | sed -n 's/^RUNTIME_SA=//p' | tail -1)"
    tick "GiftStudio Cloud Run account ready${sa:+ ($sa)}"
else
    printf '%s\n' "$out" | sed 's/^/  /'
    warn "GiftStudio Cloud Run deploy may need a project Owner to grant compute service account roles"
fi

# ── 3 · event room & display name (only two questions) ───────────────────────
say "3 · Ribbon Village room & display name"

env_get() {
    [ -f .env ] || return 0
    awk -F= -v k="$1" '$1 == k { sub(/^[^=]*=/, ""); gsub(/^["'\'']|["'\'']$/, ""); print; exit }' .env
}
ask() {
    local prompt="$1" default="$2" reply=""
    if [ -t 0 ]; then
        read -r -p "  $prompt [$default]: " reply || reply=""
    else
        printf '  · no terminal — %s takes the default (%s)\n' "$prompt" "$default" >&2
    fi
    reply="$(printf '%s' "${reply:-$default}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
    printf '%s' "${reply:-$default}"
}

EVENT_DEFAULT="${VILLAGE_EVENT:-$(env_get VILLAGE_EVENT)}"
[ -n "$EVENT_DEFAULT" ] || EVENT_DEFAULT="annielive"

NAME_DEFAULT="${VILLAGE_NAME:-$(env_get VILLAGE_NAME)}"
if [ -z "$NAME_DEFAULT" ] || [ "$NAME_DEFAULT" = "Holiday Shopper" ]; then
    ACCT="$(gcloud config get-value account 2>/dev/null || true)"
    NAME_DEFAULT="$(printf '%s' "${ACCT%%@*}" | tr '._-' '   ' \
        | awk '{for (i = 1; i <= NF; i++) $i = toupper(substr($i, 1, 1)) substr($i, 2); print}')"
    [ -n "$NAME_DEFAULT" ] || NAME_DEFAULT="Holiday Shopper"
fi

CUR_VILLAGE="$(env_get VILLAGE_URL)"
VILLAGE_URL="${CUR_VILLAGE:-$DEFAULT_VILLAGE_URL}"

info "press Enter to keep the [default] — both answers are saved in .env"
EVENT_CODE="$(ask 'Ribbon Village event code' "$EVENT_DEFAULT")"
EVENT_CODE="$(printf '%s' "$EVENT_CODE" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9-')"
[ -n "$EVENT_CODE" ] || EVENT_CODE="annielive"
SENDER_NAME="$(ask 'Your display name on gift tags' "$NAME_DEFAULT")"

# ── 4 · write .env (preserving any custom user variables) ────────────────────
MANAGED="GOOGLE_GENAI_USE_ENTERPRISE GOOGLE_CLOUD_PROJECT GOOGLE_CLOUD_LOCATION GIFTSHOP_MODEL VILLAGE_URL VILLAGE_EVENT VILLAGE_NAME VILLAGE_PROJECT"
[ -f .env ] && cp .env .env.bak && info "previous .env saved as .env.bak"

keep_extra() {
    [ -f .env.bak ] || return 0
    local line key printed=0
    while IFS= read -r line; do
        key="${line%%=*}"
        if ! printf ' %s ' "$MANAGED" | grep -q " $key "; then
            if [ "$printed" -eq 0 ]; then
                echo ""
                echo "# ── kept from your previous .env ──"
                printed=1
            fi
            printf '%s\n' "$line"
        fi
    done < <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' .env.bak || true)
}

{
    echo "# Written by ./setup_codelab.sh — safe to edit and safe to re-run."
    echo "GOOGLE_GENAI_USE_ENTERPRISE=true"
    echo "GOOGLE_CLOUD_PROJECT=${PROJECT}"
    echo "GOOGLE_CLOUD_LOCATION=global"
    echo "GIFTSHOP_MODEL=${DEFAULT_MODEL}"
    echo "VILLAGE_URL=${VILLAGE_URL}"
    echo "VILLAGE_EVENT=${EVENT_CODE}"
    echo "VILLAGE_NAME=${SENDER_NAME}"
    echo "VILLAGE_PROJECT=${PROJECT}"
    keep_extra
} > .env.tmp
mv .env.tmp .env
tick "wrote .env (project=${PROJECT}, room=#${EVENT_CODE}, sender='${SENDER_NAME}')"

# ── 5 · prove Gemini answers via Vertex AI ADC ───────────────────────────────
say "4 · Live model check"
MODEL_CHECK_ERR="$(mktemp)"
MODEL_CHECK_RC=0
.venv/bin/python - <<'PY' 2>"$MODEL_CHECK_ERR" || MODEL_CHECK_RC=$?
import os
import sys
import time
from dotenv import load_dotenv

load_dotenv(".env", override=True)
if os.environ.get("GOOGLE_GENAI_USE_ENTERPRISE", "").lower() in ("1", "true"):
    os.environ["GOOGLE_GENAI_USE_VERTEXAI"] = "True"
    os.environ.pop("GOOGLE_API_KEY", None)
    os.environ.pop("GEMINI_API_KEY", None)

from google import genai

model = os.environ.get("GIFTSHOP_MODEL", "gemini-3.5-flash-lite")

def is_billing_ineligible(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "eligible paid billing account" in msg

# Retry transient IAM propagation on brand-new projects, but fail fast on billing 403s.
# Run 2 quick calls back-to-back so intermittent billing blocks are caught here, not in the UI.
last_err: Exception | None = None
for attempt, wait_s in enumerate((0, 8, 15), start=1):
    if wait_s:
        print(f"  · model check not ready yet (attempt {attempt}/3), retrying in {wait_s}s...", flush=True)
        time.sleep(wait_s)
    try:
        client = genai.Client()
        r1 = client.models.generate_content(model=model, contents="Reply with exactly: Hearth and Ribbon ready.")
        time.sleep(0.5)
        r2 = client.models.generate_content(model=model, contents="Reply with exactly: OK")
        if (r1.text or "").strip() and (r2.text or "").strip():
            print(f"  ✓ {model}: {(r1.text or '').strip()[:60]} (2/2 live calls passed)")
            sys.exit(0)
        last_err = RuntimeError("Model returned an empty response.")
    except Exception as exc:
        last_err = exc
        if is_billing_ineligible(exc):
            print(f"{type(exc).__name__}: {exc}", file=sys.stderr)
            sys.exit(43)

print(f"{type(last_err).__name__}: {last_err}", file=sys.stderr)
sys.exit(1)
PY

if [ "$MODEL_CHECK_RC" -eq 43 ]; then
    ERR_TEXT="$(cat "$MODEL_CHECK_ERR" 2>/dev/null || true)"
    rm -f "$MODEL_CHECK_ERR"
    die "Vertex AI returned HTTP 403: this project's billing account is not eligible for Gemini on Vertex AI." \
        "Project: $PROJECT${LINKED_BA_ID:+ · Billing account: ${LINKED_BA_NAME:+$LINKED_BA_NAME ($LINKED_BA_ID)}${LINKED_BA_NAME:-$LINKED_BA_ID}}" \
        "" \
        "Error:" \
        "  $ERR_TEXT" \
        "" \
        "Why this happens:" \
        "  Vertex AI Gemini requires a workshop GDP Credit or an upgraded paid billing account." \
        "  Newly created Google Cloud Free Trial accounts are blocked with HTTP 403 until upgraded." \
        "" \
        "How to fix:" \
        "  1. Check your billing accounts:       gcloud billing accounts list" \
        "  2. Check this project's billing:      gcloud billing projects describe $PROJECT" \
        "  3. If you redeemed a workshop credit (or want a fresh project on a paid account):" \
        "       rm -f ~/project_id.txt && ./setup_project.sh && ./setup_codelab.sh" \
        "  4. If using a personal Free Trial account, upgrade it to a paid billing account at:" \
        "       https://console.cloud.google.com/billing"
elif [ "$MODEL_CHECK_RC" -ne 0 ]; then
    ERR_TEXT="$(cat "$MODEL_CHECK_ERR" 2>/dev/null || true)"
    rm -f "$MODEL_CHECK_ERR"
    die "Live Gemini check failed on project $PROJECT." \
        "Error:" \
        "  $ERR_TEXT" \
        "" \
        "How to fix:" \
        "  • In Cloud Shell on a brand-new project, wait ~60s for IAM propagation and re-run ./setup_codelab.sh" \
        "  • On a laptop, authenticate Application Default Credentials first:" \
        "      gcloud auth application-default login" \
        "      ./setup_codelab.sh"
fi
rm -f "$MODEL_CHECK_ERR"

# ── 6 · verify repo & initialize day-one sandbox (first run only) ────────────
say "5 · Verify workshop & initialize day-one sandbox"
./verify.sh
if [ ! -f workshop/.carved ]; then
    .venv/bin/python scripts/carve.py --live
    date -u +"%Y-%m-%dT%H:%M:%SZ" > workshop/.carved
    tick "initialized workshop/ to day-one starting point (2 tools)"
else
    tick "kept your existing workshop/ edits (workshop/.carved already present)"
fi

# ── 7 · build UI, start workbench in background, start GiftStudio deploy ─────
say "6 · Starting EvalStudio Workbench & background GiftStudio deploy"
mkdir -p runs
# scripts/build_web.sh repairs a partial node_modules and prints the reason when it fails.
scripts/build_web.sh || die \
    "The Workbench UI did not build." \
    "The reason is printed above, and the full output is in runs/web_build.log." \
    "To see everything as it runs:  VERBOSE=1 scripts/build_web.sh" \
    "Then re-run:  ./setup_codelab.sh"
tick "built Workbench UI (web/dist)"

PORT="$PORT" scripts/restart.sh >/dev/null || die \
    "The Workbench did not start on port $PORT." \
    "Inspect runs/lab.log, then try:  PORT=$PORT scripts/start.sh"
tick "EvalStudio Workbench running in background on port $PORT (log: runs/lab.log)"

if [ "${GIFTSTUDIO_SKIP_DEPLOY:-0}" != "1" ]; then
    nohup .venv/bin/python giftstudio/deploy.py --by setup > runs/deploy.log 2>&1 &
    tick "GiftStudio Cloud Run deploy started in background (log: runs/deploy.log, ready in ~1–2 min)"
else
    info "skipped GiftStudio Cloud Run deploy (GIFTSTUDIO_SKIP_DEPLOY=1)"
fi

# ── 8 · next step & clickable Cloud Shell link ───────────────────────────────
if [ -n "${WEB_HOST:-}" ]; then
    LAB_URL="https://${PORT}-${WEB_HOST}"
else
    LAB_URL="http://localhost:${PORT}"
fi

printf '\n\033[1m%s\033[0m\n\n' "Setup finished. EvalStudio Workbench is already running."
printf '  \033[1mOpen this and start at Session 1\033[0m\n'
printf '      %s/step/foundation\n\n' "$LAB_URL"
printf '  Ribbon Village 3D tree: %s/e/%s/tree\n\n' "$VILLAGE_URL" "$EVENT_CODE"
printf '  Background server controls:\n'
printf '      log      runs/lab.log\n'
printf '      stop     scripts/stop.sh\n'
printf '      start    scripts/start.sh\n'
printf '      restart  scripts/restart.sh\n\n'
[ "$UV_WAS_INSTALLED" -eq 1 ] && printf '  uv was just installed. To use it in this shell:  source ~/.local/bin/env\n\n'
[ -n "${WEB_HOST:-}" ] || printf '  In Cloud Shell, also open via: Web Preview → Change port → %s\n\n' "$PORT"
