#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null 2>&1 || { echo "Node.js is required."; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "npm is required."; exit 1; }
echo "===== INSTALL ROOT DEPENDENCIES ====="
npm ci --no-audit --no-fund
echo "===== TESTS ====="
npm test
echo "===== JSX SYNTAX ====="
NODE_PATH="$(npm root -g)" npm run check:jsx
echo "===== SERVER SYNTAX ====="
node --check server-postgres.js
node --check db.js
echo "===== STATIC RELEASE CHECK ====="
node scripts/check-release.mjs
echo "===== BUILD / STATIC RELEASE CHECK ====="
npm run build
echo
echo "SUCCESS: ChessMate checks passed. Live homepage remains public/index.html."
echo "Commit and push are separate; pushing main triggers GitHub Pages deployment."
