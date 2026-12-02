# ChessMate React Restoration — Compatibility Status

The active application is the React 19 + Vite workspace in `frontend-vite/`. The original browser chess client remains available separately at `public/legacy.html`; it is retained for compatibility rather than embedded as an iframe in the React app.

## Retained areas

- React dashboard, account flow, leaderboard and match history.
- Native React chessboard and game modes.
- Diamond Shop, cosmetics, clan and tournament workflows.
- Admin dashboard, announcements, event controls and economy review.
- 4.1.0 additions: per-mode ratings, identity panels, friends, spectator mode, feedback, saved settings/preferences, update centre and Admin Tools.
- Legacy game client, chess logic, Stockfish engine assets, avatars, themes, effects, admin artwork and related static assets.

## Compatibility and PWA

- `public/legacy.html` loads the retained legacy client.
- `public/legacy-pwa.js` retains the legacy install/update interface.
- The React app and legacy page use the same root `public/sw.js`; one service-worker registration controls the shared scope. The worker caches the React shell and legacy assets together.
- Shared account token compatibility is retained in the client source, but cross-client login behavior still requires live browser testing.

## Build

From the project root:

```bash
npm ci
npm ci --prefix frontend-vite
npm run build
```

The Vite build writes generated React homepage assets into root `public/`. The checked-in generated homepage is not current until this build succeeds.

## Release safety

- No `.env` secrets are included; `.env.example` contains placeholders only.
- Do not remove `public/legacy.html`, `public/app.js`, engine assets, themes or their dependencies until native React feature parity has been verified.
- Do not deploy until the production build and database, payment, multiplayer, Stockfish, browser and PWA checks pass.
