#!/usr/bin/env bash
# Start the EvalStudio Workbench server in the foreground (used directly or in background via scripts/restart.sh).
# Usage: PORT=4700 scripts/start.sh
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail
cd "$(dirname "$0")/.."

case ":$PATH:" in
  *":$HOME/.local/bin:"*) ;;
  *) PATH="$HOME/.local/bin:$PATH"; export PATH ;;
esac

PORT="${1:-${PORT:-4700}}"
mkdir -p runs

if [ ! -f web/dist/index.html ]; then
  echo "Building Workbench UI (web/dist)..."
  (cd web && ([ -d node_modules ] || npm install --no-fund --no-audit) && npm run build)
fi

echo "$$" > runs/lab.pid
trap 'rm -f runs/lab.pid' EXIT

echo "Starting Hearth & Ribbon EvalStudio Workbench on http://0.0.0.0:${PORT}"
echo "  Workbench UI : http://localhost:${PORT}/step/foundation"
echo "  ADK Inspector: http://localhost:${PORT}/inspector/dev-ui/"
exec .venv/bin/python -m uvicorn server.main:app --host 0.0.0.0 --port "$PORT"
