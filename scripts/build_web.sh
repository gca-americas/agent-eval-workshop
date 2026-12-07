#!/usr/bin/env bash
# Build the workbench page (web/dist). Calls tsc and vite through node so it also works when
# node_modules/.bin symlinks are missing.
set -euo pipefail
cd "$(dirname "$0")/../web"
[ -d node_modules ] || npm install
node node_modules/typescript/bin/tsc -b
node node_modules/vite/bin/vite.js build
