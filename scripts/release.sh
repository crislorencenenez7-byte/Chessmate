#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."
command -v node >/dev/null 2>&1 || { echo "Node.js is required."; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "npm is required."; exit 1; }

echo "===== INSTALL ROOT DEPENDENCIES ====="
if [ ! -d node_modules ]; then
  npm ci --no-audit --no-fund
fi

echo "===== INSTALL FRONTEND DEPENDENCIES ====="
if [ ! -x frontend-vite/node_modules/.bin/vite ]; then
  npm ci --prefix frontend-vite --no-audit --no-fund
fi

echo "===== TESTS ====="
npm test

echo "===== JSX SYNTAX ====="
npm run check:jsx

echo "===== SERVER SYNTAX ====="
node --check server-postgres.js

echo "===== FRONTEND BUILD ====="
VITE_MAINTENANCE_MODE=false npm run build --prefix frontend-vite

echo
echo "SUCCESS: ChessMate checks and build completed."
echo "No version bump, git commit, git push, or deployment was performed."
echo "Review the changes, then commit and push manually when ready."
