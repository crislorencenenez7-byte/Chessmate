# ChessMate 4.0.0 — Upgrade Package & Feature Matrix

This package is based on the supplied `ChessMate-3.1.3-Arena-Admin-Repair.zip` source. It preserves the existing project structure, backend, database model, game assets, and existing features.

## Implemented in this package

- Unified board selection: removed the board picker from VS Computer; the account's equipped board is used. Board theme updates when the equipped board prop changes.
- Always-visible left-side Evaluation Bar in all game modes. Stockfish analysis is initialized for every game mode.
- Move-quality indicator appears at the upper-right of the destination piece after Stockfish evaluation.
- Move quality colors: Brilliant blue; Best Move, Great, Excellent green; Inaccuracy yellow; Blunder red; Book brown. Book is recognized only for the small set of opening move sequences listed in the frontend source; this is not a full opening database.
- Announcement banner redesign: red bold outlined author name, blue verification icon, role chip, white bold message, dark premium panel, seven-second display.
- Announcement author/role continue to come from the authenticated Admin identity. CrisLorence is labeled OWNER by the existing server role rule; other verified admins are labeled ADMIN.
- Startup/loading screen before the main application shell.
- Diamond balance/shop shortcut in the top bar.
- Configurable top-up package choices currently shipped as 10/₱100, 50/₱500, 100/₱1,000 and 200/₱2,000.
- Payment-proof submission: PNG/JPG/WebP screenshot up to 4 MB, transaction reference, pending Admin review, and screenshot preview in Admin Dashboard. Diamonds are credited only after Admin verification.
- GCash receiver details are read from `GCASH_RECEIVER_NAME` and `GCASH_RECEIVER_NUMBER` environment variables. These values are intentionally not included in source control or this ZIP. Configure them in the hosting provider before enabling top-ups. This is manual proof-based review, not an automated GCash payment gateway.
- Event Admin UI now has direct Start Event and End Event controls; no Save Schedule. A running event stays live until manually ended. End broadcasts inactive state so the Raining Taco layer unmounts.
- Tournament registration remains separate from Clan creation. Removed a duplicate GET handler that accidentally attempted registration during a read. Added Admin Start/End Tournament controls and server-side locking of result submission until the tournament is started.
- ELO rank label in Dashboard based on the agreed proposed thresholds.
- Updated premium styling for announcements, loading, move markers, profile avatar presentation, and top-bar Diamond control.
- Version metadata set to 4.0.0.

## Existing functionality retained

- Authentication, account profiles, game history, leaderboard, online room/socket flow, VS Computer, Stockfish engine, analysis review, cosmetic purchase/equip, Diamond ledger, clans, six-clan registration/bracket, Admin Dashboard, announcement API, and Admin Royal board endpoint.

## Not fully implemented by this package — requires a further development/test pass

These requirements are recorded here so they are not silently represented as finished:

- Full Friends system: friend requests, online roster, direct invites to Ranked/Play with Friend/Clan, invitation expiry, and block/report UI.
- Spectator mode with synchronized live board, spectator list, and spectator chat.
- Separate Rapid, Blitz, and Bullet ELO databases and rating updates; the current project still uses its existing single rating field for matchmaking/leaderboard.
- Full seasonal ELO resets, provisional ratings, ELO history graph, and rank promotion/demotion history.
- Tournament match gameplay/seat assignment and player-side match launch; this package gates Admin result submission but does not create a complete tournament game-room system.
- Full 3D avatar models and a complete 3D profile cosmetic catalog; current profile/avatar presentation is enhanced CSS/available avatar artwork.
- Full opening explorer database, complete Book classification, daily puzzle service, endgame trainer, and puzzle rating.
- Clan chat, clan wars, clan XP/levels, and clan achievements.
- Full payment gateway integration/webhook. Screenshot proof is manually verified; configure a legitimate payment provider for automated settlement.
- Complete push notification, maintenance, backup/restore, and anti-cheat review workflows.

## Important configuration

Set these environment variables on the backend host (do not commit them):

- `GCASH_RECEIVER_NAME`
- `GCASH_RECEIVER_NUMBER`

The account holder/payment receiver must be authorized to accept payments. Keep payment verification manual until a supported provider integration is configured.

## Validation performed

- `node --check server-postgres.js` — passed.
- `node --check db.js` — passed.
- TypeScript JSX transpile syntax check across all 11 `.jsx`/`.tsx` source files — 0 diagnostics.
- JSON manifests — parsed successfully.
- Full Vite production build and Oxlint were not completed because `npm ci --prefix frontend-vite --no-audit --no-fund` timed out in this environment. Run `npm ci --prefix frontend-vite` then `npm run lint --prefix frontend-vite` and `npm run build --prefix frontend-vite` on Termux before deployment.
- No database migration was executed against a live database here.
- No Git push or Render deployment was performed.
