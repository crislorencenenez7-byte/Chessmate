# ChessMate 4.1.0 — Upgrade Notes

Built directly on the 4.0.1 source. No existing route was removed or duplicated.

## Run it
```
npm ci
npm ci --prefix frontend-vite
npm run build          # rebuilds public/ from frontend-vite (public/ in this ZIP is the OLD 4.0.1 bundle)
npm test               # 14 unit tests (ELO, clocks, update cycle, rate limiter, validation)
npm start              # needs DATABASE_URL and JWT_SECRET; migrations run automatically at startup
```
Optional: GCASH_RECEIVER_NAME / GCASH_RECEIVER_NUMBER (top-ups stay closed without them).

## Implemented
- **Ratings**: separate Rapid/Blitz/Bullet ratings (`user_ratings`), K-factor, history (`rating_history`), one change per player per match (unique index + transaction), no change for unranked/unfinished/<4-ply games. `users.rating` mirrors Rapid so old code keeps working.
- **Server clocks**: Rapid 10+0, Blitz 3+2, Bullet 1+0; flag = loss (draw vs. no mating material).
- **Live identity panels** above/below the board: name, avatar, server-verified role badge (Owner/Admin/Player/Guest/Computer), colour, rating of the *selected* category, clock, post-game rating change. Computer opponent shows the bot's defined rating labelled "Engine".
- **Friends**: search, request, accept/reject/cancel/remove, presence + activity, match invitations (2-min expiry, reserved room).
- **Spectator**: list live games, synchronized read-only board, spectator list/count, spectator-only chat (links blocked, rate-limited, mute/remove by players or Admins). Spectators cannot move.
- **Feedback Center** (player + Admin review with history), **six-hour update cycle** (server anchor, never auto-reloads, What's New, history), **Settings** saved to the database (+ localStorage cache), **payment flow** (4 steps, explicit Submit Payment, idempotency key, screenshot de-dup, max 3 pending, approve/reject with reason, status shown to player).
- **Admin Tools**: server status, players (suspend), payments, feedback, anti-cheat flags (heuristic), audit log, release publishing, JSON backup, Owner-only Admin grant/revoke. Suspended accounts are blocked on login, API and sockets.
- Game-mode grid: 3 columns (6 cards), 2 on phones, 1 on tiny screens.

## NOT done / NOT verified (be aware)
- **Nothing was run against PostgreSQL, Socket.IO or a browser**; `vite build` and `oxlint` were not run (no network in the build environment). Only `node --check`, JSX parsing, import-resolution and unit tests were run. Test on staging first.
- Not implemented: 3D avatars, opening database, puzzles/endgame trainer, new analysis features (existing Stockfish board unchanged), tournament match rooms, clan chat/wars/XP/achievements, six NPC clans (existing rule: only real clans), backup *restore*, spectator mode for computer games.
- "Equipped board resets on refresh" and "settings reset" could not be reproduced without a running backend: game settings were never persisted (now fixed via preferences); the board is stored in `users.board_key` server-side.
- Anti-cheat is a simple move-speed heuristic, not engine correlation.
- Role badges in socket sessions refresh on role change; the Owner is still identified by the existing username rule (CrisLorence).
