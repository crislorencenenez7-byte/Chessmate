# React/Vite ChessMate QA Checklist

The native React frontend is still under migration verification. The original client is retained only in `migration-source/legacy-public/` and is not used by the active React app.

## Setup

```bash
npm install
npm install --prefix frontend-vite
```

Start the backend in terminal 1:

```bash
npm start
```

Start Vite in terminal 2:

```bash
npm run dev --prefix frontend-vite
```

For local QA only, create `frontend-vite/.env.local` with `VITE_MAINTENANCE_MODE=false` to access the in-progress React UI. Keep `.env.production` set to `true` until the migration is approved.

## Required manual tests

- [ ] Login, registration, token persistence, logout and expired-token handling.
- [ ] Leaderboard and authenticated match history.
- [ ] Local two-player chess: legal moves, castling, en passant, promotion, check, checkmate and draw.
- [ ] Desktop drag/drop and mobile tap controls.
- [ ] Board orientation, selected-square and legal-move indicators.
- [ ] Stockfish worker startup, each difficulty, AI move response and worker cleanup.
- [ ] Analysis Board MultiPV, evaluation score and engine review labels.
- [ ] Premove in a real two-player room, including rejected/illegal premoves.
- [ ] Friends room creation/join, reconnect/resume, opponent move, leave and resignation.
- [ ] Ranked matchmaking, cancellation, game result and rating updates.
- [ ] Diamond Shop catalog, balance, purchase, equip, top-up intent and ledger.
- [ ] Sapphire, Obsidian, Aurora and Forest board effects and theme-specific checkmate finale.
- [ ] Admin Royal board and finale for a server-verified Admin.
- [ ] Admin announcement, event start/end, Brilliant setting and role authorization.
- [ ] Clan create/join, roster, leaderboard and tournament registration/bracket.
- [ ] PWA installation, service-worker update and offline navigation behavior.
- [ ] Mobile and desktop browser console, missing assets, accessibility and reduced-motion behavior.

Do not push or deploy until the outstanding checks are completed and explicitly approved.
