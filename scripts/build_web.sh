#!/usr/bin/env bash
# Build the workbench page (web/dist).
#
#   scripts/build_web.sh             build; print the reason only when something fails
#   VERBOSE=1 scripts/build_web.sh   print everything
#   STRICT=1 scripts/build_web.sh    a type error fails the build (for development and CI)
#
# The full output of every run is in runs/web_build.log.
#
# The npm packages are not pinned by a lock file, so two machines can install different versions.
# This script is written for that:
#   - node_modules is installed when it is missing or incomplete. An npm install that was
#     interrupted leaves a partial folder, and a second run has to repair it, not skip it.
#   - A type error (tsc) does not stop the page from being built. A newer type package can reject
#     code that runs correctly; vite builds the page without the type check and the script says so.
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail
cd "$(dirname "$0")/../web"

mkdir -p ../runs
LOG="../runs/web_build.log"
: > "$LOG"

warn() { printf '  ! %s\n' "$1" >&2; }
fail() {
  printf '\n✗ %s\n' "$1" >&2
  printf '  last lines of runs/web_build.log:\n' >&2
  tail -25 "$LOG" | sed 's/^/      /' >&2
  exit 1
}

# Run a command with its output in the log, and on the terminal too when VERBOSE=1.
run() {
  printf '\n$ %s\n' "$*" >> "$LOG"
  if [ "${VERBOSE:-0}" = "1" ]; then
    "$@" 2>&1 | tee -a "$LOG"
  else
    "$@" >> "$LOG" 2>&1
  fi
}

command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 || {
  printf '\n✗ node and npm are needed to build the workbench page. Install Node 20 or newer.\n' >&2
  exit 1
}

# Every package named in package.json has to be present, not only the node_modules folder.
deps_ok() {
  [ -d node_modules ] || return 1
  node -e '
    const p = require("./package.json");
    const fs = require("fs");
    const names = Object.keys({ ...p.dependencies, ...p.devDependencies });
    process.exit(names.every((n) => fs.existsSync("node_modules/" + n + "/package.json")) ? 0 : 1);
  '
}

if ! deps_ok; then
  if ! run npm install --no-fund --no-audit; then
    warn "configured npm registry failed; retrying directly against https://registry.npmjs.org"
    run npm install --no-fund --no-audit --registry=https://registry.npmjs.org || fail "npm install failed."
  fi
  deps_ok || fail "npm install finished, but packages named in web/package.json are still missing."
fi

# tsc and vite are called through node, so this also works when node_modules/.bin links are missing.
if ! run node node_modules/typescript/bin/tsc -b; then
  if [ "${STRICT:-0}" = "1" ]; then
    fail "The type check failed (STRICT=1)."
  fi
  warn "the type check reported errors; building the page without it (details: runs/web_build.log)"
  grep -m 3 "error TS" "$LOG" | cut -c1-160 | sed 's/^/      /' >&2 || true
fi

run node node_modules/vite/bin/vite.js build || fail "vite could not build the page."
[ -f dist/index.html ] || fail "vite finished, but web/dist/index.html is missing."
