#!/usr/bin/env bash
# Level 15 ("The Door"): Release gate for CI / pre-ship checks.
#
# Runs the untouched holdout set with BOTH `kept` and `receipt` thresholds (1.0)
# AND fails if any case was silently dropped by inference.
#
# Usage:
#   scripts/gate.sh [variant] [model]
set -u
cd "$(dirname "$0")/.." || exit 1
VARIANT="${1:-cycle3_gift_history}"
MODEL="${2:-gemini-3.5-flash-lite}"
PORT="${PORT:-18495}"

echo "=== RELEASE GATE: variant=$VARIANT model=$MODEL dataset=holdout8.json ==="
PORT="$PORT" RUN="gate" scripts/run_variant.sh \
  "$VARIANT" \
  "$MODEL" \
  tests/eval/datasets/holdout8.json \
  tests/eval/eval_config_gate.yaml
rc=$?
if [ "$rc" -eq 0 ]; then
  echo "DOOR OPEN: All 8/8 holdout gifts kept and every receipt verified."
else
  echo "DOOR LOCKED (exit $rc): Do not ship this agent version."
fi
exit "$rc"
