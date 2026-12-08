#!/usr/bin/env bash
# Stop any running EvalStudio Workbench server started from this repository.
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${1:-${PORT:-4700}}"
stopped=0

if [ -f runs/lab.pid ]; then
  pid="$(tr -d '[:space:]' < runs/lab.pid || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    cmd="$(ps -o command= -p "$pid" 2>/dev/null || true)"
    if printf '%s' "$cmd" | grep -q "uvicorn.*server.main\|scripts/start.sh\|scripts/workbench.sh"; then
      kill "$pid" 2>/dev/null || true
      for _ in $(seq 1 10); do kill -0 "$pid" 2>/dev/null || break; sleep 0.3; done
      kill -9 "$pid" 2>/dev/null || true
      stopped=1
    fi
  fi
  rm -f runs/lab.pid
fi

# Fallback: stop any repo uvicorn listening on PORT
pids=""
if command -v lsof >/dev/null 2>&1; then
  pids="$(lsof -a -ti "tcp:$PORT" -sTCP:LISTEN 2>/dev/null || true)"
elif command -v ss >/dev/null 2>&1; then
  pids="$(ss -ltnpH "sport = :$PORT" 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u || true)"
fi

for pid in $pids; do
  [ "$pid" = "$$" ] && continue
  cmd="$(ps -o command= -p "$pid" 2>/dev/null || true)"
  if printf '%s' "$cmd" | grep -q "uvicorn.*server.main"; then
    kill "$pid" 2>/dev/null || true
    sleep 0.4
    kill -9 "$pid" 2>/dev/null || true
    stopped=1
  fi
done

if [ "$stopped" -eq 1 ]; then
  echo "Stopped EvalStudio Workbench on port $PORT."
else
  echo "No EvalStudio Workbench process found on port $PORT."
fi
