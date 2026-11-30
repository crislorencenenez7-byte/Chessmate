# ChessMate Migration Notes

The active app is `frontend-vite/src/main.jsx` and `frontend-vite/src/App.jsx`. It uses React components, the existing API and Socket.IO events.

## Retained legacy client and exclusive assets

The compatibility client is retained at `public/legacy.html`, with its JavaScript, styles, engine, avatars, themes, artwork and pieces under `public/`. The React app also contains the migrated effect modules and artwork under:

- `frontend-vite/src/components/effects/`
- `frontend-vite/public/themes/`
- `frontend-vite/src/components/board/`
- `frontend-vite/src/components/admin/`

The backend catalog and economy endpoints remain authoritative for cosmetic pricing, ownership and equip permissions. The React client must never grant Admin privileges or cosmetic access based on client-side UI state.

## React feature migration

The React workspace includes the chessboard, game modes, dashboard, account pages, Shop, clans, tournaments, Admin workflows and the 4.1.0 ratings/friends/spectator/feedback/preferences/update features.

## Known limitations

A source module being present does not prove full UI parity. The Vite production build, database migration, real payment verification, multiplayer sessions, Stockfish browser execution, mobile touch behavior and complete PWA lifecycle still require testing. See `MIGRATION-STATUS.md`.
