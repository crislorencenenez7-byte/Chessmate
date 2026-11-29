#!/usr/bin/env bash
set -euo pipefail
cat <<'MSG'
ChessMate legacy release script is disabled.

The old ship.sh staged the legacy public/app.js and old public assets. It must not be used for the React/Vite migration.

The native React migration is still under verification. Build and test the React frontend first. Do not push or deploy until explicitly approved.
MSG
exit 1
