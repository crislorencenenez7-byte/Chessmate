#!/usr/bin/env bash
set -euo pipefail
SOURCE_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET_DIR="${1:-$HOME/Chessmate-github}"

if [[ ! -d "$TARGET_DIR/.git" ]]; then
  echo "ERROR: Target is not a Git repository: $TARGET_DIR"
  exit 1
fi
BRANCH="$(git -C "$TARGET_DIR" branch --show-current)"
if [[ "$BRANCH" != "main" ]]; then
  echo "ERROR: Switch the target repository to main first (current: $BRANCH)."
  exit 1
fi
if [[ -n "$(git -C "$TARGET_DIR" status --porcelain)" ]]; then
  echo "ERROR: Target working tree is not clean. Commit or back up its changes first."
  exit 1
fi

cp -a "$SOURCE_DIR/." "$TARGET_DIR/"
echo "ChessMate 4.1.3 restore files copied to: $TARGET_DIR"
echo "Your .git directory, .env files, and local database files were not included in this package."
echo "Next: cd \"$TARGET_DIR\" && bash scripts/release.sh"
