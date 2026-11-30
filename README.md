# ChessMate 4.1.1

Consolidated ChessMate project source. This package uses the active React 19 + Vite frontend while retaining the original browser chess client and its assets for compatibility.

## Preserved project areas

- PostgreSQL, Express, JWT authentication and Socket.IO backend.
- Existing chess client in `public/legacy.html` and `public/app.js`, including chess assets, themes, effects and Stockfish files.
- React dashboard, chessboard, local/AI/online play, economy and Diamond Shop, cosmetics, clans, tournaments, announcements and event controls.
- 4.1.0 additions: per-mode Rapid/Blitz/Bullet ratings, identity panels, friends, spectator mode, feedback, saved preferences, update centre, payment review and Admin Tools.
- Separate React and legacy service workers so the two PWA shells do not overwrite each other's caches.

## Requirements

- Node.js 22.13 or newer
- PostgreSQL
- A configured `DATABASE_URL` and a strong `JWT_SECRET`

## Install and run

```sh
npm ci
npm ci --prefix frontend-vite
cp .env.example .env
# Edit .env locally; add DATABASE_URL and a strong JWT_SECRET.
npm test
npm run check:jsx
npm run build
npm start
```

The React/Vite build writes generated files to the root `public/` directory. The source frontend is in `frontend-vite/`. `public/legacy.html` remains available for the legacy client.

## Android / Termux

Install a supported Node.js version and unzip the project into a writable Termux directory. Run the install/build commands above from the project root. Building the frontend requires installing the Vite dependencies first.

## Release and PWA notes

- App version metadata is aligned to **4.1.1**.
- No scheduled update timers or countdown banners are included. The Updates page keeps release notes/history, and normal PWA service-worker updates remain enabled.
- The React PWA shell cache is bumped to `chessmate-react-shell-v4`.
- The legacy page uses its own service-worker registration and install prompt. Normal PWA service-worker updates remain enabled; scheduled update countdowns and banners are removed.
- `public/` contains the previously generated bundle until `npm run build` is completed. Do not publish this ZIP as a finished release before rebuilding and checking the generated bundle.
- GitHub Pages deployment is manual-only and requires the `release_approved` workflow input to be explicitly enabled. Render backend auto-deploy is disabled so an unverified migration is not deployed automatically. Run it only after staging, database, payment, multiplayer and browser/PWA checks pass.
- No production deployment or GitHub push was performed while preparing this archive.

See `MIGRATION-STATUS.md`, `REPAIR-REPORT.md` and `UPGRADE-4.1.0.md` for implementation details and outstanding verification.
