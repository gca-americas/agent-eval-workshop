#!/usr/bin/env bash
# Restart the EvalStudio Workbench in the background and wait until it answers.
# Usage: scripts/restart.sh [--pull]
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-4700}"
PULLED=0

if [ "${1:-}" = "--pull" ]; then
  git pull --ff-only
  PULLED=1
fi

scripts/stop.sh "$PORT" >/dev/null 2>&1 || true

mkdir -p runs
# The built page is not in git: build it when it is missing, and again after a pull.
if [ "$PULLED" -eq 1 ] || [ ! -f web/dist/index.html ]; then
  scripts/build_web.sh
fi

PORT="$PORT" nohup scripts/start.sh "$PORT" > runs/lab.log 2>&1 &

for _ in $(seq 1 60); do
  if curl -s -o /dev/null "http://localhost:${PORT}/api/code/holes"; then
    if [ -n "${WEB_HOST:-}" ]; then
      echo "EvalStudio Workbench running: https://${PORT}-${WEB_HOST}/step/foundation"
    else
      echo "EvalStudio Workbench running: http://localhost:${PORT}/step/foundation"
    fi
    exit 0
  fi
  sleep 1
done

echo "✗ EvalStudio Workbench did not answer on port ${PORT} within 60s. Last lines of runs/lab.log:" >&2
tail -15 runs/lab.log 2>/dev/null >&2 || true
exit 1
