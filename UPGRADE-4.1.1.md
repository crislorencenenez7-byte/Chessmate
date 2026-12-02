# ChessMate 4.1.1 — Consolidated source and PWA refresh

This is a packaging and compatibility pass on top of the 4.1.0 feature set.

## Changes in this archive

- Kept the GitHub `main` project root as the source of the React/Vite workspace and backend.
- Added the 4.1.0 backend modules, SQL migration, test suite and React feature screens from the supplied upgrade archive.
- Preserved the legacy chess client at `public/legacy.html`, with its original game assets and a separate legacy service worker/update script.
- Removed the duplicate nested `Chessmate-main/` project folder and excluded temporary/debug/backup files from the local archive.
- Aligned root/frontend package metadata and version files to 4.1.1.
- Bumped the React PWA cache to `chessmate-react-shell-v4`.
- Made Pages deployment manual-only and added an explicit release approval input.
- Disabled Render auto-deploy pending backend/database staging checks.

## Verification

- Archive integrity and JavaScript syntax checks passed during preparation.
- The 14 unit tests passed.
- JSX parser check passed (30 files, zero syntax errors).
- A production Vite build was **not completed** in the preparation environment because dependency installation timed out. The generated `public/index.html` and hashed assets must be rebuilt with `npm run build` before deployment.
- PostgreSQL migration execution, payment review, live multiplayer, Stockfish browser execution and real-device PWA update/offline behavior still require staging/device tests.

## Build

```sh
npm ci
npm ci --prefix frontend-vite
npm test
npm run check:jsx
npm run build
```

Do not deploy until the production build and staging/device checks are complete.
