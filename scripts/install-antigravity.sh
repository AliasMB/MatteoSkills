#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && (pwd -W 2>/dev/null || pwd))
if [ "${1:-}" != "" ]; then
  exec node "$SCRIPT_DIR/install-antigravity.js" --config-dir "$1"
fi
exec node "$SCRIPT_DIR/install-antigravity.js"
