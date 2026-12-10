#!/usr/bin/env bash
# Canvas Flow CI: static checks → browser tests → package. Same steps locally and on GitHub.
#   bash ci/ci.sh            everything
#   bash ci/ci.sh --quick    static checks + package only
set -euo pipefail
cd "$(dirname "$0")/.."
# Locally, reuse an existing Playwright install if tests/ has none.
if [ ! -d tests/node_modules ] && [ -d ../canvas-flow-tests/node_modules ]; then export NODE_PATH="$(cd ../canvas-flow-tests/node_modules && pwd)"; fi
echo "── 1/3 static checks"; node ci/check.mjs
if [ "${1:-}" != "--quick" ]; then echo "── 2/3 browser tests"; node ci/run-tests.mjs; fi
echo "── 3/3 package"; bash ci/package.sh
