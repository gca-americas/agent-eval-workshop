#!/usr/bin/env bash
# Run one version of the agent over a dataset and grade it. Phase 0 helper.
#
#   scripts/run_variant.sh <variant> [model] [dataset] [config]
#
# Starts this project's server on its own port, runs `agents-cli eval generate`
# and `eval grade` against it with --url, then stops the server. It uses --url
# rather than letting agents-cli start a server because agents-cli picks ports
# from 18080 to 18089, and other projects on a shared machine use that range.
set -u
cd "$(dirname "$0")/.." || exit 1
VARIANT="${1:?variant: day_one | profile | all_tools | fixed}"
MODEL="${2:-gemini-3.8-flash}"
DATASET="${3:-tests/eval/datasets/toy8.json}"
CONFIG="${4:-tests/eval/eval_config.yaml}"
PORT="${PORT:-18480}"
ACLI_VERSION="${ACLI_VERSION:-1.16.0}"
TAG="${VARIANT}__${MODEL}${RUN:+__$RUN}"
OUT="artifacts/p0/$TAG"
mkdir -p "$OUT"

if ss -ltnH "sport = :$PORT" 2>/dev/null | grep -q .; then
  echo "port $PORT is in use; set PORT to another value" >&2; exit 2
fi
AGENT_VARIANT="$VARIANT" GIFTSHOP_MODEL="$MODEL" USE_IN_MEMORY_SESSION=true \
  APP_URL="http://127.0.0.1:$PORT" PYTHONUNBUFFERED=1 \
  .venv/bin/python -m uvicorn app.fast_api_app:app --host 127.0.0.1 --port "$PORT" > "$OUT/server.log" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null; wait "$SERVER" 2>/dev/null' EXIT
for _ in $(seq 1 40); do ss -ltnH "sport = :$PORT" 2>/dev/null | grep -q . && break; sleep 0.5; done
ss -ltnH "sport = :$PORT" 2>/dev/null | grep -q . || { echo "server did not start; see $OUT/server.log" >&2; exit 3; }

acli() { uvx --from "google-agents-cli==${ACLI_VERSION}" agents-cli "$@" </dev/null; }

t0=$(date +%s)
acli eval generate --url "http://127.0.0.1:$PORT" --app-name app --dataset "$DATASET" --output "$OUT/traces.json" > "$OUT/generate.log" 2>&1
gen_rc=$?; t1=$(date +%s)
acli eval grade --traces "$OUT/traces.json" --config "$CONFIG" --output "$OUT/grade" > "$OUT/grade.log" 2>&1
grade_rc=$?; t2=$(date +%s)

# `eval generate` exits 0 even when it drops cases whose inference failed, and
# `eval grade` then passes on whatever is left. Count against the dataset instead.
summary=$(python3 scripts/summarize_run.py "$DATASET" "$OUT/traces.json" "$OUT/grade")
complete_rc=$?
echo "[$TAG] generate ${gen_rc}/$((t1 - t0))s grade ${grade_rc}/$((t2 - t1))s | $summary | agents-cli says: $(grep -E '^RESULT' "$OUT/grade.log" | head -1)$([ "$complete_rc" -ne 0 ] && echo ' | INCOMPLETE RUN: do not read the RESULT line as a pass')"
[ "$complete_rc" -ne 0 ] && exit 4
exit "$grade_rc"
