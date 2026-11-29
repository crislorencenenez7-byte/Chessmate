# ChessMate Migration Notes

This file records the source systems retained for the React/Vite migration. The legacy DOM implementation is historical reference code under `migration-source/legacy-public/`; it is not the active app.

## Original Exclusive Deals source

- `migration-source/legacy-public/js/themes.js`
- `migration-source/legacy-public/js/mate-fx.js`
- `migration-source/legacy-public/js/pixi-fx.js`
- `migration-source/legacy-public/js/admin-royal-fx.js`
- `migration-source/legacy-public/style.css`
- `migration-source/legacy-public/themes/`

These original modules/assets were copied or adapted into `frontend-vite/src/components/effects/` and `frontend-vite/public/themes/`. The React board connects the original effect functions to the native game state. The original backend catalog and economy endpoints remain the authority for cosmetic pricing, ownership and equip permissions.

## React replacement

The active app is `frontend-vite/src/main.jsx` and `frontend-vite/src/App.jsx`. It uses React components, existing API endpoints and Socket.IO events. See `MIGRATION-STATUS.md` for the implementation/verification matrix.

## Known limitations

A source module being copied does not by itself prove full UI parity. The Admin release publishing UI, Admin tournament result/reward controls, full in-game AI reactions, complete PWA update lifecycle and several original game UX details still need migration/testing.
