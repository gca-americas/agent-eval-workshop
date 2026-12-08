#!/usr/bin/env bash
# EvalStudio — one-shot setup for the AI Agent Evals Holiday Giftshop codelab.
# Safe to re-run: keeps previous answers and never overwrites your workshop/ edits.
#
# What this script does:
#   1. Verifies your active Google Cloud project & required CLIs
#   2. Asks two questions: your event code and your display name
#   3. Writes .env, enables required APIs, and grants runtime account roles
#   4. Installs Python dependencies with uv, builds the Workbench UI, and runs ./verify.sh
#   5. Initializes workshop/ to day one on first run only
#   6. Starts a background Cloud Run deploy of giftstudio/ (~1-2 min)
#   7. Launches the EvalStudio Workbench on port 4700
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:$PATH"

PORT="${PORT:-4700}"
DEFAULT_VILLAGE_URL="${VILLAGE_URL:-https://ribbon-village-680476413759.us-central1.run.app}"

say()  { printf '\n\033[1m%s\033[0m\n' "$1"; }
tick() { printf '  ✓ %s\n' "$1"; }
info() { printf '  · %s\n' "$1"; }
die()  { printf '\n\033[1;31m✗ %s\033[0m\n\n' "$1" >&2; exit 1; }

read_env() {
  local key="$1"
  [ -f .env ] || return 0
  awk -F= -v k="$key" '$1 == k { sub(/^[^=]*=/, ""); gsub(/^["'\'']|["'\'']$/, ""); print; exit }' .env
}

say "1/6 · Checking prerequisites and Google Cloud project"
command -v uv >/dev/null 2>&1 || die "uv is required. Install from https://docs.astral.sh/uv/"
command -v gcloud >/dev/null 2>&1 || die "gcloud CLI is required."

PROJECT="${GOOGLE_CLOUD_PROJECT:-$(read_env GOOGLE_CLOUD_PROJECT)}"
if [ -z "$PROJECT" ] || [ "$PROJECT" = "your-gcp-project-id" ]; then
  PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
fi
[ -n "$PROJECT" ] && [ "$PROJECT" != "(unset)" ] || die "No Google Cloud project set. Run: gcloud config set project YOUR_PROJECT_ID"
tick "Google Cloud project: $PROJECT"

say "2/6 · Event room & display name"
DEF_EVENT="${VILLAGE_EVENT:-$(read_env VILLAGE_EVENT)}"
DEF_EVENT="${DEF_EVENT:-devfest}"
DEF_NAME="${VILLAGE_NAME:-$(read_env VILLAGE_NAME)}"
if [ -z "$DEF_NAME" ] || [ "$DEF_NAME" = "Holiday Shopper" ]; then
  ACCT="$(gcloud config get-value account 2>/dev/null || true)"
  DEF_NAME="${ACCT%%@*}"
  DEF_NAME="${DEF_NAME:-${USER:-Shopper}}"
fi
CUR_VILLAGE="$(read_env VILLAGE_URL)"
VILLAGE_URL="${CUR_VILLAGE:-$DEFAULT_VILLAGE_URL}"

if [ -t 0 ]; then
  read -r -p "  Event code [$DEF_EVENT]: " IN_EVENT
  EVENT_CODE="${IN_EVENT:-$DEF_EVENT}"
  read -r -p "  Your display name on gift tags [$DEF_NAME]: " IN_NAME
  SENDER_NAME="${IN_NAME:-$DEF_NAME}"
else
  EVENT_CODE="$DEF_EVENT"
  SENDER_NAME="$DEF_NAME"
fi
EVENT_CODE="$(printf '%s' "$EVENT_CODE" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9-')"
EVENT_CODE="${EVENT_CODE:-devfest}"

cat > .env <<EOF
GOOGLE_GENAI_USE_ENTERPRISE=true
GOOGLE_CLOUD_PROJECT=${PROJECT}
GOOGLE_CLOUD_LOCATION=global
GIFTSHOP_MODEL=${GIFTSHOP_MODEL:-gemini-3.5-flash-lite}
VILLAGE_URL=${VILLAGE_URL}
VILLAGE_EVENT=${EVENT_CODE}
VILLAGE_NAME=${SENDER_NAME}
VILLAGE_PROJECT=${PROJECT}
EOF
tick "Wrote .env (room #${EVENT_CODE}, sender '${SENDER_NAME}')"

say "3/6 · Enabling Google Cloud APIs & checking runtime account"
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  aiplatform.googleapis.com \
  --project "$PROJECT" --quiet >/dev/null 2>&1 || info "API enablement skipped or already enabled"
python3 scripts/runtime_account.py "$PROJECT" || info "runtime_account check finished with warnings"

say "4/6 · Installing Python dependencies & building Workbench UI"
uv sync --dev --extra eval
if [ ! -f web/dist/index.html ]; then
  command -v npm >/dev/null 2>&1 || die "npm is required to build web/dist."
  (cd web && npm install && npm run build)
fi
tick "Dependencies and frontend ready"

say "5/6 · Verifying workshop & initializing day-one sandbox"
./verify.sh
if [ ! -f workshop/.carved ]; then
  uv run python scripts/carve.py --live
  date -u +"%Y-%m-%dT%H:%M:%SZ" > workshop/.carved
  tick "Initialized workshop/ to day-one starting point"
else
  tick "Kept your existing workshop/ edits (workshop/.carved already present)"
fi

say "6/6 · Starting background Cloud Run deploy & launching EvalStudio Workbench"
mkdir -p runs
if [ "${GIFTSTUDIO_SKIP_DEPLOY:-0}" != "1" ]; then
  nohup .venv/bin/python giftstudio/deploy.py --by setup > runs/deploy.log 2>&1 &
  tick "GiftStudio deploy started in background (log: runs/deploy.log, ready in ~1–2 min)"
else
  info "Skipped Cloud Run deploy (GIFTSTUDIO_SKIP_DEPLOY=1)"
fi

echo ""
echo "  Workbench UI     : http://localhost:${PORT}"
echo "  ADK Inspector    : http://localhost:${PORT}/inspector/dev-ui/"
echo "  Ribbon Village 3D: ${VILLAGE_URL}/e/${EVENT_CODE}/tree"
echo ""
exec scripts/workbench.sh "$PORT"
