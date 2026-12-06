#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "ERROR: Run this inside your existing ChessMate Git clone." >&2; exit 1; }
cd "$ROOT"
BRANCH="$(git branch --show-current)"
REMOTE="$(git remote get-url origin)"

if [[ "$BRANCH" != "advance/big-update-preview" ]]; then
  echo "ERROR: Current branch is '$BRANCH'. Switch to advance/big-update-preview first." >&2
  exit 1
fi
if [[ ! "${REMOTE,,}" =~ github\.com[:/]crislorencenenez7-byte/chessmate(\.git)?$ ]]; then
  echo "ERROR: origin is not crislorencenenez7-byte/ChessMate: $REMOTE" >&2
  exit 1
fi

node scripts/check-advance-preview.mjs
git add .gitignore vercel.json frontend-vite/.env.production frontend-vite/vite.config.js docs/ADVANCE-PREVIEW-DEPLOY.md scripts/check-advance-preview.mjs scripts/push-advance-termux.sh
git diff --cached --check
if git diff --cached --quiet; then
  echo "No staged Advance preview changes to commit."
  exit 0
fi
git commit -m "Fix isolated Advance preview maintenance build"
git push origin HEAD:refs/heads/advance/big-update-preview
echo "Pushed Advance preview branch. Check the separate Vercel preview deployment before announcing it as live."
