# ChessMate 4.1.0 — React/Vite ChessMate

This is the replacement frontend workspace for ChessMate. The active UI is React 19 + Vite; the original Node.js, Express, Socket.IO and PostgreSQL backend is retained. The old browser application is not used as a runtime fallback.

## 4.1.0 upgrade status

This source includes the additive 4.1.0 work described in `UPGRADE-4.1.0-IMPLEMENTATION-REPORT.md`: independent Rapid/Blitz/Bullet rating pools and history, account preference persistence APIs, Friends request workflow, live spectator board/chat, Feedback Center, live match identity panels, payment reference/status improvements, audit records, and server-timed six-hour updates. The release is **not certified production-ready**: full build, database migration, browser, payment, and multi-session tests remain blocked or require deployment credentials. Read the report before deployment.

## Current implementation status

The React workspace now includes:

- React dashboard, account login/registration, leaderboard and match history.
- Native React chessboard powered by the original bundled chess.js source.
- Local two-player chess, Stockfish 19 Lite AI, promotion, drag/drop and tap controls, move notation, analysis mode and an engine-backed game-review flow.
- Friends room and ranked matchmaking UI wired to the existing Socket.IO events; 4.1.0 adds database-backed friend requests and live spectator support.
- Diamond Shop wired to the real economy/catalog/purchase/equip/top-up/ledger API.
- Exclusive board artwork, original theme/effect modules, PixiJS renderer with Canvas fallback, theme-specific checkmate splashes and Admin Royal finale module.
- Clan creation/joining, clan leaderboard, tournament registration and bracket display; see the 4.1.0 report for tournament match-room limitations.
- Admin announcement, Raining Tacos event and Brilliant-move setting panels using existing protected endpoints.
- PWA manifest/service worker and an install prompt hook.

Some legacy details still need full parity testing or additional UI work. See `MIGRATION-STATUS.md`; no item is considered production-complete merely because a component exists.

## Project layout

- `frontend-vite/` — active React 19 + Vite frontend.
- `server-postgres.js`, `db.js` — existing backend/database.
- `frontend-vite/public/` — original piece, avatar, theme, artwork and Stockfish assets.
- `frontend-vite/src/components/effects/` — migrated original visual-effect modules and styles.
- `frontend-vite/src/engine/` — Stockfish worker controller and original move classifier.
- `migration-source/legacy-public/` — original frontend retained as read-only migration reference. It is not loaded by React.
- `CHESSMATE-MASTER-MIGRATION-PROMPT.md` — full migration/upgrade specification.
- `MIGRATION-STATUS.md` — implementation and verification checklist.

## Requirements

- Node.js `>=22.13`
- PostgreSQL
- `DATABASE_URL` and `JWT_SECRET` for the backend

## Install and build

```bash
npm install
npm install --prefix frontend-vite
npm run build
```

The Vite production build is written to root `public/`, which Express serves. The GitHub Pages workflow also installs and builds `frontend-vite` before publishing this directory.

## Run the backend

Create a root `.env` using `.env.example`, configure `DATABASE_URL` and `JWT_SECRET`, then run:

```bash
npm start
```

## Run the frontend in development

Run the backend in one terminal, then:

```bash
npm run dev:frontend
```

Vite proxies `/api` and `/socket.io` to `http://127.0.0.1:3000`.

## Maintenance gate

`VITE_MAINTENANCE_MODE=true` remains enabled in development and production. To inspect the app locally for QA only, create `frontend-vite/.env.local`:

```env
VITE_MAINTENANCE_MODE=false
```

Do not change the production maintenance gate or deploy publicly until the outstanding checks are complete and the release is explicitly approved.

## Release safety

- No iframe or legacy-app redirect.
- No mock data replacing live backend integrations.
- No backend schema/API changes without source inspection.
- No GitHub push or deployment without explicit approval.
- The legacy `ship.sh` release path is disabled so it cannot accidentally publish the old frontend.

## 4.1.0 checks

Run the source-level test suite with:

```bash
npm test
```

Install frontend dependencies and run the production checks before deployment:

```bash
npm ci --prefix frontend-vite
npm run lint --prefix frontend-vite
npm run build
```

The supplied maintenance gate remains enabled by default. For local QA only, set `VITE_MAINTENANCE_MODE=false` in `frontend-vite/.env.local`; do not add that local file to source control or the release ZIP.
