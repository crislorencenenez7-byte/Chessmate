# ChessMate React 19 Migration — Status

**Release state: NOT PRODUCTION READY.** The production Vite bundle and live integrations still require verification.

## Active application

- `frontend-vite/` is the active React 19 + Vite frontend.
- Express serves the generated React app from root `public/` after a successful Vite build.
- `public/legacy.html` and its related `app.js`, styles, engine, theme and artwork assets are retained as a standalone compatibility client.
- `server-postgres.js`, `db.js` and `server/` contain the PostgreSQL, JWT, Socket.IO and 4.1.x API/migration code.
- The React and legacy experiences share one root service worker so they do not compete for the same PWA scope. The worker precaches legacy assets and runtime-caches React build assets.

## Included feature areas

The source contains account registration/login, dashboard, leaderboard, match history, native React chessboard, local play, Stockfish integration, analysis/review, ranked and private-room play, Diamond Shop, cosmetics, clans, tournaments, announcements, event controls, separate Rapid/Blitz/Bullet ratings, live identity panels, friends, spectator mode, feedback, saved preferences, update centre, payment review and Admin Tools.

Presence of code is not proof of end-to-end behavior. The 4.1.0 feature migration still requires staging and device testing.

## Automated checks performed for this archive

- All three supplied ZIP archives were readable and passed ZIP integrity checks.
- Consolidated project excludes the nested duplicate `Chessmate-main/` folder and temporary/debug/backup files.
- Node unit tests: PASS (14 tests).
- JSX parser: PASS (30 files, zero syntax errors).
- Backend, migration, script and service-worker syntax checks: PASS.
- Relative local import scan: PASS (zero missing imports).
- Legacy service-worker precache path scan: PASS (all 56 listed assets exist).
- Package and lockfile version/dependency metadata: aligned to 4.1.1.
- Production Vite build: NOT COMPLETED. Frontend dependency installation timed out in the preparation environment.
- Live PostgreSQL migration/startup, JWT registration/login, payment review, Socket.IO multiplayer/reconnect, Stockfish Worker/WASM in a browser, and real-device PWA install/update/offline: NOT TESTED.

## Important limitations

- The generated `public/index.html` and hashed assets are the previous build until `npm run build` completes successfully.
- Payment top-up review is an admin confirmation flow; no payment gateway/webhook integration is present in the inspected source. An admin must independently verify payment before confirming a top-up.
- Tournament registration still requires six actual registered clans with 3–5 players each; the system does not fabricate clans.
- Anti-cheat flags are heuristic review signals, not proof of cheating or automatic punishment.
- Full parity for legacy AI coach voice/reactions, profile cosmetic editor and advanced review/analysis interactions remains unverified.

## Build and release gate

```sh
npm ci
npm ci --prefix frontend-vite
npm test
npm run check:jsx
npm run build
```

GitHub Pages deployment is manual-only and requires the `release_approved` workflow input to be explicitly enabled. Render backend auto-deploy is disabled pending staging validation. Do not deploy until the build, database migration, payment, multiplayer, browser and PWA checks have passed on staging and the owner has approved release.
