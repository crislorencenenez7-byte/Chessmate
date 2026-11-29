# Admin Royal Board — React Migration

Original source assets and effect logic are retained from `migration-source/legacy-public/`.

- Preview artwork: `frontend-vite/public/themes/admin-royal-board.svg`
- React board integration: `frontend-vite/src/components/board/ChessBoard.jsx`
- Royal finale module: `frontend-vite/src/components/effects/admin-royal-fx.js`
- Admin Royal avatar component: `frontend-vite/src/components/admin/AdminRoyalAvatar.jsx`
- Admin preview/replay control: `frontend-vite/src/pages/CommunityAdmin.jsx`

The backend remains authoritative for Admin identity and online shared-board selection. The React client only uses the Admin Royal presentation when the authenticated account or server-supplied match theme identifies it. It must never grant Admin privileges or cosmetic access based on client-side UI state.
