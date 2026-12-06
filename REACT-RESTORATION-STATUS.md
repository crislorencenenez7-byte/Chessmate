# ChessMate React Restoration — Phase 1

This package preserves the complete existing ChessMate project while adding a React-workspace bridge to the existing game client.

## What is included

- Existing React dashboard, account flow, leaderboard, game history, Shop, Clan, and Tournament pages.
- A new **Play Chess** workspace entry that opens `public/legacy.html` inside the React dashboard instead of launching a separate browser tab.
- Mode deep links for Ranked, Friends, AI, Two Players, Analysis, Leaderboard, History, Clan, Tournament, and Admin.
- Shared authentication token keys (`chessmate_token` and `cm_token`) so the React shell and embedded legacy client can use the same signed-in account.
- Original chess logic, Stockfish engine assets, avatars, themes, Admin tools, PWA files, backend, and database code retained as the compatibility implementation.

## Important migration status

This is a **compatibility/bridge phase**, not a claim that every legacy screen has already been rewritten as native React components. The original game client remains available inside the React workspace so existing gameplay and Admin workflows are not discarded while the native React migration proceeds.

The next migration phases should port and test these areas one by one:

1. Chessboard, move input, promotion, clocks/status, premoves, game results, and replay.
2. Stockfish opponent roster, engine worker, evaluation, AI reactions, and coach feedback.
3. Ranked matchmaking, private rooms, Socket.IO authentication, reconnect/resume, and online game state.
4. Admin dashboard, announcements, event controls, Admin Coach, and release monitor.
5. Shop wallet, top-ups, cosmetics, Clan management, and Tournament bracket workflows.
6. Settings, profile, notifications, accessibility, and PWA behavior.

## Build

From the project root:

```bash
cd frontend-vite
npm ci
npm run build
```

The Vite build writes the generated React homepage and assets into `public/`. The checked-in generated homepage in this archive reflects the build that existed when the source ZIP was supplied; rebuild after installing dependencies so it includes the Phase 1 React changes.

## Safety and release

- `.env` files containing secrets are not included in this package; `.env.example` is retained.
- Do not remove `public/legacy.html`, `public/app.js`, engine assets, or their dependencies until native React feature parity has been verified.
- Do not deploy until the build and the core gameplay/admin smoke tests pass.
