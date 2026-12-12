CHESSMATE ADVANCE PREVIEW FIX PACKAGE

This is the full ChessMate source archive with an isolated Advance-preview maintenance/build fix.

FIXES INCLUDED
- Production build explicitly sets VITE_MAINTENANCE_MODE=false for the Advance branch.
- Advance channel is selected through frontend-vite/.env.production.
- Advance Vite output goes to public/experimental-react.
- Non-Advance builds retain public as their output path.
- Vercel config uses npm install because this source archive does not contain package-lock files (npm ci would fail).
- Termux push helper checks the exact repository and branch before pushing only advance/big-update-preview.
- Existing GitHub Pages workflow remains main-only and is not changed.

PUSH
Extract/overwrite the ZIP contents into your EXISTING ChessMate Git clone, then from that clone run:
  bash scripts/push-advance-termux.sh

The script commits the listed fix files and pushes only the Advance branch. It will stop if you are on another branch or the origin remote is not the expected repository.

VALIDATION STATUS
- Passed: repository config smoke test.
- Passed: Node syntax check for the smoke test.
- Passed: Bash syntax check for the Termux push helper.
- Passed: vercel.json JSON parse.
- Not completed: dependency install and full Vite production build. npm install timed out in this environment, so a zero-error build is NOT claimed.
- Not completed: GitHub push or Vercel deployment. Those require your connected GitHub/Vercel write permissions.

Do not merge frontend-vite/.env.production into main. It is Advance-branch-only.
