#!/usr/bin/env bash
# Stop hook: blocks Claude from finishing while tests or type checks fail.
# Exit 2 = block and show stderr to Claude. Exit 0 = allow stop.
set -u
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0

input="$(cat)"
# Already blocked once this turn: let Claude stop so it cannot loop forever.
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

node_major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [ "$node_major" != "26" ]; then
  echo "Warning: Node $node_major in use, Node 26 is required. 'cancelled' tests mean the wrong Node, not real failures." >&2
fi

# Tests need Redis on port 6399.
if ! redis-cli -p 6399 ping >/dev/null 2>&1; then
  redis-server --port 6399 --daemonize yes >/dev/null 2>&1
  sleep 1
fi

failed=0
run() {
  local out
  if ! out="$("$@" 2>&1)"; then
    echo "FAILED: $*" >&2
    printf '%s\n' "$out" | tail -40 >&2
    failed=1
  fi
}

run npm test
run npx tsc --noEmit
run npx tsc -p tests/tsconfig.json --noEmit
run npx tsc -p tests/ui/tsconfig.check.json --noEmit

if [ "$failed" -ne 0 ]; then
  echo "Fix the failures above before finishing." >&2
  exit 2
fi
exit 0
