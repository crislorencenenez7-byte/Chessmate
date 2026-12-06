# ChessMate Advance Preview — deployment and safety notes

## What this patch fixes

- Vite reads `frontend-vite/.env.production` for this Advance-only branch, so `VITE_MAINTENANCE_MODE=false` is present during production builds.
- `VITE_CHESSMATE_SERVER_CHANNEL=advance` selects the Advance channel.
- `frontend-vite/vite.config.js` writes Advance builds to `public/experimental-react`; builds without the Advance channel continue writing to `public`, preserving the Original Server output path.
- `vercel.json` uses `npm install` because this source archive has no npm lockfiles; `npm ci` would fail without a lockfile.

## Vercel project settings

Use the separate project `chessmate-advance-preview`, linked to branch `advance/big-update-preview`. Root directory: repository root. Install command: `npm install --prefix frontend-vite --no-audit --no-fund`. Build command: `npm run build`. Output directory: `public/experimental-react`. The committed `vercel.json` records these settings for the deployment.

Do not connect this preview project to `main`, and do not add the Advance `.env.production` file to `main`. The existing GitHub Pages workflow is intentionally left on `main` only.

## Push from Termux

1. Back up your current clone. Extract this ZIP into the existing Git clone (not into a new empty folder), allowing the files to overwrite their matching paths.
2. Open Termux in the clone directory.
3. Run `bash scripts/push-advance-termux.sh`.
4. If Git asks for authentication or rejects the push, fix the local GitHub account/repository write permission; do not paste access tokens into this project or chat.

The script refuses to push unless the current branch is exactly `advance/big-update-preview` and the `origin` remote points to `crislorencenenez7-byte/ChessMate`. It stages only the Advance preview fix files, runs whitespace validation, commits, and pushes only that branch.

## Verification

Run `node scripts/check-advance-preview.mjs` for the repository-level configuration checks. Then run `npm install --prefix frontend-vite --no-audit --no-fund` and `npm run build`. This archive has not been built in this environment because package installation timed out; do not treat static checks as proof of a successful Vite build.
