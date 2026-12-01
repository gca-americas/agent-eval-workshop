#!/usr/bin/env bash
# Launch Hearth & Ribbon Visual Workbench (one server, one port).
# Usage: scripts/workbench.sh [port]
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-${PORT:-4700}}"

if [ ! -f web/dist/index.html ]; then
  echo "Building visual frontend (web/dist)..."
  (cd web && npm install && npm run build)
fi

echo "Starting Hearth & Ribbon Eval Workbench on http://0.0.0.0:${PORT}"
echo "  Workbench UI : http://localhost:${PORT}"
echo "  ADK Inspector: http://localhost:${PORT}/inspector/dev-ui/"
exec .venv/bin/python -m uvicorn server.main:app --host 0.0.0.0 --port "$PORT"
