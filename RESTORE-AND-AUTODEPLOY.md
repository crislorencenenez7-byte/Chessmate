# ChessMate 4.1.3 — Classic UI restore + automatic Pages deployment

## What this package changes
- Restores the classic ChessMate homepage from the prior 4.2.0 base while retaining the newer 4.1.2 app.js, styles, backend, themes, board artwork, and game assets.
- Keeps the React/Vite source available as an isolated preview under `public/experimental-react/`; Vite builds no longer overwrite the live `public/index.html`.
- Advances the production service-worker cache to v5 and keeps automatic worker activation so installed PWAs can receive a new deployment.
- Adds a release check that verifies the classic homepage and every service-worker precache path.
- Changes GitHub Actions so every push to `main` runs tests/checks, checks the static homepage, and deploys `public/` to GitHub Pages. `workflow_dispatch` remains available.

## Safe deployment behavior
- GitHub Pages deployment is automatic after a successful push to `main`; no `release_approved` checkbox is required.
- The workflow only deploys the static website. It does not deploy or migrate the PostgreSQL backend.
- No production database migration is included or run. The previously identified incompatible `migrations/001_feature_database.sql` is excluded.
- Keep `.env`, database files, and credentials out of Git.

## Local verification
Run `bash scripts/release.sh`. This checks tests, JSX/backend syntax, static assets, and service-worker precache paths. The React/Vite source is retained but is not built into the live homepage. It does not commit or push.

## Push and deploy
Commit the verified changes and push to `main`. GitHub Actions will deploy automatically. Check the Actions run and wait for both `build` and `deploy` to succeed before refreshing the live website/PWA.

## Apply to the existing Termux repository
Extract this ZIP, then run `bash apply-to-termux.sh ~/Chessmate-github` from the extracted `ChessMate` folder. The script requires the target to be a clean Git repository on `main`; it overlays project files but does not include or replace `.git`, `.env`, or local database files.
